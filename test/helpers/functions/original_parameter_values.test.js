import assert from "node:assert/strict"
import { test } from "node:test"
import { BindingResolver } from "#helpers/scope/binding_resolver"
import { OriginalParameterValues } from "#helpers/functions/original_parameter_values"
import { ParsedCode } from "#support"

test("recognizes reads before reassignment and through an unreachable write", () => {
  const parsed = new ParsedCode(`
    function open(value = initial) {
      if (false) value = ignored
      use(value)
      value = replacement
      use(value)
    }
  `)
  const [ before, after ] = parsed.nodesOfType("CallExpression")
  const values = OriginalParameterValues.for(BindingResolver.for(parsed.sourceCode))

  assert.equal(values.parameterAt(before.arguments[0]), parsed.firstNodeOfType("FunctionDeclaration").params[0].left)
  assert.equal(values.parameterAt(after.arguments[0]), null)
})

test("does not attribute a shadowing local binding to a parameter", () => {
  const parsed = new ParsedCode("function open(value) { { const value = replacement; use(value) } }")
  const [ argument ] = parsed.firstNodeOfType("CallExpression").arguments
  assert.equal(originalParameterOf(argument, parsed.sourceCode), null)
})

function originalParameterOf(argument, sourceCode) {
  return OriginalParameterValues.for(BindingResolver.for(sourceCode)).parameterAt(argument)
}
