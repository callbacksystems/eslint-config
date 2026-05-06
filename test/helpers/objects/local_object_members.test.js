import assert from "node:assert/strict"
import { test } from "node:test"
import { BindingResolver } from "#helpers/scope/binding_resolver"
import { LocalObjectMembers } from "#helpers/objects/local_object_members"
import { dedent, ParsedCode } from "#support"

test("cannot project a member when the argument is missing", () => {
  assert.equal(memberValueIn("inspect()"), null)
})

test("an unresolved property name can change the member", () => {
  assert.equal(memberValueIn(dedent`
    const options = { value: "before" }
    options[key] = "after"
    inspect(options)
  `), null)
})

test("an assignment can invoke a setter on the options object", () => {
  assert.equal(memberValueIn(dedent`
    const options = { set value(value) { record(value) } }
    options.value = "after"
    inspect(options)
  `), null)
})

test("an assignment can invoke a setter inherited from the ordinary object prototype", () => {
  assert.equal(memberValueIn(dedent`
    Object.defineProperty(Object.prototype, "value", { set(value) { record(value) } })
    const options = {}
    options.value = "after"
    inspect(options)
  `), null)
})

test("an outer write may precede a read in a deferred function", () => {
  assert.equal(memberValueIn(dedent`
    const options = { value: "before" }
    options.value = "after"
    function later() { inspect(options) }
  `), null)
})

test("the last assignment source determines the property value", () => {
  assert.equal(memberValueIn(dedent`
    const options = { value: "before" }
    Object.assign(options, { value: "first" }, { value: "last" })
    inspect(options)
  `)?.value, "last")
})

test("an assignment can read a getter on its source", () => {
  assert.equal(memberValueIn(dedent`
    const options = { value: "before" }
    Object.assign(options, { get value() { return "after" } })
    inspect(options)
  `), null)
})

test("a previous destructuring can expose the nested member being read", () => {
  assert.equal(memberValueIn(dedent`
    const options = { value: { enabled: true } }
    const { value } = options
    value.enabled = false
    inspect(options)
  `), null)
})

test("a destructuring initializer may let the container escape", () => {
  assert.equal(memberValueIn(dedent`
    const options = { value: "before" }
    const { enabled = change(options) } = options
    inspect(options)
  `), null)
})

test("Object.assign copies data properties without copying the source prototype", () => {
  assert.equal(memberValueIn(dedent`
    const options = { value: "before" }
    Object.assign(options, { __proto__: null, value: "after" })
    inspect(options)
  `)?.value, "after")
})

test("tracks native Object.assign when the arguments are forwarded by apply", () => {
  assert.equal(memberValueIn(dedent`
    const options = { value: "before" }
    Object.assign.apply(null, [options, { value: "after" }])
    inspect(options)
  `)?.value, "after")
})

test("an update expression does not supply a known new property value", () => {
  assert.equal(memberValueIn(dedent`
    const options = { value: 1 }
    options.value++
    inspect(options)
  `), null)
})

test("changing the object prototype does not have known own data writes", () => {
  assert.equal(memberValueIn(dedent`
    const options = { value: "before" }
    Object.setPrototypeOf(options, inherited)
    inspect(options)
  `), null)
})

function memberValueIn(code) {
  const parsed = new ParsedCode(code)
  const { sourceCode } = parsed
  const { arguments: args } = parsed.nodesOfType("CallExpression").at(-1)
  return LocalObjectMembers.for(BindingResolver.for(sourceCode)).valueAt(args[0], { access: { name: "value" } })
}
