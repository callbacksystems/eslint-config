import assert from "node:assert/strict"
import { test } from "node:test"
import { BindingResolver } from "#helpers/scope/binding_resolver"
import { DynamicBindingCoverage } from "#helpers/scope/dynamic_binding_coverage"
import { ParsedCode } from "#support"

test("intercepts visible mutable bindings while retaining immutable bindings", () => {
  const parsed = new ParsedCode(`
    let variable
    const constant = 1
    use(variable, constant)
    function inside() { eval(source) }
  `)
  const [ use, directEval ] = parsed.nodesOfType("CallExpression")
  const coverage = coverageOf(parsed.sourceCode, [ directEval ])

  assert.deepEqual(use.arguments.map((node) => coverage.intercepts(lookupAt(node, parsed.sourceCode))), [ true, false ])
})

test("intercepts an unresolved global only if at least one eval scope has no shadowing binding", () => {
  const parsed = new ParsedCode(`
    function first() { let external; eval(source) }
    function second() { eval(source) }
  `)
  const [ first, second ] = parsed.nodesOfType("CallExpression")
  const lookup = lookupFor("external")

  assert.equal(coverageOf(parsed.sourceCode, [ first ]).intercepts(lookup), false)
  assert.equal(coverageOf(parsed.sourceCode, [ first, second ]).intercepts(lookup), true)
})

function coverageOf(sourceCode, calls) {
  return new DynamicBindingCoverage(sourceCode.scopeManager, new Set(calls.map((call) => sourceCode.getScope(call))))
}

function lookupAt(node, sourceCode) {
  return lookupFor(node.name, BindingResolver.for(sourceCode).variableFor(node))
}

function lookupFor(name, variable = null) {
  return { name, isUnresolved: !variable, hasBindingIn: (bindings) => bindings.has(variable) }
}
