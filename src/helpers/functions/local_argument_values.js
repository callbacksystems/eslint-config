import { ExecutionDominance } from "#helpers/flow/execution_dominance"
import { isFunction } from "#helpers/syntax/functions"
import { nodesIn } from "#helpers/syntax/ast"
import { OriginalParameterValues } from "#helpers/functions/original_parameter_values"
import { usesDefaultArgument } from "#helpers/functions/default_argument"

export class LocalArgumentValues {
  #argumentsByParameter = new WeakMap()
  #bindings
  #functionFor
  #forwarding
  #parameters
  #values = new WeakMap()

  constructor(sourceCode, bindings, { functionFor, forwarding } = {}) {
    this.#bindings = bindings
    this.#functionFor = functionFor ?? ((callee) => callee.type === "Identifier" ? bindings.functionFor(callee) : null)
    this.#forwarding = forwarding
    const execution = new ExecutionDominance(sourceCode.ast)
    this.#parameters = OriginalParameterValues.for(bindings)
    for (const node of nodesIn(sourceCode)) {
      if (node.type === "CallExpression" && execution.isReachable(node)) this.#record(node)
    }
  }

  argumentsForPattern(pattern, { binding }) {
    return this.isOriginalParameterAt(binding)
      ? this.#argumentsByParameter.get(this.#keyOf(pattern)) ?? []
      : []
  }

  isOriginalParameterAt(identifier) {
    return Boolean(this.#parameters.parameterAt(identifier))
  }

  valuesOf(node) {
    return node ? this.#valuesOfNode(node) : []
  }

  #record(call) {
    const { callee, arguments: args } = this.#forwarding?.invocationFor(call) ?? call
    const functionNode = isFunction(callee) ? callee : this.#functionFor(callee)
    if (isTraceableCall(functionNode, args)) {
      functionNode.params.forEach((pattern, index) => {
        const argument = this.#argumentFor(pattern, args[index])
        const parameter = this.#keyOf(pattern)
        if (parameter && argument) this.#recordArgumentFor(parameter, argument)
      })
    }
  }

  #argumentFor(pattern, argument) {
    return usesDefaultArgument(pattern, argument, this.#bindings) ? pattern.right : argument
  }

  #keyOf(pattern) {
    const binding = pattern.type === "AssignmentPattern" ? pattern.left : pattern
    if (binding.type === "ObjectPattern") return pattern

    return binding.type === "Identifier" && !this.#bindings.isDynamicallyResolved(binding)
      ? this.#bindings.variableFor(binding)
      : null
  }

  #recordArgumentFor(parameter, argument) {
    if (!this.#argumentsByParameter.has(parameter)) this.#argumentsByParameter.set(parameter, [])
    this.#argumentsByParameter.get(parameter).push(argument)
  }

  #valuesOfNode(node) {
    if (!this.#values.has(node)) {
      this.#values.set(node, Object.freeze(new ArgumentValueSearch(node, {
        argumentsByParameter: this.#argumentsByParameter,
        bindings: this.#bindings,
        parameters: this.#parameters
      }).values))
    }
    return this.#values.get(node)
  }
}

function isTraceableCall(functionNode, args) {
  return Boolean(functionNode) && functionNode.generator !== true
    && !args.some(isSpreadArgument)
}

function isSpreadArgument(argument) {
  return argument?.type === "SpreadElement"
}

class ArgumentValueSearch {
  #argumentsByParameter
  #bindings
  #parameters
  #pending
  #seenNodes = new WeakSet()
  #seenParameters = new WeakSet()
  #values = []

  constructor(node, { argumentsByParameter, bindings, parameters }) {
    this.#argumentsByParameter = argumentsByParameter
    this.#bindings = bindings
    this.#parameters = parameters
    this.#pending = [ node ]
  }

  get values() {
    while (this.#pending.length > 0) this.#visit(this.#pending.pop())
    return this.#values
  }

  #visit(node) {
    if (this.#seenNodes.has(node)) return

    this.#seenNodes.add(node)

    const parameter = node.type === "Identifier" ? this.#parameterFor(node) : null
    if (parameter) this.#follow(parameter)
    else this.#followStableValueOrAdd(node)
  }

  #parameterFor(identifier) {
    const variable = this.#bindings.variableFor(identifier)
    return this.#argumentsByParameter.has(variable) && this.#parameters.isOriginalAt(identifier, variable)
      ? variable
      : null
  }

  #follow(parameter) {
    if (this.#seenParameters.has(parameter)) return

    this.#seenParameters.add(parameter)
    this.#pending.push(...this.#argumentsByParameter.get(parameter))
  }

  #followStableValueOrAdd(node) {
    const value = node.type === "Identifier" ? this.#valueOfIdentifier(node) : null
    if (value && value !== node) this.#pending.push(value)
    else this.#values.push(node)
  }

  #valueOfIdentifier(identifier) {
    return this.#bindings.stableValueFor(identifier) ?? this.#bindings.variableInitializerFor(identifier)
  }
}
