import assert from "node:assert/strict"
import { test } from "node:test"
import { BreakEscapes } from "#helpers/flow/break_escapes"
import { ParsedCode } from "#support"

test("finds a break to an outer label while ignoring a break confined to a nested switch", () => {
  const parsed = new ParsedCode(`
    outer: for (const group of groups) {
      for (const item of group) {
        if (item.stop) break outer
      }
    }
    for (const item of items) {
      switch (item.state) { case "closed": break }
    }
  `)
  const breaks = new BreakEscapes(parsed.sourceCode.ast.range[1])
  parsed.nodesOfType("BreakStatement").forEach((node) => breaks.add(node))
  const [ outer, inner, independent ] = parsed.nodesOfType("ForOfStatement")

  assert.equal(breaks.hasCrossingFor(outer), true)
  assert.equal(breaks.hasCrossingFor(inner), true)
  assert.equal(breaks.hasCrossingFor(independent), false)
})
