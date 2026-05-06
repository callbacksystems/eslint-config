import assert from "node:assert/strict"
import { test } from "node:test"
import { BindingResolver } from "#helpers/scope/binding_resolver"
import { ElementStateWrites } from "#helpers/objects/element_state_writes"
import { ParsedCode } from "#support"

test("finds another attribute write through an alias and a local helper", () => {
  assert.equal(hasOtherWriteIn("const alias = button; reset(alias);"), true)
  assert.equal(hasOtherWriteIn("reset(other);"), false)
})

function hasOtherWriteIn(operation) {
  const parsed = new ParsedCode(`
    function reset(target) { target.removeAttribute("aria-expanded") }
    function refresh(button) {
      button.ariaExpanded = "true"
      ${operation}
    }
  `)
  return new ElementStateWrites(parsed.firstNodeOfType("AssignmentExpression").left, {
    attribute: "ariaExpanded", bindings: BindingResolver.for(parsed.sourceCode), toggles: []
  }).hasOther
}
