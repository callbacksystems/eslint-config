import assert from "node:assert/strict"
import { test } from "node:test"
import { BindingResolver } from "#helpers/scope/binding_resolver"
import { domAttributeWriteOf } from "#helpers/objects/dom_attribute_write"
import { ParsedCode } from "#support"

test("normalizes HTML names and distinguishes an unknown name from a nonwrite", () => {
  const parsed = new ParsedCode(`
    const name = "DATA-URL"
    button.setAttribute(name, "/updated")
    button.toggleAttribute(dynamicName)
    button.getAttribute("data-url")
  `)
  const bindings = BindingResolver.for(parsed.sourceCode)
  const [ set, toggle, read ] = parsed.nodesOfType("CallExpression")

  assert.deepEqual(domAttributeWriteOf(set, bindings), { target: set.callee.object, name: "data-url" })
  assert.deepEqual(domAttributeWriteOf(toggle, bindings), { target: toggle.callee.object, name: null })
  assert.equal(domAttributeWriteOf(read, bindings), null)
})

test("recognizes a null namespace while preserving the name passed to the namespace API", () => {
  const parsed = new ParsedCode(`
    button.setAttributeNS(null, "data-URL", "/updated")
    button.removeAttributeNS("urn:example", "data-URL")
  `)
  const bindings = BindingResolver.for(parsed.sourceCode)
  const [ set, remove ] = parsed.nodesOfType("CallExpression")

  assert.deepEqual(domAttributeWriteOf(set, bindings), { target: set.callee.object, name: "data-URL" })
  assert.equal(domAttributeWriteOf(remove, bindings), null)
})
