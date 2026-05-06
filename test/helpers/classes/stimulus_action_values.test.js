import assert from "node:assert/strict"
import { test } from "node:test"
import { StimulusActionValues } from "#helpers/classes/stimulus_action_values"
import { BindingResolver } from "#helpers/scope/binding_resolver"
import { ParsedCode } from "#support"

test("binds an action's target through a destructured argument and keeps independent calls separate", () => {
  const parsed = new ParsedCode(`
    function refresh({ target }) { use(target.dataset) }
    function open(event) {
      refresh({ target: event.currentTarget })
      refresh({ target: unrelated })
    }
  `)
  const { read, calls } = refreshCallsIn(parsed)

  assert.equal(calls[0].canBe(read.arguments[0], "dataset"), true)
  assert.equal(calls[1].canBe(read.arguments[0], "dataset"), false)
  assert.notEqual(calls[0].signature, calls[1].signature)
})

test("exposes the target through a capture but treats a detached dataset spread as plain data", () => {
  const parsed = new ParsedCode(`
    function open(event) {
      const read = () => event.currentTarget
      send({ ...event.currentTarget.dataset })
    }
  `)
  const read = parsed.firstNodeOfType("ArrowFunctionExpression")
  const values = actionValuesOf(parsed, parsed.firstNodeOfType("FunctionDeclaration"))

  assert.equal(values.forCall(read, { args: [], isRecursive: false }).isDefinitely(read.body, "target"), true)
  assert.equal(values.exposesActionState(parsed.firstNodeOfType("CallExpression").arguments), false)
})

function refreshCallsIn(parsed) {
  const [ refresh, open ] = parsed.nodesOfType("FunctionDeclaration")
  const [ read, ...calls ] = parsed.nodesOfType("CallExpression")
  const values = actionValuesOf(parsed, open)
  return { read, calls: calls.map(({ arguments: args }) => values.forCall(refresh, { args, isRecursive: false })) }
}

function actionValuesOf(parsed, action) {
  return StimulusActionValues.forEvent(action.params[0], BindingResolver.for(parsed.sourceCode))
}
