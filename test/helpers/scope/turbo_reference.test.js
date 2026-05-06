import assert from "node:assert/strict"
import { test } from "node:test"
import { BindingResolver } from "#helpers/scope/binding_resolver"
import { isTurboAccess } from "#helpers/scope/turbo_reference"
import { ParsedCode } from "#support"

test("recognizes both a named Turbo import and a Rails Turbo namespace alias", () => {
  assert.deepEqual(visitsIn(`
    import { visit as navigate } from "@hotwired/turbo"
    import { Turbo as navigation } from "@hotwired/turbo-rails"
    navigate(path)
    navigation.visit(path)
    somethingElse.visit(path)
  `), [ true, true, false ])
})

test("stops recognizing the global visit after it has been replaced", () => {
  assert.deepEqual(visitsIn("Turbo.visit(path); Turbo.visit = replacement; Turbo.visit(path)"), [ true, false ])
})

function visitsIn(code) {
  const parsed = new ParsedCode(code)
  const bindings = BindingResolver.for(parsed.sourceCode)
  return parsed.nodesOfType("CallExpression").map((call) => isTurboAccess(call.callee, "visit", bindings))
}
