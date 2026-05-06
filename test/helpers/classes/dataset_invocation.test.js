import assert from "node:assert/strict"
import { test } from "node:test"
import { DatasetInvocation } from "#helpers/classes/dataset_invocation"
import { ExecutionDominance } from "#helpers/flow/execution_dominance"
import { ParsedCode } from "#support"

test("runs generator parameter initializers at creation and body operations when advanced", () => {
  const parsed = new ParsedCode(`
    function* update(value = fallback()) {
      first()
      yield
      second()
    }
  `)
  const [ fallback, first, second ] = parsed.nodesOfType("CallExpression")

  assert.deepEqual(operationsOf(parsed, { initializers: [ fallback ] }), [ fallback ])
  assert.deepEqual(operationsOf(parsed, { initializers: [ fallback ], generatorAdvance: 1 }), [ first ])
  assert.deepEqual(operationsOf(parsed, { initializers: [ fallback ], generatorAdvance: 2 }), [ first, second ])
})

function operationsOf(parsed, { initializers, generatorAdvance }) {
  return Array.from(DatasetInvocation.forCall(parsed.firstNodeOfType("FunctionDeclaration"), {
    generatorAdvance, execution: new ExecutionDominance(parsed.sourceCode.ast),
    values: { initializersIn: () => initializers }
  }).writes)
}
