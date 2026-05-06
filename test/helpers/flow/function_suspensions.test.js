import assert from "node:assert/strict"
import { test } from "node:test"
import { ExecutionDominance } from "#helpers/flow/execution_dominance"
import { FunctionSuspensions } from "#helpers/flow/function_suspensions"
import { ParsedCode } from "#support"

test("distinguishes work used by await from the call that waits for its result", () => {
  const parsed = new ParsedCode("async function refresh() { consume(await load()); done() }")
  const suspensions = FunctionSuspensions.for(parsed.firstNodeOfType("FunctionDeclaration"),
    new ExecutionDominance(parsed.sourceCode.ast))
  const [ consume, load, done ] = parsed.nodesOfType("CallExpression")

  assert.equal(suspensions.canRunBeforeSuspending(load), true)
  assert.equal(suspensions.canRunBeforeSuspending(consume), false)
  assert.equal(suspensions.canRunBeforeSuspending(done), false)
})

test("counts distinct yields and can restrict suspension checks to a region", () => {
  const parsed = new ParsedCode("function* refresh() { yield; { yield; update() } }")
  const suspensions = FunctionSuspensions.forYields(parsed.firstNodeOfType("FunctionDeclaration"),
    new ExecutionDominance(parsed.sourceCode.ast))
  const [ , inner ] = parsed.nodesOfType("BlockStatement")

  assert.equal(suspensions.canRunBeforeSuspending(parsed.firstNodeOfType("CallExpression"), { times: 2 }), false)
  assert.equal(suspensions.canRunBeforeSuspending(parsed.firstNodeOfType("CallExpression"), {
    times: 2, within: inner
  }), true)
})
