import rule from "#rules/rails/javascript_layout"
import { tester } from "#support"

tester.run("rails/javascript-layout", rule, {
  valid: [
    { filename: "app/javascript/application.js", code: '// Bootstrap\nimport "initializers/setup"' },
    { filename: "app/javascript/lib/chat/history.js", code: "export default class History {}" },
    { filename: "app/javascript/initializers/worker.js", code: "register()" },
    { filename: "scripts/application.js", code: "register()" }
  ],
  invalid: [
    { filename: "app/javascript/i18n.js", code: "translate()", errors: [ { messageId: "directory" } ] },
    { filename: "app/javascript/chat/history.js", code: "load()", errors: [ { messageId: "directory" } ] },
    {
      filename: "app/javascript/controllers/application.js",
      code: "start()",
      errors: [ { messageId: "duplicateEntry" } ]
    },
    { filename: "app/javascript/application.js", code: "start()", errors: [ { messageId: "entryStatement" } ] },
    { filename: "app/javascript/application.js", code: '"use strict"', errors: [ { messageId: "entryStatement" } ] }
  ]
})
