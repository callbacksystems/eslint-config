import assert from "node:assert/strict"
import { test } from "node:test"
import { ActionValueExpressions } from "#helpers/classes/action_value_expressions"
import { BindingResolver } from "#helpers/scope/binding_resolver"
import { ParsedCode } from "#support"

test("returns only reachable values of a conditional with a stable condition", () => {
  const parsed = new ParsedCode("const enabled = false; use(enabled ? first : second, possible ? first : second)")
  const [ known, unknown ] = parsed.nodesOfType("ConditionalExpression")
  const expressions = new ActionValueExpressions(BindingResolver.for(parsed.sourceCode))

  assert.deepEqual(expressions.conditionalValuesOf(known), [ known.alternate ])
  assert.deepEqual(expressions.conditionalValuesOf(unknown), [ unknown.consequent, unknown.alternate ])
})

test("does not pass the live dataset reference through an object spread", () => {
  const parsed = new ParsedCode("use({ ...dataset, ...options, button })")
  const values = new ActionValueExpressions(BindingResolver.for(parsed.sourceCode))

  assert.deepEqual(values.passedValuesOf(parsed.firstNodeOfType("ObjectExpression"), (node) => node.name === "dataset")
    .map((node) => node.name), [ "options", "button" ])
})
