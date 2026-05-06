import assert from "node:assert/strict"
import { test } from "node:test"
import { WrappableGuardTail } from "#helpers/flow/wrappable_guard_tail"
import { ParsedCode } from "#support"

test("finds the start of a tail that can be wrapped without moving earlier statements", () => {
  assert.equal(firstTailIndexOf("prepare(); if (!ready) return; update(); finish()"), 1)
  assert.equal(firstTailIndexOf("prepare(); if (!ready) return null; return result"), 1)
})

test("rejects a tail with an early return or excessive nesting", () => {
  assert.equal(firstTailIndexOf("if (!ready) return; if (stop) return; finish()"), -1)
  assert.equal(firstTailIndexOf("if (!ready) return; if (one) { if (two) { if (three) finish() } }"), -1)
})

function firstTailIndexOf(code) {
  const parsed = new ParsedCode(`function open() { ${code} }`)
  const { body } = parsed.firstNodeOfType("FunctionDeclaration").body
  return new WrappableGuardTail(body).firstIndex
}
