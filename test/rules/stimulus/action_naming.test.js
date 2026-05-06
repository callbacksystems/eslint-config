import rule from "#rules/stimulus/action_naming"
import { dedent, tester } from "#support"

tester.run("stimulus/action-naming", rule, {
  valid: [
    "class C extends Controller { change(event) {} }",
    // `handle` is caught globally by no-handler-prefix, not here.
    "class C extends Controller { handleChange(event) {} }",
    "class C { onChange(event) {} }",
    "class Controller {}\nclass View extends Controller { onChange() {} }",
    "class C extends Controller { #onTick() {} }",
    "class C extends Controller { static onChange(event) {} }",
    "class C extends Controller { static onSubmit = (event) => {} }",
    "class C extends Controller { [actionName](event) {} }"
  ],
  invalid: [
    {
      code: dedent`
        import { Controller } from "@hotwired/stimulus"

        class Base extends Controller {}

        export default class extends Base {
          onChange() {}
        }
      `,
      errors: [ { messageId: "onPrefix", data: { name: "onChange" } } ]
    },
    {
      code: dedent`
        class C extends Controller {
          onChange(event) {}
          onSubmit = (event) => {}
          get onLabel() { return "label" }
        }
      `,
      errors: [
        { messageId: "onPrefix", data: { name: "onChange" } },
        { messageId: "onPrefix", data: { name: "onSubmit" } }
      ]
    },
    {
      code: "class C extends Controller { onChange(event) {} }",
      errors: [ { messageId: "onPrefix", data: { name: "onChange" } } ]
    },
    {
      code: "class C extends Controller { onSubmit = (event) => {} }",
      errors: [ { messageId: "onPrefix", data: { name: "onSubmit" } } ]
    },
    {
      code: "class C extends Controller { ['onChange'](event) {} }",
      errors: [ { messageId: "onPrefix", data: { name: "onChange" } } ]
    },
    {
      code: "class C extends Controller { [`onSubmit`] = (event) => {} }",
      errors: [ { messageId: "onPrefix", data: { name: "onSubmit" } } ]
    },
    {
      code: "const actionName = 'onChange'; class C extends Controller { [actionName](event) {} }",
      errors: [ { messageId: "onPrefix", data: { name: "onChange" } } ]
    },
    {
      code: "let actionName = 'onChange'; class C extends Controller { [actionName](event) {} }",
      errors: [ { messageId: "onPrefix", data: { name: "onChange" } } ]
    }
  ]
})
