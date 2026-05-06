import assert from "node:assert/strict"
import { test } from "node:test"
import { BindingResolver } from "#helpers/scope/binding_resolver"
import { classListElementOf, possibleClassListWriteOf } from "#helpers/objects/dom_class_list"
import { ParsedCode } from "#support"

test("tracks a class-list alias and extracts only the token argument of toggle", () => {
  const parsed = new ParsedCode('const classes = button.classList; classes.toggle("open", expanded)')
  const bindings = BindingResolver.for(parsed.sourceCode)
  const write = possibleClassListWriteOf(parsed.firstNodeOfType("CallExpression"), bindings)

  assert.deepEqual(write.tokens.map((token) => token.value), [ "open" ])
  assert.equal(classListElementOf(write.receiver, bindings), parsed.firstNodeOfType("MemberExpression").object)
})

test("includes both replacement tokens while treating contains as a read", () => {
  const parsed = new ParsedCode('button.classList.replace("closed", "open"); button.classList.contains("open")')
  const bindings = BindingResolver.for(parsed.sourceCode)
  const [ replace, contains ] = parsed.nodesOfType("CallExpression")

  assert.deepEqual(possibleClassListWriteOf(replace, bindings).tokens, replace.arguments)
  assert.equal(possibleClassListWriteOf(contains, bindings), null)
})
