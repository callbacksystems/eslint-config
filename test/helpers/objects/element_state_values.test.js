import assert from "node:assert/strict"
import { test } from "node:test"
import { BindingResolver } from "#helpers/scope/binding_resolver"
import { ElementStateValues } from "#helpers/objects/element_state_values"
import { ParsedCode } from "#support"

test("tracks an element, its class list, and a disjoint token through local parameters", () => {
  const parsed = new ParsedCode(`
    function update(element, classes, token) { use(element, classes, token) }
    update(button, button.classList, "other")
  `)
  const [ use, update ] = parsed.nodesOfType("CallExpression")
  const values = new ElementStateValues({
    bindings: BindingResolver.for(parsed.sourceCode),
    isElement: (node) => node.type === "Identifier" && node.name === "button",
    matchesToken: (token) => token === "open"
  }).forCall(parsed.firstNodeOfType("FunctionDeclaration"), update.arguments)
  assert.equal(values.isElement(use.arguments[0]), true)
  assert.equal(values.isClassList(use.arguments[1]), true)
  assert.equal(values.canMatchToken(use.arguments[2]), false)
})
