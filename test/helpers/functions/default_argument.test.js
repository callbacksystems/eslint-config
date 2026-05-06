import assert from "node:assert/strict"
import { test } from "node:test"
import { BindingResolver } from "#helpers/scope/binding_resolver"
import { usesDefaultArgument } from "#helpers/functions/default_argument"
import { ParsedCode } from "#support"

test("uses a default for omitted and definitely undefined arguments", () => {
  const parsed = new ParsedCode(`
    function open(value = initial) {}
    const missing = void 0
    open()
    open(missing)
    open(null)
    open(unresolved)
    function shadow(undefined) { open(undefined) }
  `)
  const bindings = BindingResolver.for(parsed.sourceCode)
  const [ parameter ] = parsed.firstNodeOfType("FunctionDeclaration").params
  assert.deepEqual(parsed.nodesOfType("CallExpression")
    .map((call) => usesDefaultArgument(parameter, call.arguments[0], bindings)), [ true, true, false, false, false ])
})
