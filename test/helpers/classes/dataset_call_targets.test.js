import assert from "node:assert/strict"
import { test } from "node:test"
import { BindingResolver } from "#helpers/scope/binding_resolver"
import { DatasetCallTargets } from "#helpers/classes/dataset_call_targets"
import { ParsedCode } from "#support"

test("uses native Array.from to consume a generator and keeps the original generator arguments", () => {
  const parsed = new ParsedCode(`
    function* refresh(button) { yield button }
    const collect = Array.from
    const iterator = refresh(element)
    collect(iterator)
  `)
  const [ creation, consume ] = parsed.nodesOfType("CallExpression")
  const result = targetsIn(parsed).targetOf(consume)

  assert.equal(result.functionNode, parsed.firstNodeOfType("FunctionDeclaration"))
  assert.deepEqual(result.args, creation.arguments)
  assert.equal(result.generatorAdvance, "iteration")
  assert.equal(result.hasUnresolvedEffects, true)
})

test("does not assign iterator semantics to a replaced Array.from", () => {
  const parsed = new ParsedCode("Array.from = replacement; function* refresh() { yield 1 }; Array.from(refresh())")
  assert.equal(targetsIn(parsed).targetOf(parsed.firstNodeOfType("CallExpression")), null)
})

test("a destructuring read requests only the advances needed for its element", () => {
  const parsed = new ParsedCode("function* values() { yield 1; yield 2 }; const [first, second] = values()")
  assert.deepEqual(destructuringTimingOf(parsed, 1), { generatorAdvance: 1, closesIterator: false })
  assert.deepEqual(destructuringTimingOf(parsed, null), { generatorAdvance: 2, closesIterator: true })
})

test("marks a cycle when a later call connects it and keeps unrelated calls separate", () => {
  const parsed = new ParsedCode("function first() {} function second() {} function unrelated() {}")
  const [ first, second, unrelated ] = parsed.nodesOfType("FunctionDeclaration")
  const targets = targetsIn(parsed)

  assert.equal(targets.isRecursiveCall({ caller: first, callee: second }), false)
  assert.equal(targets.isRecursiveCall({ caller: second, callee: first }), true)
  assert.equal(targets.isRecursiveCall({ caller: first, callee: second }), true)
  assert.equal(targets.isRecursiveCall({ caller: first, callee: unrelated }), false)
})

function targetsIn(parsed) {
  return new DatasetCallTargets(BindingResolver.for(parsed.sourceCode))
}

function destructuringTimingOf(parsed, advances) {
  const { generatorAdvance, closesIterator } = targetsIn(parsed).targetOf(parsed.firstNodeOfType("ArrayPattern"), {
    advancesBeforeRead: () => advances
  })
  return { generatorAdvance, closesIterator }
}
