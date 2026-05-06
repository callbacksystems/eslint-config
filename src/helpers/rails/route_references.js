import { valueLeavesFrom } from "#helpers/flow/value_leaves"
import { CalleeResolver } from "#helpers/scope/callee_resolver"
import { ExecutionDominance } from "#helpers/flow/execution_dominance"
import { LocalArgumentValues } from "#helpers/functions/local_argument_values"
import { referencesIn } from "#helpers/scope/references"
import { StaticCondition } from "#helpers/syntax/static_condition"
import { booleanOperandsOf } from "#helpers/syntax/ast"
import { stableExpressionFor } from "#helpers/flow/stable_expression"

export class RouteReferences {
  #bindings
  #cachedArgumentValues
  #cachedExecution
  #inferred

  constructor(bindings) {
    this.#bindings = bindings
  }

  referencesTo(construction) {
    return this.#inferredReferences.get(construction) ?? []
  }

  leavesOf(node) {
    return valueLeavesFrom([ node ], (value) => this.valuesOf(value))
  }

  valuesOf(node) {
    if (node.type === "Identifier") return this.#argumentValues.valuesOf(node)
    return node.type === "ConditionalExpression" ? this.#conditionalValuesOf(node) : null
  }

  get #inferredReferences() {
    if (!this.#inferred) {
      this.#inferred = new WeakMap()
      for (const reference of referencesIn(this.#bindings.sourceCode.scopeManager).values()) {
        if (reference.isRead()) this.#indexConstructionsOf(reference)
      }
    }
    return this.#inferred
  }

  #indexConstructionsOf(reference) {
    for (const construction of this.leavesOf(reference.identifier)) {
      if (construction.type === "NewExpression") {
        if (!this.#inferred.has(construction)) this.#inferred.set(construction, [])
        this.#inferred.get(construction).push(reference)
      }
    }
  }

  get #argumentValues() {
    return this.#cachedArgumentValues ??= this.#localArguments
  }

  get #localArguments() {
    const { sourceCode } = this.#bindings
    const callees = CalleeResolver.for(sourceCode)
    return new LocalArgumentValues(sourceCode, this.#bindings, { functionFor: (callee) => callees.functionFor(callee) })
  }

  #conditionalValuesOf(node) {
    const { value } = new StaticCondition(stableExpressionFor(node.test, this.#bindings))
    return value === null
      ? booleanOperandsOf(node).filter((operand) => this.#execution.isReachable(operand))
      : [ value ? node.consequent : node.alternate ]
  }

  get #execution() {
    return this.#cachedExecution ??= new ExecutionDominance(this.#bindings.sourceCode.ast)
  }
}
