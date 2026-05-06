import assert from "node:assert/strict"
import { test } from "node:test"
import { BindingResolver } from "#helpers/scope/binding_resolver"
import { CallInvocation } from "#helpers/objects/call_invocation"
import { GlobalValueIdentity } from "#helpers/scope/global_value_identity"
import { ParsedCode } from "#support"

test("exposes the callee and arguments of a native Reflect.apply invocation", () => {
  const parsed = new ParsedCode("Reflect.apply(Object.assign, null, [target, source])")
  const call = parsed.firstNodeOfType("CallExpression")
  const invocation = invocationOf(call, parsed.sourceCode)

  assert.equal(invocation.isReflectForwarded, true)
  assert.equal(invocation.callee, call.arguments[0])
  assert.deepEqual(invocation.arguments, call.arguments[2].elements)
  assert.equal(isNativeAssign(invocation, parsed.sourceCode), true)
})

test("retains a forwarded callee reference without assuming a replaced call method is native", () => {
  const parsed = new ParsedCode("Object.assign.call = replacement; Object.assign.call(null, target, source)")
  const call = parsed.firstNodeOfType("CallExpression")
  const invocation = invocationOf(call, parsed.sourceCode)

  assert.equal(invocation.forwardedCallee, call.callee.object)
  assert.equal(isNativeAssign(invocation, parsed.sourceCode), false)
})

function invocationOf(call, sourceCode) {
  const bindings = BindingResolver.for(sourceCode)
  const globals = new GlobalValueIdentity(bindings)
  return new CallInvocation(call, bindings, {
    isReflectApply: (callee) => globals.matches(callee, "Reflect", [ "apply" ])
  })
}

function isNativeAssign(invocation, sourceCode) {
  const globals = new GlobalValueIdentity(BindingResolver.for(sourceCode))
  return invocation.isExactFor(globals, { globalName: "Object", memberName: "assign" })
}
