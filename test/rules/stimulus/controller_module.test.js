import rule from "#rules/stimulus/controller_module"
import { dedent, tester } from "#support"

const FILENAME = "src/controllers/admin/item_controller.js"
const CONTROLLER = 'import { Controller } from "@hotwired/stimulus"\nexport default class extends Controller {}'

tester.run("stimulus/controller-module", rule, {
  valid: [
    {
      filename: "src/controllers/index.js",
      code: dedent`
        import { Application } from "@hotwired/stimulus"

        window.Stimulus = Application.start()
        window.Stimulus.load(definitions)
      `
    },
    {
      filename: "src/controllers/index.js",
      code: dedent`
        import { Application } from "@hotwired/stimulus"
        import { definitionsFromContext } from "@hotwired/stimulus-webpack-helpers"

        window.Stimulus = Application.start()
        const context = require.context(".", true, /controller$/)
        Stimulus.load(definitionsFromContext(context))
      `
    },
    {
      filename: "src/controllers/index.js",
      code: dedent`
        import { Application } from "@hotwired/stimulus"
        import { definitionsFromContext } from "@hotwired/stimulus-webpack-helpers"

        const application = Application.start()
        const context = require.context(".", true, /controller$/)
        application.load(definitionsFromContext(context))
      `
    },
    {
      filename: "src/controllers/application.js",
      code: dedent`
        import { Application } from "@hotwired/stimulus"

        const application = new Application()
        application.registerActionOption("idle", ({ controller }) => !controller.busy)
        application.start()
        export { application }
      `
    },
    {
      filename: "src/controllers/index.js",
      code: dedent`
        import * as Stimulus from "@hotwired/stimulus"
        import ItemController from "./item_controller.js"

        const application = new Stimulus.Application(document.body)
        application.register("item", ItemController)
        await application.start()
        export default application
      `
    },
    { filename: FILENAME, code: CONTROLLER },
    {
      filename: FILENAME,
      code: dedent`
        import { Controller } from "@hotwired/stimulus"

        export default class extends Controller {
          connect() {
            this.element.textContent = cleanLabel(this.element.textContent)
          }
        }

        function cleanLabel(text) {
          return text.trim()
        }
      `
    },
    { filename: "app/javascript/controllers/item_controller.js", code: CONTROLLER },
    { filename: "controllers/item_controller.js", code: CONTROLLER },
    {
      filename: FILENAME,
      code: 'import * as Stimulus from "@hotwired/stimulus"\nexport default class Item extends Stimulus.Controller {}'
    },
    {
      filename: FILENAME,
      code: 'import FormController from "../../lib/form_controller.js"\nexport default class extends FormController {}'
    },
    {
      filename: "app/javascript/controllers/index.js",
      code: dedent`
        import { eagerLoadControllersFrom as load } from "@hotwired/stimulus-loading"
        import { application } from "initializers/stimulus"
        load("controllers", application)
      `
    },
    {
      filename: "app/javascript/controllers/index.js",
      code: dedent`
        import { application as app } from "initializers/stimulus"
        import ItemController from "controllers/item_controller"
        app.register("item", ItemController)
      `
    },
    { filename: "app/javascript/controllers/application.js", code: 'import "initializers/stimulus"' },
    {
      filename: "src/controllers/application.js",
      code: dedent`
        import * as Stimulus from "@hotwired/stimulus"

        const application = Stimulus.Application.start()
        application.debug = false
        window.Stimulus = application

        export { application }
      `
    },
    {
      filename: "src/controllers/index.js",
      code: dedent`
        import { Application as StimulusApplication } from "@hotwired/stimulus"
        import ItemController from "controllers/item_controller"

        const app = StimulusApplication.start()
        app.register("item", ItemController)
        export default app
      `
    },
    {
      filename: "src/controllers/application.js",
      code: 'import { Application } from "@hotwired/stimulus"\nexport const app = Application.start()'
    },
    {
      filename: "src/controllers/application.js",
      code: 'import { Application } from "@hotwired/stimulus"\nexport default Application.start()'
    },
    {
      filename: "src/controllers/index.js",
      code: dedent`
        import app from "./application.js"
        import ItemController from "./item_controller.js"

        app.register("item", ItemController)
      `
    },
    {
      filename: "src/controllers/index.js",
      code: dedent`
        import { default as app } from "./application.js"
        import ItemController from "./item_controller.js"

        app.register("item", ItemController)
      `
    },
    {
      filename: "src/controllers/index.js",
      code: dedent`
        import { app } from "./application.js"
        import ItemController from "./item_controller.js"

        app.register("item", ItemController)
      `
    },
    {
      filename: "src/controllers/index.js",
      code: dedent`
        import { application } from "controllers/application"
        import { definitions } from "controllers/definitions"
        application.load(definitions)
      `
    }
  ],
  invalid: [
    {
      filename: "src/controllers/index.js",
      code: dedent`
        import { Application } from "@hotwired/stimulus"

        window.Stimulus = Application.start()
        window.Stimulus += replacement
        Stimulus.load(definitions)
      `,
      errors: [ { messageId: "bootstrap", line: 4 }, { messageId: "bootstrap", line: 5 } ]
    },
    {
      filename: "src/controllers/index.js",
      code: dedent`
        import { Application } from "@hotwired/stimulus"
        import { definitionsFromContext } from "@hotwired/stimulus-webpack-helpers"

        const application = Application.start()
        const context = getContext
        application.load(definitionsFromContext(context))
      `,
      errors: [ { messageId: "bootstrap", line: 5 } ]
    },
    {
      filename: "src/controllers/index.js",
      code: dedent`
        import { Application } from "@hotwired/stimulus"

        window.Stimulus = Application.start()
        window.Stimulus = replacement
        Stimulus.load(definitions)
      `,
      errors: [ { messageId: "bootstrap", line: 4 }, { messageId: "bootstrap", line: 5 } ]
    },
    {
      filename: "src/controllers/index.js",
      code: dedent`
        import { Application } from "@hotwired/stimulus"
        import { definitionsFromContext } from "other-library"

        const application = Application.start()
        const context = require.context(".", true, /controller$/)
        application.load(definitionsFromContext(context))
      `,
      errors: [ { messageId: "bootstrap", line: 5 } ]
    },
    {
      filename: "src/controllers/application.js",
      code: dedent`
        import { Application } from "@hotwired/stimulus"
        import logger from "logger"

        const application = Application.start()
        application.logDebugActivity("application", "build")
        logger.registerActionOption("idle", isIdle)
      `,
      errors: [ { messageId: "bootstrap", line: 5 }, { messageId: "bootstrap", line: 6 } ]
    },
    {
      filename: "src/controllers/application.js",
      code: dedent`
        import { Application } from "other"

        const application = new Application()
        application.start()
        export { application }
      `,
      errors: [
        { messageId: "bootstrap", line: 3 }, { messageId: "bootstrap", line: 4 }, { messageId: "bootstrap", line: 5 }
      ]
    },
    {
      filename: "src/controllers/index.js",
      code: dedent`
        import { Application } from "@hotwired/stimulus"
        import ItemController from "./item_controller.js"

        Application.register("item", ItemController)
      `,
      errors: [ { messageId: "bootstrap" } ]
    },
    {
      filename: "app/javascript/controllers/index.js",
      code: "export function encode(value) { return JSON.stringify(value) }",
      errors: [ { messageId: "bootstrap" } ]
    },
    { filename: "src/controllers/index.js", code: "register()", errors: [ { messageId: "bootstrap" } ] },
    {
      filename: "src/controllers/admin/index.js",
      code: "export const limit = 2",
      errors: [ { messageId: "filename" } ]
    },
    {
      filename: "src/controllers/application.js",
      code: 'import { Application } from "other"\nconst application = Application.start()',
      errors: [ { messageId: "bootstrap" } ]
    },
    {
      filename: "src/controllers/index.js",
      code: 'export { application } from "initializers/stimulus"',
      errors: [ { messageId: "bootstrap" } ]
    },
    {
      filename: "app/javascript/controllers/application.js",
      code: "class Helper {}",
      errors: [ { messageId: "bootstrap" } ]
    },
    { filename: "app/javascript/controllers/admin/item.js", code: CONTROLLER, errors: [ { messageId: "filename" } ] },
    { filename: FILENAME, code: "export default class Item {}", errors: [ { messageId: "export" } ] },
    {
      filename: FILENAME,
      code: 'import EventEmitter from "events"\nexport default class extends EventEmitter {}',
      errors: [ { messageId: "export" } ]
    },
    {
      filename: FILENAME,
      code: 'import { Application } from "@hotwired/stimulus"\nexport default class extends Application {}',
      errors: [ { messageId: "export" } ]
    },
    {
      filename: FILENAME,
      code: 'import { Controller } from "@hotwired/stimulus"\nexport class Item extends Controller {}',
      errors: [ { messageId: "export" }, { messageId: "statement" } ]
    },
    {
      filename: FILENAME,
      code: `function helper() {}\n${CONTROLLER }`,
      errors: [ { messageId: "statement", line: 1 } ]
    },
    { filename: FILENAME, code: `${CONTROLLER }\nexport function helper() {}`, errors: [ { messageId: "statement" } ] },
    {
      filename: FILENAME,
      code: `${CONTROLLER }\nfunction helper() {}\nexport { helper }`,
      errors: [ { messageId: "statement", line: 4 } ]
    },
    { filename: FILENAME, code: `${CONTROLLER }\nconst helper = () => {}`, errors: [ { messageId: "statement" } ] },
    {
      filename: FILENAME,
      code: "export default class Item {}\nfunction helper() {}",
      errors: [ { messageId: "export" }, { messageId: "statement" } ]
    },
    { filename: FILENAME, code: `${CONTROLLER }\nexport const limit = 2`, errors: [ { messageId: "statement" } ] },
    { filename: FILENAME, code: `${CONTROLLER }\nconfigure()`, errors: [ { messageId: "statement" } ] }
  ]
})
