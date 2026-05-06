import assert from "node:assert/strict"
import { test } from "node:test"
import { ActionArgumentMembers } from "#helpers/classes/action_argument_members"
import { BindingResolver } from "#helpers/scope/binding_resolver"
import { ParsedCode } from "#support"

test("follows a wrapped argument through a local parameter without widening unrelated members", () => {
  const fixture = new ArgumentFixture(`
    function setup(options) { refresh({ control: options.group }) }
    function refresh(config) { use(config.control.button, config.other.button) }
    setup({ group: { button } })
  `)
  const members = fixture.membersFor({ name: "refresh", callIndex: 0 }, {
    source: fixture.membersFor({ name: "setup", callIndex: 2 })
  })
  const [ target, other ] = fixture.argumentsAt(1)

  assert.deepEqual(members.kindsAt(target), [ "target" ])
  assert.deepEqual(members.kindsAt(other), [])
  assert.equal(members.hasMembersAt(target.object), true)
})

test("preserves possible targets and reaches the same state when a recursive call wraps them again", () => {
  const fixture = new ArgumentFixture(`
    function wrap(options) { wrap({ nested: options }); use(options.nested.nested.button) }
    wrap({ button })
  `)
  const first = fixture.membersFor({ name: "wrap", callIndex: 0 }, {
    isRecursive: true, source: fixture.membersFor({ name: "wrap", callIndex: 2 })
  })
  const second = fixture.membersFor({ name: "wrap", callIndex: 0 }, { isRecursive: true, source: first })

  assert.deepEqual(second.kindsAt(fixture.argumentsAt(1)[0]), [ "target" ])
  assert.equal(second.signature, first.signature)
})

class ArgumentFixture {
  #initial
  #parsed

  constructor(code) {
    this.#parsed = new ParsedCode(code)
    this.#initial = new ActionArgumentMembers(BindingResolver.for(this.#parsed.sourceCode))
  }

  membersFor({ name, callIndex }, { source = this.#initial, isRecursive = false } = {}) {
    return new BoundMembers(source, {
      isRecursive, parameter: this.#parameterOf(name), value: this.argumentsAt(callIndex)[0]
    }).values
  }

  argumentsAt(index) {
    return this.#parsed.nodesOfType("CallExpression")[index].arguments
  }

  #parameterOf(name) {
    return this.#parsed.nodesOfType("FunctionDeclaration").find((node) => node.id.name === name).params[0]
  }
}

class BoundMembers {
  constructor(source, { parameter, value, isRecursive }) {
    this.values = source.capturedWhere(() => false, { isRecursive })
    this.values.bind(parameter, { value, source, kindsOf: kindsOfButton })
  }
}

function kindsOfButton(node) {
  return node.type === "Identifier" && node.name === "button" ? [ "target" ] : []
}
