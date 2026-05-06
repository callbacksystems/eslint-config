// When a state is already reflected to ARIA, let CSS use that attribute for its visual variants.

import { resolvedPublicMemberNameOf } from "#helpers/classes/resolved_member_key"
import { isProvablyBoolean } from "#helpers/syntax/ast"
import { BindingResolver } from "#helpers/scope/binding_resolver"
import { completionAnalysis } from "#helpers/flow/function_completion"
import { classListElementOf } from "#helpers/objects/dom_class_list"
import { ElementStateWrites } from "#helpers/objects/element_state_writes"
import { isGlobalBooleanCallee } from "#helpers/functions/global_boolean_callee"
import { stableExpressionFor } from "#helpers/flow/stable_expression"
import { staticStringValueOf } from "#helpers/syntax/literals"
import { reportProblems } from "#helpers/eslint/report"

const ATTRIBUTES = new Set([ "ariaChecked", "ariaCurrent", "ariaExpanded", "ariaPressed", "ariaSelected" ])

export default {
  meta: {
    type: "suggestion",
    docs: { description: "Style repeated class toggles from the corresponding ARIA state" },
    schema: [],
    messages: { state: "Use the existing {{attribute}} state to style these class variants in CSS." }
  },
  create(context) {
    const bindings = BindingResolver.for(context.sourceCode)
    const completions = completionAnalysis()
    return { BlockStatement: (node) => reportProblems(context, new AttributeState(node, { bindings, completions })) }
  }
}

class AttributeState {
  #block
  #bindings
  #cachedToggles
  #completions

  constructor(block, { bindings, completions }) {
    this.#block = block
    this.#bindings = bindings
    this.#completions = completions
  }

  get problems() {
    return this.#block.body.map((statement) => this.#problemAt(statement)).filter(Boolean)
  }

  #problemAt(statement) {
    const assignment = expressionOf(statement)
    if (isStateAssignment(assignment)) {
      const attribute = resolvedPublicMemberNameOf(assignment.left, this.#bindings)
      return ATTRIBUTES.has(attribute) ? this.#problemFor(statement, attribute) : null
    } else {
      return null
    }
  }

  #problemFor(statement, attribute) {
    const assignment = statement.expression
    const toggles = this.#togglesMatching(assignment.left.object, this.#stateOf(assignment.right))
    return this.#hasSharedExecution(new Set([ statement, ...toggles.map((toggle) => toggle.node) ]))
      && !new ElementStateWrites(assignment.left, { attribute, toggles, bindings: this.#bindings }).hasOther
      ? { node: toggles[0].node, messageId: "state", data: { attribute } }
      : null
  }

  #togglesMatching(element, state) {
    return this.#bindings.isUnmodified(element) && this.#bindings.isUnmodified(state)
      ? this.#toggles.filter((toggle) => this.#bindings.sharesBinding(toggle.element, element)
        && this.#bindings.sharesBinding(toggle.state, state))
      : []
  }

  get #toggles() {
    return this.#cachedToggles ??= this.#block.body.map((statement) => new ClassToggle(statement, this.#bindings))
      .filter((toggle) => toggle.isPresent)
  }

  #stateOf(value) {
    return this.#isStringConversion(value) ? this.#booleanArgumentOf(value) : booleanStringConditionOf(value)
  }

  #isStringConversion(value) {
    return value.type === "CallExpression" && value.arguments.length === 1
      && value.callee.type === "Identifier" && value.callee.name === "String"
      && this.#bindings.isUnmodifiedGlobal(value.callee)
  }

  #booleanArgumentOf(call) {
    const [ argument ] = call.arguments
    return this.#isBoolean(argument) ? argument : null
  }

  #isBoolean(node) {
    return isProvablyBoolean(stableExpressionFor(node, this.#bindings), {
      isBooleanCall: (call) => isGlobalBooleanCallee(call.callee, this.#bindings)
    })
  }

  #hasSharedExecution(statements) {
    return statements.size > 2
      && this.#completions.canFallThroughSequence(this.#between(statements), { onlyNormal: true })
  }

  #between(statements) {
    const { body } = this.#block
    const isSelected = statements.has.bind(statements)
    return body.slice(body.findIndex(isSelected) + 1, body.findLastIndex(isSelected))
      .filter((node) => !isSelected(node))
  }
}

function expressionOf(statement) {
  return statement.type === "ExpressionStatement" ? statement.expression : null
}

function isStateAssignment(node) {
  return node?.type === "AssignmentExpression" && node.operator === "=" && node.left.type === "MemberExpression"
}

class ClassToggle {
  #call
  #bindings

  constructor(statement, bindings) {
    this.node = statement
    this.#call = expressionOf(statement)
    this.#bindings = bindings
  }

  get isPresent() {
    return this.#isToggleCall && this.element?.type === "Identifier" && this.#hasStaticArguments
  }

  get element() {
    return classListElementOf(this.#call.callee.object, this.#bindings)
  }

  get token() {
    return staticStringValueOf(this.#call.arguments[0])
  }

  get state() {
    const condition = this.#call.arguments[1]
    return condition.type === "UnaryExpression" && condition.operator === "!" ? condition.argument : condition
  }

  get #isToggleCall() {
    return this.#call?.type === "CallExpression" && this.#call.callee.type === "MemberExpression"
      && this.#call.arguments.length === 2
      && resolvedPublicMemberNameOf(this.#call.callee, this.#bindings) === "toggle"
  }

  get #hasStaticArguments() {
    return typeof this.token === "string" && this.state.type === "Identifier"
  }
}

function booleanStringConditionOf(node) {
  return node.type === "ConditionalExpression" && isBooleanStringPair(node) ? node.test : null
}

function isBooleanStringPair(node) {
  return staticStringValueOf(node.consequent) === "true" && staticStringValueOf(node.alternate) === "false"
}
