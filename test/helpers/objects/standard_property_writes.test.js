import assert from "node:assert/strict"
import { test } from "node:test"
import { BindingResolver } from "#helpers/scope/binding_resolver"
import { StandardPropertyWrites } from "#helpers/objects/standard_property_writes"
import { ParsedCode } from "#support"

test("exposes a Reflect.set write to a distinct receiver without attributing it to the target", () => {
  const parsed = new ParsedCode('Reflect.set(target, "url", "/updated", receiver)')
  const call = parsed.firstNodeOfType("CallExpression")
  const writes = new StandardPropertyWrites(call, BindingResolver.for(parsed.sourceCode))

  assert.equal(writes.isRecognized, true)
  assert.deepEqual(writes.values, [])
  assert.deepEqual(writes.receiverWrites, [ { name: "url", target: call.arguments[3], value: call.arguments[2] } ])
})

test("resolves data assignments through native Reflect.apply", () => {
  const parsed = new ParsedCode("Reflect.apply(Object.assign, null, [target, { value: 1 }])")
  const call = parsed.firstNodeOfType("CallExpression")
  const [ target, source ] = call.arguments[2].elements

  assert.deepEqual(new StandardPropertyWrites(call, BindingResolver.for(parsed.sourceCode)).dataAssignments,
    [ { target, name: "value", value: source.properties[0].value } ])
})
