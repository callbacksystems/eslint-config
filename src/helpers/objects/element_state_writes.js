import { resolvedPublicMemberNameOf } from "#helpers/classes/resolved_member_key"
import { memberWriteOperationOf } from "#helpers/classes/member_write_targets"
import { childNodesOf, pushReversed } from "#helpers/syntax/ast"
import { CalleeResolver } from "#helpers/scope/callee_resolver"
import { possibleClassListWriteOf } from "#helpers/objects/dom_class_list"
import { domAttributeWriteOf } from "#helpers/objects/dom_attribute_write"
import { ElementStateValues } from "#helpers/objects/element_state_values"
import { ExecutionDominance } from "#helpers/flow/execution_dominance"
import { isFunction } from "#helpers/syntax/functions"
import { LocalCallSites } from "#helpers/functions/local_call_sites"
import { LocalFunctionForwarding } from "#helpers/functions/local_function_forwarding"
import { StandardPropertyWrites } from "#helpers/objects/standard_property_writes"

const CLASS_PROPERTIES = new Set([ "className", "classList" ])
const callScopes = new WeakMap()

export class ElementStateWrites {
  #bindings
  #member
  #pattern

  constructor(member, { attribute, bindings, toggles }) {
    this.#bindings = bindings
    this.#member = member
    this.#pattern = new StateWritePattern(member, { attribute, bindings, toggles })
  }

  get hasOther() {
    const identity = this.#identityOf(this.#member.object)
    return this.#pattern.hasRepeatedTokens || (Boolean(identity) && this.#hasWriteTo(identity))
  }

  #identityOf(node) {
    if (node.type !== "Identifier") return node

    const identifier = this.#originalIdentifierOf(node)
    return identifier ? this.#bindings.stableValueFor(identifier) ?? this.#bindings.variableFor(identifier) : null
  }

  #originalIdentifierOf(identifier) {
    const seen = new Set()
    let current = identifier
    while (this.#bindings.isUnmodified(current) && !seen.has(current)) {
      const source = this.#bindings.variableInitializerFor(current)
      if (!this.#bindings.isUnmodified(source)) return current

      seen.add(current)
      current = source
    }
    return null
  }

  #hasWriteTo(identity) {
    const values = new ElementStateValues({
      bindings: this.#bindings,
      isElement: (node) => identity === this.#identityOf(node),
      matchesToken: (token) => this.#pattern.matchesToken(token)
    })
    return new ElementCallSearch(this.#pattern, ElementCallScope.for(this.#bindings)).hasWriteFrom(this.#scope, values)
  }

  get #scope() {
    return this.#bindings.sourceCode.getScope(this.#member).variableScope.block
  }
}

class StateWritePattern {
  #attribute
  #attributeNames
  #classes
  #member
  #toggleCalls

  constructor(member, { attribute, bindings, toggles }) {
    this.#member = member
    this.bindings = bindings
    this.#attribute = attribute
    this.#attributeNames = new Set([ null, "class", attribute.replace(/[A-Z]/u, (char) => `-${char.toLowerCase()}`) ])
    this.#classes = new Set(toggles.map((toggle) => toggle.token))
    this.#toggleCalls = new Set(toggles.map((toggle) => toggle.node.expression))
  }

  get hasRepeatedTokens() {
    return this.#classes.size < this.#toggleCalls.size
  }

  matchesToken(token) {
    return this.#classes.has(token)
  }

  isOriginal(node) {
    return node === this.#member || this.#toggleCalls.has(node)
  }

  matchesAttribute(name) {
    return this.#attributeNames.has(name)
  }

  matchesProperty(name) {
    return name === null || name === this.#attribute || CLASS_PROPERTIES.has(name)
  }
}

class ElementCallSearch {
  #pattern
  #pending = []
  #scope
  #visited = new WeakMap()

  constructor(pattern, scope) {
    this.#pattern = pattern
    this.#scope = scope
  }

  hasWriteFrom(root, values) {
    const direct = new StateWriteTargets(this.#pattern, values)
    return direct.includesAny(this.#scope.nodesWithin(root)) || this.#hasWriteAmongCalls(root, values)
  }

  #hasWriteAmongCalls(root, values) {
    this.#enqueueCalls(this.#scope.reachableWithin(root), values)
    while (this.#pending.length > 0) {
      if (this.#hasWriteIn(this.#pending.pop())) return true
    }
    return false
  }

  #enqueueCalls(nodes, values) {
    for (const node of nodes) {
      if (node.type === "CallExpression") {
        const invocation = this.#scope.invocationFor(node)
        if (invocation) {
          const { functionNode, args } = invocation
          this.#enqueue(new ElementCallInvocation(functionNode, values.forCall(functionNode, args)))
        }
      }
    }
  }

  #enqueue(invocation) {
    const { functionNode, values } = invocation
    if (!this.#visited.has(functionNode)) this.#visited.set(functionNode, new Set())
    const visited = this.#visited.get(functionNode)
    const { signature } = values
    if (!visited.has(signature)) {
      visited.add(signature)
      this.#pending.push(invocation)
    }
  }

  #hasWriteIn(invocation) {
    const targets = new StateWriteTargets(this.#pattern, invocation.values)
    return invocation.roots.some((root) => {
      const nodes = this.#scope.reachableWithin(root)
      if (targets.includesAny(nodes)) {
        return true
      } else {
        this.#enqueueCalls(nodes, invocation.values)
        return false
      }
    })
  }
}

class StateWriteTargets {
  #bindings
  #pattern
  #values

