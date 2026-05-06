import assert from "node:assert/strict"
import { test } from "node:test"
import { BindingResolver } from "#helpers/scope/binding_resolver"
import { BindingTimeline } from "#helpers/scope/binding_timeline"
import { ParsedCode } from "#support"

test("resolves the latest dominating reassignment independently of an unreachable write", () => {
  const parsed = new ParsedCode("let value = first; value = second; if (false) value = third; use(value)")
  assert.equal(assignmentOf(parsed.firstNodeOfType("CallExpression").arguments[0], parsed.sourceCode),
    parsed.firstNodeOfType("AssignmentExpression").right)
})

test("tracks writes to an unresolved global only from the point of reassignment", () => {
  const parsed = new ParsedCode("use(fetch); fetch = replacement; use(fetch)")
  const timeline = new BindingTimeline(parsed.sourceCode.scopeManager)
  const [ before, after ] = parsed.nodesOfType("CallExpression")

  assert.equal(timeline.isOriginalGlobalAt(before.arguments[0], null), true)
  assert.equal(timeline.isOriginalGlobalAt(after.arguments[0], null), false)
})

function assignmentOf(identifier, sourceCode) {
  const timeline = new BindingTimeline(sourceCode.scopeManager)
  return timeline.assignmentAt(identifier, BindingResolver.for(sourceCode).variableFor(identifier))
}
