import assert from "node:assert/strict"
import { test } from "node:test"
import { BindingResolver } from "#helpers/scope/binding_resolver"
import { FunctionActivity } from "#helpers/flow/function_activity"
import { ParsedCode } from "#support"

test("activity already established for a caller applies to the functions it calls", () => {
  const parsed = new ParsedCode(`
    function first() { markFirst() }
    function second() { first(); markSecond() }
    second()
  `)
  const activity = new FunctionActivity(parsed.sourceCode, BindingResolver.for(parsed.sourceCode))
  const [ first, second ] = parsed.nodesOfType("CallExpression").filter((node) => node.callee.name.startsWith("mark"))

  assert.ok(activity.canExecuteNode(second))
  assert.ok(activity.canExecuteNode(first))
})

test("anonymous default exports can execute without a module-local binding", () => {
  const parsed = new ParsedCode("export default function () { mark() }")
  const activity = new FunctionActivity(parsed.sourceCode, BindingResolver.for(parsed.sourceCode))

  assert.ok(activity.canExecuteNode(parsed.firstNodeOfType("CallExpression")))
})