  constructor(pattern, values) {
    this.#pattern = pattern
    this.#bindings = pattern.bindings
    this.#values = values
  }

  includesAny(nodes) {
    return nodes.some((node) => !this.#pattern.isOriginal(node) && this.#includes(node))
  }

  #includes(node) {
    return node.type === "CallExpression" ? this.#writesInCall(node) : this.#writesAtMember(node)
  }

  #writesInCall(node) {
    const attribute = domAttributeWriteOf(node, this.#bindings)
    return attribute
      ? this.#pattern.matchesAttribute(attribute.name) && this.#values.isElement(attribute.target)
      : this.#writesToClassList(node) || new StandardPropertyWrites(node, this.#bindings).values
        .some((write) => this.#writesProperty(write))
  }

  #writesToClassList(call) {
    const write = possibleClassListWriteOf(call, this.#bindings)
    return Boolean(write) && this.#values.isClassList(write.receiver)
      && write.tokens.some((argument) => this.#values.canMatchToken(argument))
  }

  #writesProperty({ name, target }) {
    return (this.#pattern.matchesProperty(name) && this.#values.isElement(target))
      || ((name === "value" || name === null) && this.#values.isClassList(target))
  }

  #writesAtMember(node) {
    if (node.type === "MemberExpression" && memberWriteOperationOf(node)) {
      const name = resolvedPublicMemberNameOf(node, this.#bindings)
      return (name !== null || node.computed) && this.#writesProperty({ name, target: node.object })
    } else {
      return false
    }
  }
}

class ElementCallInvocation {
  constructor(functionNode, values) {
    this.functionNode = functionNode
    this.values = values
  }

  get roots() {
    return [ ...this.values.initializers, this.functionNode.body ]
  }
}

class ElementCallScope {
  #callees
  #callSites
  #execution
  #forwarding
  #functions = new WeakMap()
  #invocations = new WeakMap()
  #nodes = new WeakMap()
  #reachable = new WeakMap()

  static for(bindings) {
    if (!callScopes.has(bindings)) callScopes.set(bindings, new ElementCallScope(bindings))
    return callScopes.get(bindings)
  }

  constructor(bindings) {
    this.#execution = new ExecutionDominance(bindings.sourceCode.ast)
    this.#callees = new CalleeResolver(bindings.sourceCode)
    this.#forwarding = new LocalFunctionForwarding(bindings)
    this.#callSites = new LocalCallSites(bindings, { forwarding: this.#forwarding })
  }

  reachableWithin(root) {
    if (!this.#reachable.has(root)) {
      this.#reachable.set(root, this.nodesWithin(root).filter((node) => this.#execution.isReachable(node)))
    }
    return this.#reachable.get(root)
  }

  nodesWithin(root) {
    if (!this.#nodes.has(root)) this.#nodes.set(root, this.#localNodesOf(root).toArray())
    return this.#nodes.get(root)
  }

  invocationFor(call) {
    if (!this.#invocations.has(call)) this.#invocations.set(call, this.#invocationOf(call))
    return this.#invocations.get(call)
  }

  *#localNodesOf(root) {
    const pending = isFunction(root) ? [ root.body, ...root.params.toReversed() ] : [ root ]
    while (pending.length > 0) {
      const node = pending.pop()
      if (node.type === "CallExpression" || node.type === "MemberExpression") yield node
      if (!this.#hasOnlyResolvedCalls(node)) pushReversed(pending, childNodesOf(node))
    }
  }

  #hasOnlyResolvedCalls(node) {
    return isFunction(node) && !node.generator && this.#callSites.withinParentOf(node)
      ?.every((call) => this.invocationFor(call)?.functionNode === node) === true
  }

  #invocationOf(call) {
    const direct = this.#functionFor(call.callee)
    if (direct) return { functionNode: direct, args: call.arguments }

    const invocation = this.#forwarding.invocationFor(call)
    const functionNode = invocation && this.#functionFor(invocation.callee)
    return functionNode ? { functionNode, args: invocation.arguments } : null
  }

  #functionFor(callee) {
    if (!this.#functions.has(callee)) {
      const functionNode = isFunction(callee) ? callee : this.#callees.functionFor(callee)
      this.#functions.set(callee, functionNode?.generator ? null : functionNode)
    }
    return this.#functions.get(callee)
  }
}
