import rule from "#rules/browser/prefer_attribute_state"
import { dedent, tester } from "#support"

tester.run("browser/prefer-attribute-state", rule, {
  valid: [
    dedent`
      function show(tab, active, namespace) {
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        tab.setAttributeNS(namespace, "aria-expanded", "false")
      }
    `,
    dedent`
      function show(tab, active) {
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        reset(tab, ["mixed"])
      }

      function reset(element, [state]) {
        element.ariaExpanded = state
      }
    `,
    dedent`
      function show(tab, active) {
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        reset(tab, {})
      }

      function reset(element, { [element.ariaExpanded = "mixed"]: _initial, ..._options }) {}
    `,
    dedent`
      function show(tab, active) {
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        ;(() => { tab.classList.remove("open") })()
      }
    `,
    dedent`
      function show(tab, active) {
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        const options = { token: "open" }
        Object.assign(options, { classes: tab.classList })
        reset(options)
      }

      function reset({ classes, token }) {
        classes.remove(token)
      }
    `,
    dedent`
      function show(tab, active) {
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        const options = { token: "open" }
        options.classes = tab.classList
        reset(options)
      }

      function reset({ classes, token }) {
        classes.remove(token)
      }
    `,
    dedent`
      function show(tab, active) {
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        const options = { classes: tab.classList, token: "open" }
        reset(options)
      }

      function reset({ classes, token }) {
        classes.remove(token)
      }
    `,
    dedent`
      function show(tab, active) {
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        reset({ classes: tab.classList, token: "open" })
      }

      function reset({ classes, token }) {
        classes.remove(token)
      }
    `,
    dedent`
      function show(tab, active) {
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        reset({ options: { classes: tab.classList, token: undefined } })
      }

      function reset({ options: { classes, token = "open" } }) {
        classes.remove(token)
      }
    `,
    dedent`
      function show(tab, active) {
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        tab.setAttributeNS(null, "aria-expanded", "false")
      }
    `,
    dedent`
      function show(tab, active) {
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        Reflect.apply(reset, null, [])

        function reset(value = tab.classList.remove("open")) {}
      }
    `,
    dedent`
      function show(tab, active, element) {
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        forward(tab, element)
      }

      function forward(tab, element = tab) {
        reset(tab.classList, element.classList)
      }

      function reset(classes, value = classes.remove("open")) {}
    `,
    dedent`
      function show(tab, active) {
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        reset.call(null, tab.classList)
      }

      function reset(classes) {
        classes.remove("open")
      }
    `,
    dedent`
      function show(tab, active) {
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        reset.apply(null, [tab.classList, , true])
      }

      function reset(classes, result = classes.remove("open"), force) {}
    `,
    dedent`
      function show(tab, active, options) {
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        reset(tab.classList, options.result)
      }

      function reset(classes, result = classes.remove("open")) {}
    `,
    dedent`
      function show(tab, active) {
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        forward(tab.classList, undefined)
      }

      function forward(classes, value) {
        reset(classes, value)
      }

      function reset(classes, result = classes.remove("open")) {}
    `,
    dedent`
      function show(tab, active) {
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        reset(tab.classList)
      }

      function reset(classes) {
        ${aliasDeclarations(6000)}
        value6000.remove("open")
      }
    `,
    dedent`
      function show(tab, active, tokens) {
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        remove(tab.classList, ...tokens)

        function remove(classes, token) {
          classes.remove(token)
        }
      }
    `,
    dedent`
      function show(tab, active) {
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        reset()

        function reset(_ = tab.classList.remove("open")) {}
      }
    `,
    dedent`
      function show(tab, active, register) {
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        register(remove)

        function remove(token) {
          tab.classList.remove(token)
        }
      }
    `,
    dedent`
      function show(tab, active, token) {
        const other = document.createElement("div")
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        resetClasses(other.classList, "busy")
        resetClasses(tab.classList, token)
      }

      function resetClasses(classes, token = "open") {
        const alias = classes
        alias.remove(token)
      }
    `,
    dedent`
      function show(tab, active) {
        const other = document.createElement("div")
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        resetClasses(tab.classList, other.classList, "busy")
      }

      function resetClasses(classes, other, token) {
        classes.remove(token)
        resetClasses(other, classes, "closed")
      }
    `,
    dedent`
      function show(tab, active, token) {
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        remove(tab.classList, token)
      }

      function remove(classes, token) {
        classes.remove(token)
      }
    `,
    dedent`
      function show(tab, active, isBusy) {
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        if (isBusy) reset(tab.classList)
      }

      function reset(classes) {
        classes.remove("open")
      }
    `,
    dedent`
      function show(tab, active) {
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        reset(tab.classList)
      }

      function reset(classes) {
        classes.value = "busy"
      }
    `,
    dedent`
      function show(tab, active, isBusy) {
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        tab.classList[isBusy ? "remove" : "add"]("open")
      }
    `,
    dedent`
      function show(tab, active, isBusy) {
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        if (isBusy) tab.classList.remove("open")
      }
    `,
    dedent`
      function show(tab, active) {
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        reset(tab)
      }

      function reset(element) {
        const classes = element.classList
        classes.replace("open", "busy")
      }
    `,
    dedent`
      function show(tab, active) {
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        tab.className = "busy"
      }
    `,
    dedent`
      function show(tab, active) {
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        tab.setAttribute("class", "busy")
      }
    `,
    dedent`
      function show(tab, active) {
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        tab.classList.value = "busy"
      }
    `,
    dedent`
      function show(tab, active) {
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("open", !active)
      }
    `,
    dedent`
      function show(tab, active, key) {
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        tab[key] = "false"
      }

      show(tab, true, "ariaExpanded")
    `,
    dedent`
      function show(tab, active) {
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        collapse(tab)
      }

      function collapse(tab = document.body) {
        tab.ariaExpanded = "false"
      }
    `,
    dedent`
      function show(tab, active) {
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        collapse(tab, undefined)
      }

      function collapse(element, target = element) {
        target.ariaExpanded = "false"
      }
    `,
    dedent`
      function show(tab, active, collapsed) {
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        if (collapsed) collapse(tab)
      }

      function collapse(button) {
        button.ariaExpanded = "false"
      }
    `,
    dedent`
      class Tabs {
        show(active) {
          const tab = this.tabTarget
          tab.ariaExpanded = active ? "true" : "false"
          tab.classList.toggle("open", active)
          tab.classList.toggle("closed", !active)
          this.#collapse(tab)
        }

        #collapse(button) {
          reset(button)
        }
      }

      function reset(button) {
        const target = button
        target.setAttribute("aria-expanded", "false")
      }
    `,
    dedent`
      function show(tab, status) {
        tab.ariaCurrent = String(status)
        tab.classList.toggle("configured", status)
        tab.classList.toggle("default", !status)
      }

      show(first, false)
      show(second, "false")
    `,
    dedent`
      function show(tab, status, Boolean) {
        const active = Boolean(status)
        tab.ariaCurrent = String(active)
        tab.classList.toggle("configured", active)
        tab.classList.toggle("default", !active)
      }
    `,
    dedent`
      function show(tab, active, synchronizeClasses) {
        tab.ariaExpanded = active ? "true" : "false"
        if (!synchronizeClasses) return
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
      }
    `,
    dedent`
      function show(tab, active, synchronizeClasses) {
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        if (!synchronizeClasses) throw new Error("Cannot synchronize")
        tab.classList.toggle("closed", !active)
      }
    `,
    dedent`
      function show(tab, active, collapsed) {
        const alias = tab
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        if (collapsed) alias.setAttribute("ARIA-EXPANDED", "false")
      }
    `,
    dedent`
      function show(tab, active, attribute) {
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        tab.toggleAttribute(attribute)
      }
    `,
    dedent`
      function show(tab, active) {
        const alias = tab
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        Object.assign(alias, { ariaExpanded: "false" })
      }
    `,
    dedent`
      function show(tab, active, selected) {
        tab.classList.toggle("requested", active)
        active = selected
        tab.classList.toggle("selected", active)
        tab.ariaSelected = active ? "true" : "false"
      }
    `,
    dedent`
      function show(tab, nextTab, active) {
        tab.classList.toggle("selected", active)
        tab = nextTab
        tab.classList.toggle("muted", !active)
        tab.ariaSelected = active ? "true" : "false"
      }
    `,
    dedent`
      function show(tab, active, collapsed) {
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        if (collapsed) tab.ariaExpanded = "false"
      }
    `,
    dedent`
      function show(tab, active, collapsed) {
        if (active) {
          tab.ariaExpanded = active ? "true" : "false"
          tab.classList.toggle("open", active)
          tab.classList.toggle("closed", !active)
        }

        if (collapsed) tab.ariaExpanded = "false"
      }
    `,
    dedent`
      function show(tab, active) {
        const alias = tab
        tab.ariaExpanded = active ? "true" : "false"
        tab.classList.toggle("open", active)
        tab.classList.toggle("closed", !active)
        alias.ariaExpanded = "false"
      }
    `,
    dedent`
      function show(tab, active) {
        const alias = tab
        const button = alias
        button.ariaExpanded = active ? "true" : "false"
        button.classList.toggle("open", active)
        button.classList.toggle("closed", !active)
        tab.ariaExpanded = "false"
      }
    `,
    'function show(tab, active) { tab.classList.toggle("active", active); tab.ariaSelected = String(active) }',
    'function show(tab, active) { tab.classList.toggle("active", active); tab.classList.toggle("muted", !active) }'
  ],
  invalid: [
    {
      code: dedent`
        function* reset(element) {
          element.ariaExpanded = "mixed"
          yield
        }

        function show(tab, active) {
          tab.ariaExpanded = active ? "true" : "false"
          tab.classList.toggle("open", active)
          tab.classList.toggle("closed", !active)
          reset(tab)
        }
      `,
      errors: [ { messageId: "state", line: 8 } ]
    },
    {
      code: dedent`
        function show(tab, active) {
          tab.ariaExpanded = active ? "true" : "false"
          tab.classList.toggle("open", active)
          tab.classList.toggle("closed", !active)
          const options = { classes: tab.classList, token: "open" }
          options.token = "busy"
          reset(options)
        }

        function reset({ classes, token }) {
          classes.remove(token)
        }
      `,
      errors: [ { messageId: "state", line: 3, data: { attribute: "ariaExpanded" } } ]
    },
    {
      code: dedent`
        function show(tab, other, active) {
          tab.ariaExpanded = active ? "true" : "false"
          tab.classList.toggle("open", active)
          tab.classList.toggle("closed", !active)
          reset({ classes: tab.classList, token: "busy" })
          reset({ classes: other.classList, token: "open" })
          tab.setAttributeNS("urn:example", "aria-expanded", "false")
          tab.setAttributeNS(null, "ARIA-EXPANDED", "false")
        }

        function reset({ classes, token = "open" }) {
          classes.remove(token)
        }
      `,
      errors: [ { messageId: "state", line: 3, data: { attribute: "ariaExpanded" } } ]
    },
    {
      code: dedent`
        function show(tab, active) {
          tab.ariaExpanded = active ? "true" : "false"
          tab.classList.toggle("open", active)
          tab.classList.toggle("closed", !active)
          Reflect.apply(reset, null, [true])

          function reset(value = tab.classList.remove("open")) {}
        }
      `,
      errors: [ { messageId: "state", line: 3, data: { attribute: "ariaExpanded" } } ]
    },
    {
      code: dedent`
        function show(tab, active) {
          tab.ariaExpanded = active ? "true" : "false"
          tab.classList.toggle("open", active)
          tab.classList.toggle("closed", !active)
          forward(tab)
        }

        function forward(tab, element = tab) {
          reset(tab.classList, element.classList)
        }

        function reset(classes, value = classes.remove("open")) {}
      `,
      errors: [ { messageId: "state", line: 3, data: { attribute: "ariaExpanded" } } ]
    },
    {
      code: dedent`
        function show(tab, active) {
          tab.ariaExpanded = active ? "true" : "false"
          tab.classList.toggle("open", active)
          tab.classList.toggle("closed", !active)
          reset(tab.classList, true)
        }

        function reset(classes, result = classes.remove("open")) {}
      `,
      errors: [ { messageId: "state", line: 3, data: { attribute: "ariaExpanded" } } ]
    },
    {
      code: dedent`
        function show(tab, active) {
          tab.ariaExpanded = active ? "true" : "false"
          tab.classList.toggle("open", active)
          tab.classList.toggle("closed", !active)
          reset.call(null, true)

          function reset(result = tab.classList.remove("open")) {}
        }
      `,
      errors: [ { messageId: "state", line: 3, data: { attribute: "ariaExpanded" } } ]
    },
    {
      code: dedent`
        function show(tab, active) {
          tab.ariaExpanded = active ? "true" : "false"
          tab.classList.toggle("open", active)
          tab.classList.toggle("closed", !active)
          reset.call(null, tab.classList)
        }

        function reset(classes) {
          classes.remove("open")
        }

        reset.call = () => {}
      `,
      errors: [ { messageId: "state", line: 3, data: { attribute: "ariaExpanded" } } ]
    },
    {
      code: dedent`
        function show(tab, active) {
          tab.ariaExpanded = active ? "true" : "false"
          tab.classList.toggle("open", active)
          tab.classList.toggle("closed", !active)
          remove("busy")

          function remove(token) {
            tab.classList.remove(token)
          }
        }
      `,
      errors: [ { messageId: "state", line: 3, data: { attribute: "ariaExpanded" } } ]
    },
    {
      code: dedent`
        function show(tab, active) {
          const other = document.createElement("div")
          tab.ariaExpanded = active ? "true" : "false"
          tab.classList.toggle("open", active)
          tab.classList.toggle("closed", !active)
          remove(tab.classList, "busy")
          remove(other.classList, "open")
        }

        function remove(classes, token) {
          classes.remove(token)
        }
      `,
      errors: [ { messageId: "state", line: 4, data: { attribute: "ariaExpanded" } } ]
    },
    {
      code: dedent`
        function show(tab, active) {
          const other = document.createElement("div")
          tab.ariaExpanded = active ? "true" : "false"
          tab.classList.toggle("open", active)
          tab.classList.toggle("closed", !active)
          resetClasses(tab, "busy")
          resetClasses(other)
        }

        function resetClasses(element, token = "open") {
          function reset(classes) {
            classes.remove(token)
          }

          reset(element.classList)
        }
      `,
      errors: [ { messageId: "state", line: 4, data: { attribute: "ariaExpanded" } } ]
    },
    {
      code: dedent`
        function show(tab, active) {
          tab.ariaExpanded = active ? "true" : "false"
          tab.classList.toggle("open", active)
          tab.classList.toggle("closed", !active)
          resetClasses(tab.classList, "busy")
        }

        function resetClasses(classes, token) {
          classes.remove(token)
          resetClasses(classes, token)
        }
      `,
      errors: [ { messageId: "state", line: 3, data: { attribute: "ariaExpanded" } } ]
    },
    {
      code: dedent`
        function show(tab, active) {
          tab.ariaExpanded = active ? "true" : "false"
          tab.classList.toggle("open", active)
          tab.classList.toggle("closed", !active)
          remove(tab.classList, "busy")
        }

        function remove(classes, token) {
          classes.remove(token)
        }
      `,
      errors: [ { messageId: "state", data: { attribute: "ariaExpanded" } } ]
    },
    {
      code: dedent`
        function show(tab, active) {
          tab.ariaExpanded = active ? "true" : "false"
          tab.classList.toggle("open", active)
          tab.classList.toggle("closed", !active)
          markBusy(tab.classList)
        }

        function markBusy(classes) {
          classes.add("busy")
        }
      `,
      errors: [ { messageId: "state", data: { attribute: "ariaExpanded" } } ]
    },
    {
      code: dedent`
        function show(tab, active, isBusy) {
          const method = "contains"
          tab.ariaExpanded = active ? "true" : "false"
          tab.classList.toggle("open", active)
          tab.classList.toggle("closed", !active)
          tab.classList[method]("open")
          tab.classList[isBusy ? "remove" : "add"]("busy")
        }
      `,
      errors: [ { messageId: "state", data: { attribute: "ariaExpanded" } } ]
    },
    {
      code: dedent`
        function show(tab, active, isBusy) {
          tab.ariaExpanded = active ? "true" : "false"
          tab.classList.toggle("open", active)
          tab.classList.toggle("closed", !active)
          tab.classList.add("busy", "loading")
          tab.classList.toggle("busy", isBusy)
        }
      `,
      errors: [ { messageId: "state", data: { attribute: "ariaExpanded" } } ]
    },
    {
      code: dedent`
        function show(tab, active) {
          const key = "title"
          tab.ariaExpanded = active ? "true" : "false"
          tab.classList.toggle("open", active)
          tab.classList.toggle("closed", !active)
          tab[key] = "Current tab"
        }
      `,
      errors: [ { messageId: "state", data: { attribute: "ariaExpanded" } } ]
    },
    {
      code: dedent`
        function show(tab, active) {
          tab.ariaExpanded = active ? "true" : "false"
          tab.classList.toggle("open", active)
          tab.classList.toggle("closed", !active)
          collapse(tab)
        }

        function collapse(tab = document.body) {
          var tab = anotherTab
          tab.ariaExpanded = "false"
        }
      `,
      errors: [ { messageId: "state", data: { attribute: "ariaExpanded" } } ]
    },
    {
      code: dedent`
        function show(tab, anotherTab, active) {
          tab.ariaExpanded = active ? "true" : "false"
          tab.classList.toggle("open", active)
          tab.classList.toggle("closed", !active)
          collapse(anotherTab)
        }

        function collapse(button) {
          button.ariaExpanded = "false"
        }
      `,
      errors: [ { messageId: "state", data: { attribute: "ariaExpanded" } } ]
    },
    {
      code: dedent`
        function show(tab, status) {
          const active = Boolean(status)
          tab.ariaSelected = String(active)
          tab.classList.toggle("active", active)
          tab.classList.toggle("muted", !active)
        }
      `,
      errors: [ { messageId: "state", data: { attribute: "ariaSelected" } } ]
    },
    {
      code: dedent`
        function show(tab, active) {
          tab.ariaExpanded = active ? "true" : "false"
          if (false) return
          tab.classList.toggle("open", active)
          tab.classList.toggle("closed", !active)
        }
      `,
      errors: [ { messageId: "state", data: { attribute: "ariaExpanded" } } ]
    },
    {
      code: dedent`
        function show(tab, otherTab, active) {
          tab.classList.toggle("active", active)
          tab.classList.toggle("muted", !active)
          tab.ariaSelected = active ? "true" : "false"
          otherTab.ariaSelected = "false"
          Object.assign(tab, { ariaPressed: "false" })
          Object.assign(otherTab, { ariaSelected: "false" })
          tab.setAttribute("aria-expanded", "false")
        }
      `,
      errors: [ { messageId: "state", data: { attribute: "ariaSelected" } } ]
    }
  ]
})

function aliasDeclarations(length) {
  return Array.from({ length }, (_, index) => {
    const initializer = index === 0 ? "classes" : `value${index}`
    return `const value${index + 1} = ${initializer}`
  }).join("\n")
}
