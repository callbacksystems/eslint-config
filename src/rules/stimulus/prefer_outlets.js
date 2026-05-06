// A fixed dependency on another controller belongs in a declarative Stimulus outlet.

import {
  enclosingStimulusController, isControllerInstanceThis, isStimulusControllerIdentifier, stimulusBindingsFor,
  stimulusControllerConfigOf
} from "#helpers/classes/stimulus"
import { GlobalValueIdentity } from "#helpers/scope/global_value_identity"
import { CssSelector } from "#helpers/css/css_selector"
import { reportProblem } from "#helpers/eslint/report"
import { resolvedPublicMemberNameOf } from "#helpers/classes/resolved_member_key"
import { stableExpressionFor } from "#helpers/flow/stable_expression"
import { staticStringValueOf } from "#helpers/syntax/literals"

export default {
  meta: {
    type: "suggestion",
    docs: { description: "Prefer Stimulus outlets for declarative dependencies on other controllers" },
    schema: [],
    messages: { outlet: "Declare {{name}} as a Stimulus outlet and use the generated outlet accessors." }
  },
  create(context) {
    const bindings = stimulusBindingsFor(context)
    return { CallExpression: (node) => reportProblem(context, new OutletLookup(node, bindings)) }
  }
}

class OutletLookup {
  #node
  #bindings
  #cachedController
  #cachedName

  constructor(node, bindings) {
    this.#node = node
    this.#bindings = bindings
  }

  get problem() {
    return this.#isOutletCandidate && this.#hasFixedElement
      ? { node: this.#node, messageId: "outlet", data: { name: this.#name } }
      : null
  }

  get #isOutletCandidate() {
    return this.#isApplicationLookup && isStimulusControllerIdentifier(this.#name)
  }

  get #isApplicationLookup() {
    const { callee } = this.#node
    return callee.type === "MemberExpression" && callee.object.type === "MemberExpression"
      && resolvedPublicMemberNameOf(callee, this.#bindings) === "getControllerForElementAndIdentifier"
      && this.#isStimulusApplication(callee.object)
  }

  #isStimulusApplication(member) {
    return resolvedPublicMemberNameOf(member, this.#bindings) === "application"
      && isControllerInstanceThis(member.object, this.#controller)
  }

  get #controller() {
    return this.#cachedController ??= enclosingStimulusController(this.#node, this.#bindings)
  }

  get #name() {
    return this.#cachedName ??= staticStringValueOf(this.#node.arguments[1])
  }

  get #hasFixedElement() {
    const element = stableExpressionFor(this.#node.arguments[0], this.#bindings)
    return this.#isControllerElement(element) || (element?.type === "CallExpression" && this.#isFixedQuery(element))
  }

  #isControllerElement(node) {
    if (node?.type !== "MemberExpression" || !isControllerInstanceThis(node.object, this.#controller)) return false

    const name = resolvedPublicMemberNameOf(node, this.#bindings)
    return name === "element" || this.#declaredTargets.some((target) => name === `${target}Target`)
  }

  get #declaredTargets() {
    return stimulusControllerConfigOf(this.#controller.body, this.#bindings).arrayNamesIn("targets")
  }

  #isFixedQuery({ callee, arguments: args }) {
    if (callee.type !== "MemberExpression") return false

    const selector = staticStringValueOf(stableExpressionFor(args[0], this.#bindings))
    return Boolean(selector) && this.#usesStableScope(callee, selector)
  }

  #usesStableScope(callee, selector) {
    const method = resolvedPublicMemberNameOf(callee, this.#bindings)
    const receiver = stableExpressionFor(callee.object, this.#bindings)
    if (method === "querySelector") {
      return !new CssSelector(selector).hasPseudoClass("scope")
        && (this.#isControllerElement(receiver) || this.#isDocument(receiver))
    } else {
      return method === "getElementById" && this.#isDocument(receiver)
    }
  }

  #isDocument(node) {
    return new GlobalValueIdentity(this.#bindings).matchesBrowserGlobal(node, "document")
  }
}
