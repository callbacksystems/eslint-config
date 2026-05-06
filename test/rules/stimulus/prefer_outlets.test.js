import rule from "#rules/stimulus/prefer_outlets"
import { dedent, tester } from "#support"

tester.run("stimulus/prefer-outlets", rule, {
  valid: [
    dedent`
      class List extends Controller {
        select() {
          const element = lookup("row")
          return this.application.getControllerForElementAndIdentifier(element, "row")
        }
      }
    `,
    dedent`
      class Item extends Controller {
        open() {
          const row = document.querySelector(":scope > [data-controller~=row]")
          return this.application.getControllerForElementAndIdentifier(row, "row")
        }
      }
    `,
    dedent`
      class Item extends Controller {
        open() {
          const row = this.element.querySelector(":is(:SCOPE > [data-controller~=row], #secondary)")
          return this.application.getControllerForElementAndIdentifier(row, "row")
        }
      }
    `,
    dedent`
      class Item extends Controller {
        open() {
          const row = this.element.closest("[data-controller~=row]")
          return this.application.getControllerForElementAndIdentifier(row, "row")
        }
      }
    `,
    "class Item extends Controller { update() { return this.hasChatOutlet ? this.chatOutlet : null } }",
    dedent`
      class List extends Controller {
        select(event) {
          const row = event.target.closest("[data-controller~=row]")
          this.application.getControllerForElementAndIdentifier(row, "row")?.select()
        }
      }
    `,
    dedent`
      class List extends Controller {
        select(event) {
          const row = this.element.querySelector(event.params.selector)
          return this.application.getControllerForElementAndIdentifier(row, "row")
        }
      }
    `,
    dedent`
      class List extends Controller {
        select(row) {
          return this.application.getControllerForElementAndIdentifier(row, "row")
        }
      }
    `,
    dedent`
      class List extends Controller {
        select(document) {
          const row = document.getElementById("selected-row")
          return this.application.getControllerForElementAndIdentifier(row, "row")
        }
      }
    `,
    dedent`
      class Item extends Controller {
        update(name) {
          return this.application.getControllerForElementAndIdentifier(node, name)
        }
      }
    `,
    'app.getControllerForElementAndIdentifier(node, "chat")'
  ],
  invalid: [
    {
      code: dedent`
        class Item extends Controller {
          open() {
            const row = document.querySelector("#row")
            return this.application.getControllerForElementAndIdentifier(row, "row")
          }
        }
      `,
      errors: [ { messageId: "outlet", data: { name: "row" } } ]
    },
    {
      code: dedent`
        class Item extends Controller {
          open() {
            const row = this.element.querySelector('[data-name=":scope"]')
            return this.application.getControllerForElementAndIdentifier(row, "row")
          }
        }
      `,
      errors: [ { messageId: "outlet", data: { name: "row" } } ]
    },
    {
      code: dedent`
        import { Controller as Base } from "@hotwired/stimulus"

        export default class extends Base {
          update() {
            return this.application.getControllerForElementAndIdentifier(this.element, "chat")
          }
        }
      `,
      errors: [ { messageId: "outlet", data: { name: "chat" } } ]
    },
    {
      code: dedent`
        class Item extends Controller {
          static targets = ["container"]

          update() {
            const element = this.containerTarget
            return this.application.getControllerForElementAndIdentifier(element, "chat")
          }
        }
      `,
      errors: [ { messageId: "outlet", data: { name: "chat" } } ]
    },
    {
      code: dedent`
        class Item extends Controller {
          update() {
            const selector = "#chat"
            const element = this.element.querySelector(selector)
            return this.application.getControllerForElementAndIdentifier(element, "chat")
          }
        }
      `,
      errors: [ { messageId: "outlet", data: { name: "chat" } } ]
    },
    {
      code: dedent`
        class Item extends Controller {
          update() {
            const element = document.getElementById("chat")
            return this.application.getControllerForElementAndIdentifier(element, "chat")
          }
        }
      `,
      errors: [ { messageId: "outlet", data: { name: "chat" } } ]
    }
  ]
})
