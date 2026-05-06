import assert from "node:assert/strict"
import { test } from "node:test"
import { BindingResolver } from "#helpers/scope/binding_resolver"
import { ImplicitCalls } from "#helpers/flow/implicit_calls"
import { dedent, ParsedCode } from "#support"

test("copying a template literal without substitutions needs no implicit call", () => {
  assert.equal(canCallForSpread("const copy = { ...`text` }"), false)
  assert.equal(canCallForSpread(dedent`const copy = { ...${"`"}${"$"}{value}${"`"} }`), true)
})

test("a redeclared variable is not proven to contain undefined when spread", () => {
  assert.equal(canCallForSpread("var source; var source = external; const copy = { ...source }"), true)
})

function canCallForSpread(code) {
  const parsed = new ParsedCode(code)
  return new ImplicitCalls(parsed.sourceCode, BindingResolver.for(parsed.sourceCode))
    .areUnknownAt(parsed.firstNodeOfType("SpreadElement"))
}
