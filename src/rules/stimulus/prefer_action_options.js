// Unconditional event cancellation at action entry belongs on the data-action descriptor.

import { actionMemberAround, isCalledOutsideStimulus } from "#helpers/classes/stimulus_action"
import { reportProblems } from "#helpers/eslint/report"
import { stimulusBindingsFor } from "#helpers/classes/stimulus"
import { resolvedPublicMemberNameOf } from "#helpers/classes/resolved_member_key"
import { isFunction } from "#helpers/syntax/functions"
import { NativeEvaluationInput } from "#helpers/flow/native_evaluation_input"
import { onTypes } from "#helpers/syntax/ast"

const OPTIONS = { preventDefault: ":prevent", stopPropagation: ":stop" }

export default {
  meta: {
    type: "suggestion",
    docs: { description: "Prefer Stimulus action options for unconditional event cancellation" },
    schema: [],
    messages: { option: "Use {{option}} on the Stimulus action descriptor for this unconditional call." }
  },
  create(context) {
    const bindings = stimulusBindingsFor(context)
    return onTypes([ "MethodDefinition", "PropertyDefinition" ],
      (node) => reportProblems(context, new LeadingCancellation(node, bindings)))
  }
}

class LeadingCancellation {
  #node
  #bindings

  constructor(node, bindings) {
    this.#node = node
    this.#bindings = bindings
  }

  get problems() {
    if (this.#isAction) {
      const options = Array.from(this.#leadingOptions())
      return options.length > 0 && isCalledOutsideStimulus(this.#node.value, this.#bindings)
        ? []
        : options
    } else {
      return []
    }
  }

  get #isAction() {
    const { value } = this.#node
    return isFunction(value) && value.params[0]?.type === "Identifier"
      && value.params.every((parameter) => this.#isSafeParameter(parameter))
      && actionMemberAround(value.body, this.#bindings) === this.#node
  }

  #isSafeParameter(parameter) {
    return parameter.type === "Identifier" || (parameter.type === "AssignmentPattern"
      && parameter.left.type === "Identifier" && this.#isInertInitializer(parameter.right))
  }

  #isInertInitializer(node) {
    return new NativeEvaluationInput(node, this.#bindings).isSafe
      && (node.type !== "UnaryExpression" || this.#isInertInitializer(node.argument))
  }

  *#leadingOptions() {
    for (const node of this.#bodyNodes) {
      const option = this.#optionOf(node)
      if (!option) break

      yield { node, messageId: "option", data: { option } }
    }
  }

  get #bodyNodes() {
    const { body } = this.#node.value
    return body.type === "BlockStatement" ? body.body : [ body ]
  }

  #optionOf(node) {
    const call = node.type === "ExpressionStatement" ? node.expression : node
    if (!isPlainCall(call) || !this.#isEventMember(call.callee)) return null

    const name = resolvedPublicMemberNameOf(call.callee, this.#bindings)
    return Object.hasOwn(OPTIONS, name) ? OPTIONS[name] : null
  }

  #isEventMember(callee) {
    return callee.type === "MemberExpression" && !callee.optional && callee.object.type === "Identifier"
      && this.#bindings.sharesBinding(callee.object, this.#node.value.params[0])
  }
}

function isPlainCall(call) {
  return call?.type === "CallExpression" && !call.optional && call.arguments.length === 0
}
