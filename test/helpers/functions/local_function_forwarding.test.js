import assert from "node:assert/strict"
import { test } from "node:test"
import { LocalFunctionForwarding } from "#helpers/functions/local_function_forwarding"
import { BindingResolver } from "#helpers/scope/binding_resolver"
import { ParsedCode } from "#support"

test("rejects receivers that may provide their own call implementation", () => {
  assert.equal(invocationIn("const handler = { call() {} }; handler.call(null, 1)"), null)
})

test("does not assume that a dynamic receiver has a local class method", () => {
  assert.equal(invocationIn("function route() { this.handler.call(null, 1) }"), null)
})

function invocationIn(code) {
  const parsed = new ParsedCode(code)
  return LocalFunctionForwarding.for(BindingResolver.for(parsed.sourceCode))
    .invocationFor(parsed.firstNodeOfType("CallExpression"))
}
