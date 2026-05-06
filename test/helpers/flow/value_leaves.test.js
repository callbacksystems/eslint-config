import assert from "node:assert/strict"
import { test } from "node:test"
import { valueLeavesFrom } from "#helpers/flow/value_leaves"

test("visits shared descendants once, tolerates cycles, and omits branches with no values", () => {
  const values = new Map([
    [ "entry", [ "left", "right", "empty" ] ],
    [ "left", [ "entry", "shared" ] ],
    [ "right", [ "shared", "other" ] ],
    [ "empty", [] ]
  ])
  assert.deepEqual(Array.from(valueLeavesFrom([ "entry" ], (value) => values.get(value))), [ "shared", "other" ])
})
