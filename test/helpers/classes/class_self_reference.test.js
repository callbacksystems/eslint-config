import assert from "node:assert/strict"
import { test } from "node:test"
import { ClassSelfReference } from "#helpers/classes/class_self_reference"
import { ParsedCode } from "#support"

test("distinguishes computed keys from field initializers, static blocks, and method bodies", () => {
  const parsed = new ParsedCode(`
    class Item {
      [key(Item)] = store(Item)
      static { register(Item) }
      read() { return view(Item) }
    }
  `)
  const classNode = parsed.firstNodeOfType("ClassDeclaration")

  assert.deepEqual(parsed.nodesOfType("CallExpression")
    .map((call) => new ClassSelfReference(call.arguments[0], classNode).isAfterInitialization),
  [ false, true, true, true ])
})
