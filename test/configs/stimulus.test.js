import assert from "node:assert/strict"
import { test } from "node:test"
import { Linter } from "eslint"
import stimulus from "#stimulus"
import { dedent } from "#support"

const CONTROLLER_MODULE = "callbacksystems/stimulus/controller-module"

test("the Stimulus preset checks controller directories at any depth", () => {
  const linter = new Linter()
  const files = [ "controllers/helper.js", "src/controllers/admin/helper.js", "app/javascript/controllers/helper.js" ]
  files.forEach((filename) => {
    assert.ok(linter.verify("export const limit = 2", stimulus, filename).some(isControllerModuleMessage), filename)
  })
})

test("the Stimulus preset keeps controller module restrictions within controllers", () => {
  const linter = new Linter()
  assert.ok(!linter.verify("export const limit = 2", stimulus, "src/lib/helper.js").some(isControllerModuleMessage))
})

test("the Stimulus preset leaves test modules within controller directories available for test cases", () => {
  const linter = new Linter()
  const files = [ "test/controllers/item_controller_test.js", "src/controllers/item_controller.test.js" ]
  files.forEach((filename) => {
    assert.ok(!linter.verify('test("opens", () => {})', stimulus, filename).some(isControllerModuleMessage), filename)
  })
})

test("the Stimulus preset checks actions in a controller with an imported base", () => {
  const linter = new Linter()
  const controller = dedent`
    import BaseController from "../lib/base_controller.js"

    export default class extends BaseController {
      onOpen(event) {
        event.preventDefault()
        return event.currentTarget.dataset.url
      }
    }
  `
  const files = [ "src/controllers/item_controller.js", "app/javascript/controllers/item_controller.js" ]
  files.forEach((filename) => {
    assert.deepEqual(linter.verify(controller, stimulus, filename).map(({ ruleId }) => ruleId)
      .sort((left, right) => left.localeCompare(right)), [
      "callbacksystems/stimulus/action-naming",
      "callbacksystems/stimulus/prefer-action-options",
      "callbacksystems/stimulus/prefer-action-params"
    ])
  })

  assert.deepEqual(linter.verify(controller, stimulus, "src/lib/item_controller.js"), [])
  assert.deepEqual(linter.verify(controller, stimulus, "test/controllers/item_controller.js"), [])
})

test("the Stimulus preset rejects a controller export extending a Node built-in", () => {
  const linter = new Linter()
  const code = dedent`
    import { EventEmitter } from "node:events"
    export default class extends EventEmitter {
      onOpen() {}
    }
  `

  assert.deepEqual(
    linter.verify(code, stimulus, "src/controllers/item_controller.js").map(({ ruleId, messageId }) => ({
      ruleId, messageId
    })),
    [ { ruleId: CONTROLLER_MODULE, messageId: "export" } ]
  )
})

function isControllerModuleMessage(message) {
  return message.ruleId === CONTROLLER_MODULE
}
