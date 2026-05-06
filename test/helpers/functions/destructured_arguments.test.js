import assert from "node:assert/strict"
import { test } from "node:test"
import { destructuredArgumentsOf } from "#helpers/functions/destructured_arguments"
import { BindingResolver } from "#helpers/scope/binding_resolver"
import { ParsedCode } from "#support"

test("selects only the default when an object property is explicitly undefined", () => {
  const entries = argumentBindingsIn("function route({ path = '/' }) {}; route({ path: undefined })")

  assert.equal(entries.length, 1)
  assert.equal(entries[0].argument.value, "/")
  assert.ok(entries[0].isDefault)
})

function argumentBindingsIn(code) {
  const parsed = new ParsedCode(code)
  const [ argument ] = parsed.firstNodeOfType("CallExpression").arguments
  const [ pattern ] = parsed.firstNodeOfType("FunctionDeclaration").params
  return destructuredArgumentsOf(pattern, { argument, bindings: BindingResolver.for(parsed.sourceCode) })
    .filter((entry) => entry.pattern.type === "Identifier").toArray()
}
