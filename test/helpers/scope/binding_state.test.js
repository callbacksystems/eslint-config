import assert from "node:assert/strict"
import { test } from "node:test"
import { BindingResolver } from "#helpers/scope/binding_resolver"
import { BindingState } from "#helpers/scope/binding_state"
import { ExecutionDominance } from "#helpers/flow/execution_dominance"
import { isReassignment, referencesIn } from "#helpers/scope/references"
import { ParsedCode } from "#support"

test("exposes a lexical definition only after initialization and before reassignment", () => {
  const parsed = new ParsedCode(`
    use(value)
    let value = 1
    use(value)
    value = 2
    use(value)
  `)
  const definitions = definitionsIn(parsed)

  assert.equal(definitions[0], null)
  assert.equal(definitions[1].node, parsed.firstNodeOfType("VariableDeclarator"))
  assert.equal(definitions[2], null)
})

function definitionsIn(parsed) {
  const uses = parsed.nodesOfType("CallExpression").map((call) => call.arguments[0])
  const variable = BindingResolver.for(parsed.sourceCode).variableFor(uses[0])
  const state = new BindingState(variable.defs, variable.references.filter(isReassignment), {
    dominance: new ExecutionDominance(parsed.sourceCode.ast), scope: variable.scope
  })
  return uses.map((node) => state.definitionAt(node, referencesIn(parsed.sourceCode.scopeManager).get(node).from))
}
