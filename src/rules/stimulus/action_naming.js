// Stimulus actions are invoked from the DOM (`data-action`), so they read as imperative verbs: `change(event)`, not
// `onChange(event)`. The `handle` prefix is banned everywhere by `no-handler-prefix`; this catches the `on` prefix
// where it is unambiguously an action: a public method or arrow field of a controller.

import { resolvedMemberKeyOf } from "#helpers/classes/resolved_member_key"
import { isStimulusController, stimulusBindingsFor } from "#helpers/classes/stimulus"
import { isPublicAction } from "#helpers/classes/stimulus_action"
import { reportProblems } from "#helpers/eslint/report"

const ON_PREFIX = /^on[A-Z]/u

export default {
  meta: {
    type: "suggestion",
    docs: { description: "Disallow the `on` prefix on Stimulus controller actions" },
    schema: [],
    messages: { onPrefix: "Stimulus action `{{name}}` should be a verb without the `on` prefix." }
  },
  create(context) {
    const bindings = stimulusBindingsFor(context)
    return {
      ClassBody(node) {
        if (isStimulusController(node.parent, bindings)) reportProblems(context, new ActionNames(node, bindings))
      }
    }
  }
}

class ActionNames {
  #classBody
  #bindings

  constructor(classBody, bindings) {
    this.#classBody = classBody
    this.#bindings = bindings
  }

  get problems() {
    return this.#classBody.body.filter(isPublicAction)
      .map((member) => this.#problemAt(member))
      .filter(Boolean)
  }

  #problemAt(member) {
    const key = resolvedMemberKeyOf(member, this.#bindings)
    return key && ON_PREFIX.test(key.name) ? { node: key.node, messageId: "onPrefix", data: { name: key.name } } : null
  }
}
