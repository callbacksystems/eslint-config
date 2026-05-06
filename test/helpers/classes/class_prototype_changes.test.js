import assert from "node:assert/strict"
import { test } from "node:test"
import { BindingResolver } from "#helpers/scope/binding_resolver"
import { ClassPrototypeChanges } from "#helpers/classes/class_prototype_changes"
import { FunctionActivity } from "#helpers/flow/function_activity"
import { ParsedCode } from "#support"

test("a write to a dynamic prototype can affect a later static lookup", () => {
  const { sourceCode } = new ParsedCode(`
    class Base {}
    class Child extends Base {}
    Object.setPrototypeOf(Object.getPrototypeOf(Child), replacement)
    Child.submit()
  `)
  const bindings = BindingResolver.for(sourceCode)
  const changes = new ClassPrototypeChanges(bindings, new FunctionActivity(sourceCode, bindings))

  assert.ok(changes.hasBefore({ classNode: sourceCode.ast.body[1], isStatic: true },
    sourceCode.ast.body.at(-1).expression))
})
