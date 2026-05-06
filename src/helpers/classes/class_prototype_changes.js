import { ClassMemberTarget } from "#helpers/classes/class_member_target"
import { FunctionExecutionContexts } from "#helpers/flow/function_execution_contexts"
import { memberWriteOperationOf } from "#helpers/classes/member_write_targets"
import { MutationPositions } from "#helpers/flow/mutation_positions"
import { repeatedAncestorsOf } from "#helpers/flow/repeated_ancestors"
import { resolvedMemberKeyOf } from "#helpers/classes/resolved_member_key"
import { StandardPropertyWrites } from "#helpers/objects/standard_property_writes"

export class ClassPrototypeChanges {
  #activity
  #bindings
  #instances = new WeakMap()
  #sourceCode
  #static = new WeakMap()
  #unknown

  constructor(bindings, activity) {
    this.#bindings = bindings
    this.#activity = activity
    this.#sourceCode = bindings.sourceCode
    this.#unknown = new PrototypeChangePositions(this.#sourceCode.scopeManager.acquire(this.#sourceCode.ast, true))
    new FunctionExecutionContexts(this.#sourceCode.ast).forEach(({ node }) => this.#record(node))
  }

  hasBefore(target, lookup) {
    const scope = this.#scopeOf(lookup)
    return this.#unknown.hasBefore(lookup, scope)
      || this.#positionsByClass(target).get(target.classNode)?.hasBefore(lookup, scope) === true
  }

  #record(node) {
    if (node.type === "CallExpression") this.#recordCallsToWrite(node)
    else if (node.type === "MemberExpression") this.#recordMemberWrite(node)
  }

  #recordCallsToWrite(call) {
    new StandardPropertyWrites(call, this.#bindings).values
      .filter(({ name }) => name === null || name === "__proto__")
      .forEach(({ target }) => this.#recordChange(call, target))
  }

  #recordChange(operation, receiver) {
    if (this.#activity.canExecuteNode(operation)) {
      const scope = this.#scopeOf(operation)
      const { values } = new ClassMemberTarget(receiver, this.#bindings)
      values.forEach((target) => this.#positionsFor(target).add(operation, scope))
    }
  }

  #scopeOf(node) {
    return this.#sourceCode.getScope(node).variableScope
  }

  #positionsFor(target) {
    return target.classNode ? this.#classPositionsFor(target) : this.#unknown
  }

  #classPositionsFor(target) {
    const { classNode } = target
    const positions = this.#positionsByClass(target)
    if (!positions.has(classNode)) positions.set(classNode, new PrototypeChangePositions(this.#scopeOf(classNode)))
    return positions.get(classNode)
  }

  #positionsByClass(target) {
    return target.isStatic ? this.#static : this.#instances
  }

  #recordMemberWrite(member) {
    const operation = memberWriteOperationOf(member)
    if (operation && this.#canWritePrototype(member)) this.#recordChange(operation, member.object)
  }

  #canWritePrototype(member) {
    const key = resolvedMemberKeyOf(member, this.#bindings)
    return key === null || key.name === "__proto__"
  }
}

class PrototypeChangePositions {
  #positions
  #loops = new WeakSet()

  constructor(scope) {
    this.#positions = new MutationPositions(scope)
  }

  add(operation, scope) {
    this.#positions.add(operation, scope)
    repeatedAncestorsOf(operation).forEach((loop) => this.#loops.add(loop))
  }

  hasBefore(lookup, scope) {
    return this.#positions.hasBefore(lookup, scope) || repeatedAncestorsOf(lookup).some((loop) => this.#loops.has(loop))
  }
}
