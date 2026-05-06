import rule from "#rules/stimulus/prefer_action_options"
import { dedent, tester } from "#support"

tester.run("stimulus/prefer-action-options", rule, {
  valid: [
    "class Item extends Controller { open(event) { event.stopImmediatePropagation() } }",
    "class Item extends Controller { open(event, { value } = defaults) { event.preventDefault() } }",
    dedent`
      class Item extends Controller {
        open(event, shouldProceed = !event.defaultPrevented) {
          event.preventDefault()
          record(shouldProceed)
        }
      }
    `,
    dedent`
      class Item extends Controller {
        open(event, unused = void record(event.defaultPrevented)) {
          event.preventDefault()
        }
      }
    `,
    dedent`
      class Item extends Controller {
        open(event, wasPrevented = event.defaultPrevented) {
          event.preventDefault()
          record(wasPrevented)
        }
      }
    `,
    dedent`
      class Item extends Controller {
        *open(event) {
          event.preventDefault()
          yield this.element
        }
      }
    `,
    dedent`
      class Item extends Controller {
        forward(...args) {
          this.open.apply(this, args)
        }

        open(event) {
          event.preventDefault()
        }
      }
    `,
    dedent`
      class Item extends Controller {
        forward(...args) {
          Reflect.apply(this.open, this, args)
        }

        open(event) {
          event.preventDefault()
        }
      }
    `,
    dedent`
      class Item extends Controller {
        forward(event) {
          this.open.call(this, event)
        }

        open(event) {
          event.preventDefault()
        }
      }
    `,
    dedent`
      class Item extends Controller {
        forward(event) {
          const open = this.open.bind(this)
          open(event)
        }

        open(event) {
          event.stopPropagation()
        }
      }
    `,
    dedent`
      class Base extends Controller {
        cancel(event) {
          event.preventDefault()
        }
      }

      class Item extends Base {
        submit(event) {
          if (this.busy) super.cancel(event)
        }
      }
    `,
    dedent`
      class Item extends Controller {
        cancel(event) {
          event.preventDefault()
          this.reset()
        }

        guard(event) {
          if (this.busy) this.cancel(event)
        }
      }
    `,
    dedent`
      class Item extends Controller {
        watch() {
          window.addEventListener("click", this.open.bind(this), { once: true })
        }

        open(event) {
          event.preventDefault()
        }
      }
    `,
    dedent`
      class Item extends Controller {
        watch() {
          const listener = this.open
          window.addEventListener("click", listener, { once: true })
        }

        open(event) {
          event.preventDefault()
        }
      }
    `,
    dedent`
      class Item extends Controller {
        watch() {
          this.element.onclick = this.open.bind(this)
        }

        open(event) {
          event.preventDefault()
        }
      }
    `,
    "class Item extends Controller { drop(event) { if (event.cancelable) event.preventDefault() } }",
    "class Item extends Controller { drop(event) { save(); event.preventDefault() } }",
    "class Item extends Component { drop(event) { event.preventDefault() } }",
    "class Item extends Controller { static drop = (event) => event.preventDefault() }",
    "class Item extends Controller { #drop(event) { event.preventDefault() } }"
  ],
  invalid: [
    {
      code: "class Item extends Controller { open(event, enabled = !false) { event.preventDefault() } }",
      errors: [ { messageId: "option", data: { option: ":prevent" } } ]
    },
    {
      code: 'class Item extends Controller { open(event, label = "item") { event.preventDefault(); record(label) } }',
      errors: [ { messageId: "option", data: { option: ":prevent" } } ]
    },
    {
      code: dedent`
        class Item extends Controller {
          forward(Reflect, args) {
            Reflect.apply(this.open, this, args)
          }

          open(event) {
            event.preventDefault()
          }
        }
      `,
      errors: [ { messageId: "option", data: { option: ":prevent" } } ]
    },
    {
      code: dedent`
        class Item extends Controller {
          drop = (event) => {
            event.preventDefault()
            save()
          }
        }
      `,
      errors: [ { messageId: "option", data: { option: ":prevent" } } ]
    },
    {
      code: "class Item extends Controller { drop = (event) => event.stopPropagation() }",
      errors: [ { messageId: "option", data: { option: ":stop" } } ]
    },
    {
      code: dedent`
        import { Controller as Base } from "@hotwired/stimulus"

        export default class extends Base {
          drop(event) {
            event.preventDefault()
            save()
          }
        }
      `,
      errors: [ { messageId: "option", data: { option: ":prevent" } } ]
    },
    {
      code: "class Item extends Controller { drop(event) { event.preventDefault(); event.stopPropagation(); save() } }",
      errors: [
        { messageId: "option", data: { option: ":prevent" } },
        { messageId: "option", data: { option: ":stop" } }
      ]
    }
  ]
})
