import assert from "node:assert/strict"
import { test } from "node:test"
import { BindingResolver } from "#helpers/scope/binding_resolver"
import { ExactRegexpLiteral } from "#helpers/flow/exact_regexp_literal"
import { ParsedCode } from "#support"

test("a regular expression alias is confined through a native test", () => {
  assert.equal(isExactAfter("new RegExp(pattern).test('value')"), true)
  assert.equal(isExactAfter("new RegExp(pattern).test?.('value')"), false)
  assert.equal(isExactAfter("consume(new RegExp(pattern))"), false)
})

function isExactAfter(operation) {
  const parsed = new ParsedCode(`const pattern = /value/; ${operation}; const reference = pattern`)
  return new ExactRegexpLiteral(
    parsed.nodesOfType("VariableDeclarator").at(-1).init,
    BindingResolver.for(parsed.sourceCode)
  ).isPresent
}
