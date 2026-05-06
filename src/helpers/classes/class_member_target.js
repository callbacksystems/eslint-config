import { valueLeavesFrom } from "#helpers/flow/value_leaves"
import { booleanOperandsOf } from "#helpers/syntax/ast"
import { CallInvocation } from "#helpers/objects/call_invocation"
import { ClassThisBindings } from "#helpers/classes/class_this_bindings"
import { DestructuredBindingPath } from "#helpers/scope/destructured_binding_path"
import { LocalObjectMembers } from "#helpers/objects/local_object_members"
import { NativeEvaluationInput } from "#helpers/flow/native_evaluation_input"
import { stableExpressionFor } from "#helpers/flow/stable_expression"
import { ExecutionDominance } from "#helpers/flow/execution_dominance"
import { GlobalValueIdentity } from "#helpers/scope/global_value_identity"
import { isClassNode, superclassOf } from "#helpers/syntax/classes"
import { LocalArgumentValues } from "#helpers/functions/local_argument_values"
import { LocalFunctionForwarding } from "#helpers/functions/local_function_forwarding"
import { resolvedMemberKeyOf } from "#helpers/classes/resolved_member_key"

const UNKNOWN_PROTOTYPE = { classNode: null, isStatic: null }
const PROTOTYPE_LOOKUPS = [ "Object", "Reflect" ]
const argumentValuesByBindings = new WeakMap()

export class ClassMemberTarget {
  #bindings
  #execution
  #entries = new WeakMap()
  #globals
  #hasChangedPrototype
  #node
  #pending = []
  #propagations = []
  #targetsByClass = new WeakMap()
  #thisBindings

  constructor(node, bindings, { hasChangedPrototype = () => true } = {}) {
    this.#bindings = bindings
    this.#execution = new ExecutionDominance(bindings.sourceCode.ast)
    this.#hasChangedPrototype = hasChangedPrototype
    this.#node = node
  }

  get values() {
    return this.#valuesAt(this.#entryOf(this.#node))
  }

  #valuesAt(entry) {
    while (this.#pending.length > 0) this.#visit(this.#pending.pop())
    // Register all subscriptions before publishing targets so cycles share the same results.
    while (this.#propagations.length > 0) this.#propagations.pop()()
    return Array.from(entry.values)
  }

  #visit(entry) {
    const { node } = entry
    if (isClassNode(node)) entry.add(this.#targetFor(node, true))
    else if (node.type === "ThisExpression") entry.add(this.#staticReceiverOf(node))
    else if (node.type === "MemberExpression") this.#followMember(entry)
    else if (node.type === "CallExpression") this.#followLookup(entry)
    else this.#followAliases(entry)
  }

  #targetFor(classNode, isStatic) {
    if (!this.#targetsByClass.has(classNode)) this.#targetsByClass.set(classNode, new ClassTargets(classNode))
    const targets = this.#targetsByClass.get(classNode)
    return isStatic ? targets.static : targets.prototype
  }

  #staticReceiverOf(node) {
    const classNode = this.#classThisBindings.classOf(node)
    return classNode && !this.#classThisBindings.isInstanceOf(node, classNode) ? this.#targetFor(classNode, true) : null
  }

  get #classThisBindings() {
    return this.#thisBindings ??= new ClassThisBindings(this.#bindings.sourceCode.ast)
  }

  #followMember(entry) {
    const { node } = entry
    if (resolvedMemberKeyOf(node, this.#bindings)?.name === "prototype") this.#followPrototype(entry, node.object)
  }

  #followPrototype(entry, object) {
    this.#follow(entry, object, (target) => this.#instancePrototypeOf(target))
  }

  #follow(entry, node, project = identity) {
    if (node) {
      entry.follow(this.#entryOf(node), project)
    }
  }

  #entryOf(node) {
    if (!this.#entries.has(node)) {
      const entry = new PrototypeEntry(node, this.#propagations)
      this.#entries.set(node, entry)
      this.#pending.push(entry)
    }
    return this.#entries.get(node)
  }

