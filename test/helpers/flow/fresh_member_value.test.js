import assert from "node:assert/strict"
import { test } from "node:test"
import { BindingResolver } from "#helpers/scope/binding_resolver"
import { FreshMemberValue } from "#helpers/flow/fresh_member_value"
import { ParsedCode } from "#support"

test("array member names stop at the spread that makes indexes uncertain", () => {
  const parsed = new ParsedCode("const values = [first, ...rest, last]")
  const array = parsed.firstNodeOfType("ArrayExpression")
  const value = new FreshMemberValue(array, {
    access: { arrayIndex: 0 }, bindings: BindingResolver.for(parsed.sourceCode)
  })

  assert.deepEqual([ ...value.names ], [ "0" ])
  assert.equal(value.value, array.elements[0])
})
