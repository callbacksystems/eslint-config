import assert from "node:assert/strict"
import { test } from "node:test"
import { RouteReferences } from "#helpers/rails/route_references"
import { BindingResolver } from "#helpers/scope/binding_resolver"
import { ParsedCode } from "#support"

test("tracks a URL construction through a conditional argument into a local function", () => {
  const parsed = new ParsedCode(`
    function request(path) { fetch(path) }
    const local = new URL("/items", location.href)
    request(true ? local : "https://example.test")
  `)
  const { references, path } = routeReadOf(parsed)
  const construction = parsed.firstNodeOfType("NewExpression")

  assert.deepEqual(Array.from(references.leavesOf(path)), [ construction ])
  assert.ok(references.referencesTo(construction).some(({ identifier }) => identifier.name === "path"))
})

function routeReadOf(parsed) {
  const [ path ] = parsed.firstNodeOfType("CallExpression").arguments
  return { path, references: new RouteReferences(BindingResolver.for(parsed.sourceCode)) }
}
