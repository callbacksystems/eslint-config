import assert from "node:assert/strict"
import { test } from "node:test"
import { ContextualClassResolution } from "#helpers/classes/contextual_class_resolution"

const ABSENT_MEMBER = { functionNode: null, isAbsent: true, isUnknown: false }

test("uses the initializer's lookup for an eager access", () => {
  const initialization = { isDeferred: false }
  const partial = { functionNode: { type: "FunctionExpression" }, isAbsent: false, isUnknown: false }
  const lookup = new ContextualClassResolution(initialization, (point) => point ? partial : ABSENT_MEMBER)

  assert.equal(lookup.value, partial)
})

test("treats a deferred access as unknown when initialization changes the lookup", () => {
  const initialization = { isDeferred: true }
  const complete = { functionNode: { type: "FunctionExpression" }, isAbsent: false, isUnknown: false }
  const lookup = new ContextualClassResolution(initialization, (point) => point ? ABSENT_MEMBER : complete)

  assert.deepEqual(lookup.value, { functionNode: null, isAbsent: false, isUnknown: true })
})
