// `Turbo.renderStreamMessage` drives Turbo Streams from JavaScript. Keep the server as the source of truth: render
// streams from a native form submission, or fall back to `@rails/request.js` when a manual fetch is unavoidable.

import { BindingResolver } from "#helpers/scope/binding_resolver"
import { isTurboAccess } from "#helpers/scope/turbo_reference"

export default {
  meta: {
    type: "suggestion",
    docs: { description: "Disallow Turbo.renderStreamMessage; let the server drive Turbo Streams" },
    schema: [],
    messages: {
      noRenderStreamMessage:
        "Avoid `Turbo.renderStreamMessage`; let the server drive Turbo Streams via a form or `@rails/request.js`."
    }
  },
  create(context) {
    const bindings = BindingResolver.for(context.sourceCode)
    return {
      MemberExpression(node) {
        if (isTurboAccess(node, "renderStreamMessage", bindings)) {
          context.report({ node, messageId: "noRenderStreamMessage" })
        }
      }
    }
  }
}
