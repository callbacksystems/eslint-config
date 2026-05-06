import assert from "node:assert/strict"
import { test } from "node:test"
import { actionMemberAround, isCalledOutsideStimulus, isPublicAction } from "#helpers/classes/stimulus_action"
import { BindingResolver } from "#helpers/scope/binding_resolver"
import { ParsedCode } from "#support"

test("finds public actions and excludes lifecycle callbacks and static methods from action lookup", () => {
  const parsed = new ParsedCode(`
    import { Controller } from "@hotwired/stimulus"
    class Item extends Controller {
      open(event) { consume(event) }
      connect() { attach() }
      static describe() { display() }
    }
  `)
  const bindings = BindingResolver.for(parsed.sourceCode)
  const [ action, lifecycle, staticMethod ] = parsed.nodesOfType("MethodDefinition")

  assert.deepEqual(parsed.nodesOfType("CallExpression").map((node) => actionMemberAround(node, bindings)),
    [ action, null, null ])
  assert.equal(isPublicAction(lifecycle), true)
  assert.equal(isPublicAction(staticMethod), false)
})

test("separates actions registered as DOM listeners from actions only invoked by Stimulus", () => {
  const parsed = new ParsedCode(`
    import { Controller } from "@hotwired/stimulus"
    class Item extends Controller {
      connect() { this.element.addEventListener("click", this.open.bind(this)) }
      open(event) {}
      close(event) {}
    }
  `)
  const bindings = BindingResolver.for(parsed.sourceCode)
  const [ , open, close ] = parsed.nodesOfType("MethodDefinition")

  assert.equal(isCalledOutsideStimulus(open.value, bindings), true)
  assert.equal(isCalledOutsideStimulus(close.value, bindings), false)
})
