import assert from "node:assert/strict"
import { test } from "node:test"
import { BindingResolver } from "#helpers/scope/binding_resolver"
import { DestructuredBindingPath } from "#helpers/scope/destructured_binding_path"
import { ParsedCode } from "#support"

test("retains defaults at their own depth in a possible binding path", () => {
  const parsed = new ParsedCode("const { group: { value = fallback } = defaults } = options; use(value)")
  const path = new DestructuredBindingPath(parsed.firstNodeOfType("CallExpression").arguments[0],
    BindingResolver.for(parsed.sourceCode))

  assert.equal(path.value, null)
  assert.equal(path.possibleValue.root.name, "options")
  assert.deepEqual(path.possibleValue.members, [ "group", "value" ])
  assert.deepEqual(path.possibleValue.fallbacks.map(({ root, members }) => [ root.name, members ]),
    [ [ "fallback", [] ], [ "defaults", [ "value" ] ] ])
})

test("finds the containing parameter for a renamed destructured binding", () => {
  const parsed = new ParsedCode("function open({ group: { value: result } } = defaults) { use(result) }")
  const bindings = BindingResolver.for(parsed.sourceCode)
  const path = DestructuredBindingPath.parameterOf(
    bindings.definitionFor(parsed.firstNodeOfType("CallExpression").arguments[0]), bindings)

  assert.equal(path.parameter, parsed.firstNodeOfType("FunctionDeclaration").params[0])
  assert.deepEqual(path.members, [ "group", "value" ])
})