  #instancePrototypeOf(target) {
    if (target === UNKNOWN_PROTOTYPE) return target
    return target.isStatic ? this.#targetFor(target.classNode, false) : null
  }

  #followLookup(entry) {
    const receiver = this.#prototypeReceiverOf(entry.node)
    if (receiver) this.#follow(entry, receiver, (value) => this.#parentOf(value, entry.node))
  }

  #prototypeReceiverOf(call) {
    const invocation = new CallInvocation(call, this.#bindings, {
      isReflectApply: (callee) => this.#globalIdentity.matches(callee, "Reflect", [ "apply" ])
    })
    const globalName = PROTOTYPE_LOOKUPS.find((name) =>
      this.#globalIdentity.matches(invocation.callee, name, [ "getPrototypeOf" ]))
    if (!globalName || !invocation.isExactFor(this.#globalIdentity, { globalName, memberName: "getPrototypeOf" })) {
      return null
    }

    const [ receiver ] = invocation.arguments
    return receiver?.type === "SpreadElement" ? null : receiver
  }

  get #globalIdentity() {
    return this.#globals ??= new GlobalValueIdentity(this.#bindings)
  }

  #parentOf(receiver, lookup) {
    if (!receiver.classNode || this.#hasChangedPrototype(receiver, lookup)) return UNKNOWN_PROTOTYPE

    const parent = superclassOf(receiver.classNode, this.#bindings)
    return parent ? this.#targetFor(parent, receiver.isStatic) : null
  }

  #followAliases(entry) {
    const { node } = entry
    const path = node.type === "Identifier" ? this.#destructuredPathOf(node) : null
    if (path) {
      for (const root of this.#destructuredRootsFrom(path.roots)) {
        this.#followDestructured(entry, { root, fallbacks: path.fallbacks })
      }
    } else {
      this.#nextValuesFrom(node).forEach((value) => this.#follow(entry, value))
    }
  }

  #destructuredPathOf(identifier) {
    const local = new DestructuredBindingPath(identifier, this.#bindings).possibleValue
    if (isPrototypePath(local)) return { ...local, roots: local.root ? [ local.root ] : [] }

    const parameter = DestructuredBindingPath.parameterOf(this.#bindings.definitionFor(identifier), this.#bindings)
    return isPrototypePath(parameter)
      ? { ...parameter, roots: this.#argumentValues.argumentsForPattern(parameter.parameter, { binding: identifier }) }
      : null
  }

  get #argumentValues() {
    if (!argumentValuesByBindings.has(this.#bindings)) {
      argumentValuesByBindings.set(this.#bindings, new LocalArgumentValues(this.#bindings.sourceCode, this.#bindings, {
        forwarding: new LocalFunctionForwarding(this.#bindings)
      }))
    }
    return argumentValuesByBindings.get(this.#bindings)
  }

  #destructuredRootsFrom(roots) {
    return valueLeavesFrom(roots, (root) => this.#destructuredAlternativesOf(root))
  }

  #destructuredAlternativesOf(node) {
    if (this.#isObjectSource(node)) return null

    const alternatives = this.#nextValuesFrom(node)
    return alternatives.length > 0 && !alternatives.includes(node) ? alternatives : null
  }

  #isObjectSource(root) {
    return stableExpressionFor(root, this.#bindings)?.type === "ObjectExpression"
  }

  #nextValuesFrom(node) {
    if (node.type === "ChainExpression") return [ node.expression ]
    return node.type === "Identifier"
      ? this.#argumentValues.valuesOf(node)
      : booleanOperandsOf(node)?.filter((operand) => this.#execution.isReachable(operand)) ?? []
  }

  #followDestructured(entry, { root, fallbacks }) {
    const member = this.#prototypePropertyOf(root)
    if (this.#isObjectSource(root)) this.#follow(entry, member)
    else this.#followPrototype(entry, root)

    if (!isClassNode(root) && !this.#isDefined(member)) {
      fallbacks.forEach(({ root: value }) => this.#follow(entry, value))
    }
  }

  #prototypePropertyOf(root) {
    return this.#isObjectSource(root)
      ? LocalObjectMembers.for(this.#bindings).valueAt(root, { access: { name: "prototype" } })
      : null
  }

  #isDefined(node) {
    return new NativeEvaluationInput(node, this.#bindings).isDefined || this.#isKnownClassPrototype(node)
  }

  #isKnownClassPrototype(node) {
    return node?.type === "MemberExpression" && resolvedMemberKeyOf(node, this.#bindings)?.name === "prototype"
      && isClassNode(stableExpressionFor(node.object, this.#bindings))
  }
}

class ClassTargets {
  constructor(classNode) {
    this.static = { classNode, isStatic: true }
    this.prototype = { classNode, isStatic: false }
  }
}

function identity(value) {
  return value
}

class PrototypeEntry {
  values = new Set()

  #dependents = []
  #propagations

  constructor(node, propagations) {
    this.node = node
    this.#propagations = propagations
  }

  follow(entry, project) {
    entry.#dependents.push((value) => this.add(project(value)))
  }

  add(target) {
    if (target && !this.values.has(target)) {
      this.values.add(target)
      this.#propagations.push(() => this.#dependents.forEach((accept) => accept(target)))
    }
  }
}

function isPrototypePath(path) {
  return path?.members.length === 1 && path.members[0] === "prototype"
}
