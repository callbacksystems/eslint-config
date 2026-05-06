import { NativeEvaluationInput } from "#helpers/flow/native_evaluation_input"
import { booleanOperandsOf } from "#helpers/syntax/ast"
import { StaticCondition } from "#helpers/syntax/static_condition"
import { stableExpressionFor } from "#helpers/flow/stable_expression"

export class ActionValueExpressions {
  #bindings

  constructor(bindings) {
    this.#bindings = bindings
  }

  passedValuesOf(node, isDataset) {
    switch (node.type) {
      case "ArrayExpression": return node.elements.filter(Boolean)
      case "ObjectExpression": return node.properties.flatMap((property) => passedPropertyValues(property, isDataset))
      case "SpreadElement": return [ node.argument ]
      case "ChainExpression": return [ node.expression ]
      default: return this.#resultValuesOf(node)
    }
  }

  bindingValueOf(node) {
    return this.#bindings.stableValueFor(node) ?? this.#bindings.variableInitializerFor(node)
  }

  conditionalValuesOf({ test, consequent, alternate }) {
    const { value: condition } = new StaticCondition(stableExpressionFor(test, this.#bindings))
    return condition === null ? [ consequent, alternate ] : [ condition ? consequent : alternate ]
  }

  coalescingValuesOf({ left, right }) {
    const input = new NativeEvaluationInput(left, this.#bindings)
    if (input.isNullish) return [ right ]

    return input.isSafe ? [ left ] : [ left, right ]
  }

  #resultValuesOf(node) {
    switch (node.type) {
      case "Identifier": {
        const value = this.bindingValueOf(node)
        return value ? [ value ] : null
      }
      case "ConditionalExpression": return this.conditionalValuesOf(node)
      case "LogicalExpression": return this.#logicalValuesOf(node)
      default: return booleanOperandsOf(node)
    }
  }

  #logicalValuesOf({ left, operator, right }) {
    if (operator === "??") return this.coalescingValuesOf({ left, right })

    const { value } = new StaticCondition(stableExpressionFor(left, this.#bindings))
    if (value === null) return [ left, right ]

    const evaluatesRight = operator === "&&" ? value : !value
    return [ evaluatesRight ? right : left ]
  }
}

function passedPropertyValues(property, isDataset) {
  if (property.type === "Property") return [ property.value ]

  return isDataset(property.argument) ? [] : [ property.argument ]
}
