import assert from "node:assert/strict"
import { test } from "node:test"
import { javascriptPathOf } from "#helpers/rails/javascript_path"

test("returns the path within app/javascript with separators normalized", () => {
  assert.equal(javascriptPathOf("app/javascript/application.js"), "application.js")
  assert.equal(javascriptPathOf(String.raw`C:\work\app\javascript\controllers\item_controller.js`),
    "controllers/item_controller.js")
})

test("only recognizes the app/javascript directory by whole path segments", () => {
  assert.equal(javascriptPathOf("/work/myapp/javascript/application.js"), null)
  assert.equal(javascriptPathOf("/work/app/javascript_helpers/application.js"), null)
})
