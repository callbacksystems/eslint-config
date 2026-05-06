import { referencesIn } from "#helpers/scope/references"
import { ExecutionDominance } from "#helpers/flow/execution_dominance"
import { ExecutionPosition } from "#helpers/flow/execution_position"

const factsByBindings = new WeakMap()

export class OriginalParameterValues {
  #bindings
  #dominance
  #histories = new WeakMap()
  #references
  #values = new WeakMap()

  static for(bindings) {
    if (!factsByBindings.has(bindings)) factsByBindings.set(bindings, new OriginalParameterValues(bindings))
    return factsByBindings.get(bindings)
  }

  constructor(bindings) {
    this.#bindings = bindings
    const { sourceCode } = bindings
    this.#dominance = new ExecutionDominance(sourceCode.ast)
    this.#references = referencesIn(sourceCode.scopeManager)
  }

  parameterAt(identifier) {
    const variable = this.#bindings.variableFor(identifier)
    const parameter = variable?.defs.find(({ type }) => type === "Parameter")
    return parameter && this.isOriginalAt(identifier, variable) ? parameter.name : null
  }

  isOriginalAt(identifier, variable) {
    if (!this.#values.has(identifier)) {
      this.#values.set(identifier, !this.#bindings.isDynamicallyResolved(identifier)
      && this.#historyOf(variable).isOriginalAt(identifier, this.#references.get(identifier)))
    }
    return this.#values.get(identifier)
  }

  #historyOf(variable) {
    if (!this.#histories.has(variable)) {
      this.#histories.set(variable, new ParameterHistory(variable, this.#dominance))
    }
    return this.#histories.get(variable)
  }
}

class ParameterHistory {
  #executionScope
  #summaries = new WeakMap()
  #writeCount = 0

  constructor(variable, dominance) {
    this.#executionScope = variable.scope.variableScope
    const declarations = new Set(variable.defs.filter(({ type }) => type === "Parameter").map(({ name }) => name))
    variable.references.filter((reference) => reference.isWrite() && !declarations.has(reference.identifier))
      .filter((reference) => dominance.isReachable(reference.identifier))
      .forEach((reference) => this.#add(reference))
  }

  isOriginalAt(identifier, reference) {
    if (this.#writeCount === 0) return true

    const position = reference ? ExecutionPosition.of(identifier, reference.from) : null
    if (position?.executionScope !== this.#executionScope) return false

    const summary = this.#summaries.get(position.sequence)
    return summary?.count === this.#writeCount && position.position < summary.firstPosition
  }

  #add(reference) {
    this.#writeCount += 1
    const position = ExecutionPosition.of(reference.identifier, reference.from)
    if (position?.executionScope === this.#executionScope) this.#summaryFor(position.sequence).add(position.position)
  }

  #summaryFor(sequence) {
    if (!this.#summaries.has(sequence)) this.#summaries.set(sequence, new ParameterWriteSummary())
    return this.#summaries.get(sequence)
  }
}

class ParameterWriteSummary {
  count = 0
  firstPosition = Infinity

  add(position) {
    this.count += 1
    this.firstPosition = Math.min(this.firstPosition, position)
  }
}
