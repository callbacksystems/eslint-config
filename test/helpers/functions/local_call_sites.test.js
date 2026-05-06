import assert from "node:assert/strict"
import { test } from "node:test"
import { LocalCallSites } from "#helpers/functions/local_call_sites"
import { LocalFunctionForwarding } from "#helpers/functions/local_function_forwarding"
import { BindingResolver } from "#helpers/scope/binding_resolver"
import { ParsedCode } from "#support"

test("ignores an inline call on an unreachable branch", () => {
  const parsed = new ParsedCode("false && (function route() {})()")
  assert.deepEqual(LocalCallSites.for(BindingResolver.for(parsed.sourceCode))
    .withinParentOf(parsed.firstNodeOfType("FunctionExpression")), [])
})

test("tracks direct and native forwarded calls to the same declaration", () => {
  const parsed = new ParsedCode("function route(value) { return value }; route(1); route.call(null, 2)")
  const bindings = BindingResolver.for(parsed.sourceCode)
  const sites = new LocalCallSites(bindings, { forwarding: LocalFunctionForwarding.for(bindings) })

  assert.deepEqual(sites.withinParentOf(parsed.firstNodeOfType("FunctionDeclaration")),
    parsed.nodesOfType("CallExpression"))
})
