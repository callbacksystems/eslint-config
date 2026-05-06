import assert from "node:assert/strict"
import { test } from "node:test"
import { keepsClassUse, staysAt } from "#helpers/flow/module_value_flow"
import { ModuleView } from "#helpers/flow/module_view"
import { ParsedCode } from "#support"

test("follows a constructed value through local aliases and detects when it is handed to outside code", () => {
  const parsed = new ParsedCode(`
    class Item {}
    const stored = new Item()
    const alias = stored
    alias.open()
    const escaped = new Item()
    publish(escaped)
  `)
  const view = new ModuleView(parsed.sourceCode)
  const [ stored, escaped ] = parsed.nodesOfType("NewExpression")

  assert.equal(staysAt(stored, view), true)
  assert.equal(staysAt(escaped, view), false)
  assert.equal(keepsClassUse(stored.callee, view), true)
  assert.equal(keepsClassUse(escaped.callee, view), false)
})
