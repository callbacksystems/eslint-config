import assert from "node:assert/strict"
import { test } from "node:test"
import { BindingResolver } from "#helpers/scope/binding_resolver"
import { ClassMemberTarget } from "#helpers/classes/class_member_target"
import { ParsedCode } from "#support"

const DEPTH = 16

test("prototype lookup evaluates each shared branch once and returns each target once", () => {
  const { sourceCode } = new ParsedCode(sharedPrototypeLookups())
  let lookups = 0
  const { values } = new ClassMemberTarget(lastCallArgumentOf(sourceCode), BindingResolver.for(sourceCode), {
    hasChangedPrototype() {
      lookups += 1
      assert.ok(lookups <= DEPTH * 2)
      return false
    }
  })

  assert.equal(lookups, DEPTH * 2)
  assert.equal(values.length, 1)
  assert.equal(values[0].classNode.id.name, "Base0")
  assert.equal(values[0].isStatic, false)
})

test("prototype lookup does not assume the class's parent when prototype changes are unknown", () => {
  const code = "class Base {}; class Child extends Base {}; consume(Object.getPrototypeOf(Child))"
  assert.deepEqual(targetValuesOf(code), [ { classNode: null, isStatic: null } ])
})

test("prototype lookup ignores a spread receiver", () => {
  assert.deepEqual(targetValuesOf("class Child {}; consume(Object.getPrototypeOf(...[Child]))"), [])
})

test("prototype lookup does not attribute Function.prototype to a base class", () => {
  const { sourceCode } = new ParsedCode("class Base {}; consume(Reflect.getPrototypeOf(Base))")
  const target = new ClassMemberTarget(lastCallArgumentOf(sourceCode), BindingResolver.for(sourceCode), {
    hasChangedPrototype: () => false
  })

  assert.deepEqual(target.values, [])
})

function sharedPrototypeLookups() {
  return [ "class Base0 {}", ...derivedClasses(), `const parent0 = Base${DEPTH}.prototype`, ...prototypeLookups(),
    `consume(parent${DEPTH})` ].join("\n")
}

function derivedClasses() {
  return Array.from({ length: DEPTH }, (_unused, index) =>
    `class Base${index + 1} extends Base${index} {}`)
}

function prototypeLookups() {
  return Array.from({ length: DEPTH }, (_unused, index) =>
    `const parent${index + 1} = flag ? Object.getPrototypeOf(parent${index}) : Reflect.getPrototypeOf(parent${index})`)
}

function lastCallArgumentOf(sourceCode) {
  return sourceCode.ast.body.at(-1).expression.arguments[0]
}

function targetValuesOf(code) {
  const { sourceCode } = new ParsedCode(code)
  return new ClassMemberTarget(lastCallArgumentOf(sourceCode), BindingResolver.for(sourceCode)).values
}
