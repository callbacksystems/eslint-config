import assert from "node:assert/strict"
import { test } from "node:test"
import { BindingResolver } from "#helpers/scope/binding_resolver"
import { ParsedCode } from "#support"
import { RoutePrefix } from "#helpers/rails/route_prefix"

const INTERPOLATION = "${"
const DEPTH = 24

test("route prefixes reuse the summaries of repeated empty interpolations", () => {
  const parsed = new ParsedCode(sharedEmptyInterpolations())
  const { arguments: argumentsOfCall } = parsed.firstNodeOfType("CallExpression")
  const prefix = new RoutePrefix(argumentsOfCall[0], new BoundedBindings(parsed.sourceCode))

  assert.ok(prefix.isRoute)
})

test("route prefixes stop at a recursive expression with an incomplete prefix", () => {
  const reference = { type: "Identifier" }
  const expression = {
    type: "BinaryExpression", operator: "+", left: { type: "Literal", value: "/" }, right: reference
  }
  const prefix = new RoutePrefix(reference, { stableValueFor: () => expression })

  assert.equal(prefix.text, "/")
  assert.ok(!prefix.isRoute)
})

function sharedEmptyInterpolations() {
  return [
    'const part0 = ""',
    ...Array.from({ length: DEPTH }, (_, index) =>
      `const part${index + 1} = \`${INTERPOLATION}part${index}}${INTERPOLATION}part${index}}\``),
    `fetch(\`/${INTERPOLATION}part${DEPTH}}items\`)`
  ].join("\n")
}

class BoundedBindings {
  #bindings
  #lookups = 0

  constructor(sourceCode) {
    this.#bindings = BindingResolver.for(sourceCode)
  }

  stableValueFor(node) {
    this.#lookups += 1
    assert.ok(this.#lookups <= DEPTH * 6, "bound lookups by the number of interpolation sites")
    return this.#bindings.stableValueFor(node)
  }
}
