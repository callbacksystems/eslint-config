import assert from "node:assert/strict"
import { test } from "node:test"
import { BindingResolver } from "#helpers/scope/binding_resolver"
import { NativePromiseContinuations } from "#helpers/flow/native_promise_continuations"
import { ParsedCode } from "#support"

test("a multi-statement promise callback leaves both settlement outcomes possible", () => {
  const parsed = new ParsedCode(`
    Promise.resolve().then(() => {
      confirm()
      return 1
    }).then(function accepted() {}, function rejected() {})
  `)
  const [ call ] = parsed.nodesOfType("CallExpression")

  assert.deepEqual(handlerNamesAt(call, parsed.sourceCode), [ "accepted", "rejected" ])
})

function handlerNamesAt(call, sourceCode) {
  return NativePromiseContinuations.for(BindingResolver.for(sourceCode))
    .handlersAt(call).map(({ functionNode }) => functionNode.id.name)
}
