import rule from "#rules/turbo/no_render_stream_message"
import { dedent, tester } from "#support"

tester.run("turbo/no-render-stream-message", rule, {
  valid: [
    "const turbo = window.Turbo; Turbo.renderStreamMessage = custom; turbo.renderStreamMessage(html)",
    dedent`Turbo.visit("/home")`,
    "stream.renderStreamMessage(html)",
    "other.renderStreamMessage(html)",
    "function render(window) { window.Turbo.renderStreamMessage(html) }",
    "function render(Turbo) { Turbo.renderStreamMessage(html) }",
    "const Turbo = stream; Turbo.renderStreamMessage(html)",
    "Turbo = custom; Turbo.renderStreamMessage(html)",
    "Turbo = custom; window.Turbo.renderStreamMessage(html)",
    "if (testMode) { Turbo = custom } window.Turbo.renderStreamMessage(html)",
    "window.Turbo = custom; window.Turbo.renderStreamMessage(html)",
    "globalThis.Turbo = custom; globalThis.Turbo.renderStreamMessage(html)",
    "globalThis.Turbo = custom; window.Turbo.renderStreamMessage(html)",
    "window.Turbo = custom; self.Turbo.renderStreamMessage(html)",
    "self.Turbo = custom; Turbo.renderStreamMessage(html)",
    'import Turbo from "./turbo.js"; Turbo.renderStreamMessage(html)',
    'import { Turbo } from "./turbo.js"; Turbo.renderStreamMessage(html)',
    'import Turbo from "@hotwired/turbo"; Turbo.renderStreamMessage(html)',
    "class C { #renderStreamMessage() {} render() { Turbo.#renderStreamMessage(html) } }"
  ],
  invalid: [
    { code: "window.Turbo.renderStreamMessage(html)", errors: [ { messageId: "noRenderStreamMessage" } ] },
    {
      code: "window.Turbo.renderStreamMessage(html); window.Turbo = custom",
      errors: [ { messageId: "noRenderStreamMessage" } ]
    },
    {
      code: "window.Turbo.renderStreamMessage(html); Turbo = custom",
      errors: [ { messageId: "noRenderStreamMessage" } ]
    },
    {
      code: "window.Turbo.renderStreamMessage(html); if (testMode) { Turbo = custom }",
      errors: [ { messageId: "noRenderStreamMessage" } ]
    },
    { code: "globalThis.Turbo.renderStreamMessage(html)", errors: [ { messageId: "noRenderStreamMessage" } ] },
    {
      code: "const turbo = window.Turbo; globalThis.Turbo = custom; turbo.renderStreamMessage(html)",
      errors: [ { messageId: "noRenderStreamMessage" } ]
    },
    {
      code: "const turbo = window.Turbo; turbo.renderStreamMessage(html)",
      errors: [ { messageId: "noRenderStreamMessage" } ]
    },
    { code: "Turbo.renderStreamMessage(html)", errors: [ { messageId: "noRenderStreamMessage" } ] },
    { code: "Turbo.renderStreamMessage(await response.text())", errors: [ { messageId: "noRenderStreamMessage" } ] },
    { code: "Turbo[`renderStreamMessage`](html)", errors: [ { messageId: "noRenderStreamMessage" } ] },
    {
      code: 'import { Turbo } from "@hotwired/turbo-rails"; Turbo.renderStreamMessage(html)',
      errors: [ { messageId: "noRenderStreamMessage" } ]
    },
    {
      code: 'import * as Turbo from "@hotwired/turbo"; Turbo.renderStreamMessage(html)',
      errors: [ { messageId: "noRenderStreamMessage" } ]
    },
    {
      code: 'import { Turbo as Engine } from "@hotwired/turbo-rails"; Engine.renderStreamMessage(html)',
      errors: [ { messageId: "noRenderStreamMessage" } ]
    },
    {
      code: 'import * as Engine from "@hotwired/turbo"; Engine.renderStreamMessage(html)',
      errors: [ { messageId: "noRenderStreamMessage" } ]
    }
  ]
})
