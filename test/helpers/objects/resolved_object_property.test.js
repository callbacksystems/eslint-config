import assert from "node:assert/strict"
import { test } from "node:test"
import { BindingResolver } from "#helpers/scope/binding_resolver"
import { ResolvedObjectProperty } from "#helpers/objects/resolved_object_property"
import { ParsedCode } from "#support"

test("distinguishes the prototype setter from a computed property of the same name", () => {
  const [ setter, data ] = propertiesIn('use({ __proto__: null, ["__proto__"]: prototype })')

  assert.equal(setter.isPrototypeSetter, true)
  assert.equal(data.isPrototypeSetter, false)
  assert.equal(data.writeName, "__proto__")
  assert.equal(data.writtenValue, data.value)
})

test("exposes an accessor as a possible descriptor write with an unknown value", () => {
  const [ accessor, inert ] = propertiesIn("use({ get flag() { return true }, enumerable: true })")

  assert.equal(accessor.isAccessorOrMethod, true)
  assert.equal(accessor.canReplaceDescriptorValue, true)
  assert.equal(accessor.writtenValue, null)
  assert.equal(inert.canReplaceDescriptorValue, false)
})

function propertiesIn(code) {
  const parsed = new ParsedCode(code)
  const bindings = BindingResolver.for(parsed.sourceCode)
  return parsed.nodesOfType("Property")
    .map((node) => new ResolvedObjectProperty(node, { bindings, isKeyValid: Boolean }))
}
