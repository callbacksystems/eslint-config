import assert from "node:assert/strict"
import { test } from "node:test"
import { ClassMemberHierarchy } from "#helpers/classes/class_member_hierarchy"
import { ParsedCode } from "#support"

const ABSENT = { functionNode: null, isAbsent: true, isUnknown: false }

test("resolves inherited public members while keeping private lookup on the declaring class", () => {
  const fixture = new HierarchyFixture("class Base { render() {} } class Child extends Base {} use(Child)")

  assert.equal(fixture.resolutionOf({ isPrivate: false }), fixture.inherited)
  assert.equal(fixture.resolutionOf({ isPrivate: true }), ABSENT)
})

class HierarchyFixture {
  #access
  #base
  #child
  #hierarchy

  constructor(code) {
    const parsed = new ParsedCode(code)
    const [ base, child ] = parsed.nodesOfType("ClassDeclaration")
    this.#base = base
    this.#child = child
    this.#access = parsed.firstNodeOfType("CallExpression").arguments[0]
    this.inherited = { functionNode: base.body.body[0].value, isAbsent: false, isUnknown: false }
    this.#hierarchy = new ClassMemberHierarchy((owner) => ({
      resolutionFor: () => owner === this.#base ? this.inherited : ABSENT
    }))
  }

  resolutionOf({ isPrivate }) {
    return this.#hierarchy.resolutionFor(this.#child, {
      access: this.#access, kind: "function", superclassOf: (owner) => owner === this.#child ? this.#base : null,
      key: { isPrivate, isStatic: false, value: "render" }
    })
  }
}
