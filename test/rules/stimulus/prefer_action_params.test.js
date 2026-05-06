import rule from "#rules/stimulus/prefer_action_params"
import { dedent, tester } from "#support"

tester.run("stimulus/prefer-action-params", rule, {
  valid: [
    dedent`
      function* paths() {
        yield "/updated"
      }

      function update(url) {
        this.dataset.url = url
      }

      class Item extends Controller {
        open(event) {
          const button = event.currentTarget
          Array.from(paths(), update, button)
          return button.dataset.url
        }
      }
    `,
    dedent`
      function* refresh(button) {
        yield button
        button.dataset.url = "/updated"
      }

      class Item extends Controller {
        open(event) {
          const button = event.currentTarget
          Array.from(refresh(button))
          return button.dataset.url
        }
      }
    `,
    dedent`
      const collect = Array.from

      function* refresh(button) {
        button.dataset.url = "/updated"
        yield button
      }

      class Item extends Controller {
        open(event) {
          const button = event.currentTarget
          const iterator = refresh(button)
          collect(iterator)
          return button.dataset.url
        }
      }
    `,
    dedent`
      function wrap(options, depth) {
        if (depth <= 0) options.left.right.button.dataset.url = "/updated"
        else next({ right: options }, depth)
      }

      function next(options, depth) {
        wrap({ left: options }, depth - 1)
      }

      class Item extends Controller {
        open(event) {
          const button = event.currentTarget
          wrap({ button }, 1)
          return button.dataset.url
        }
      }
    `,
    dedent`
      import { refresh } from "./refresh.js"

      function configure(options) {
        update({ group: options })
      }

      function update(config) {
        refresh(config.group)
      }

      class Item extends Controller {
        open(event) {
          const button = event.currentTarget
          configure({ group: { button } })
          return button.dataset.url
        }
      }
    `,
    dedent`
      function wrap(options, remaining) {
        if (remaining > 0) wrap({ nested: options }, remaining - 1)
        else options.nested.nested.button.dataset.url = "/updated"
      }

      class Item extends Controller {
        open(event) {
          const button = event.currentTarget
          wrap({ button }, 2)
          return button.dataset.url
        }
      }
    `,
    dedent`
      class Base extends Controller {
        refresh(button) {
          this.reset(button)
        }

        reset(button) {}
      }

      class Item extends Base {
        open(event) {
          const button = event.currentTarget
          super.refresh(button)
          return button.dataset.url
        }

        reset(button) {
          button.dataset.url = "/updated"
        }
      }
    `,
    dedent`
      function setup(options) {
        configure({ control: options.group })
      }

      function configure(config) {
        refresh(config.control)
      }

      function refresh(group) {
        group.button.dataset.url = "/updated"
      }

      class Item extends Controller {
        open(event) {
          const button = event.currentTarget
          setup({ group: { button } })
          return button.dataset.url
        }
      }
    `,
    dedent`
      function* refresh(button) {
        button.dataset.url = "/updated"
        yield
      }

      class Item extends Controller {
        open(event) {
          const button = event.currentTarget
          const [url = button.dataset.url] = refresh(button)
          return url
        }
      }
    `,
    dedent`
      function* refresh(button) {
        yield
        button.dataset.url = "/updated"
        yield
      }

      class Item extends Controller {
        open(event) {
          const button = event.currentTarget
          const [, url = button.dataset.url] = refresh(button)
          return url
        }
      }
    `,
    dedent`
      class Item extends Controller {
        open(event) {
          const button = event.currentTarget
          Reflect.set({}, "url", "/updated", button.dataset)
          return button.dataset.url
        }
      }
    `,
    dedent`
      function setup(options) {
        refresh(options.group)
      }

      function refresh(group) {
        group.button.dataset.url = "/updated"
      }

      class Item extends Controller {
        open(event) {
          const button = event.currentTarget
          setup({ group: { button } })
          return button.dataset.url
        }
      }
    `,
    dedent`
      import { refresh } from "./refresh.js"

      function setup(options) {
        const group = options.group
        refresh(group)
      }

      class Item extends Controller {
        open(event) {
          setup({ group: { button: event.currentTarget } })
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      function* refresh(button) {
        button.dataset.url = "/updated"
        yield button
      }

      class Item extends Controller {
        open(event) {
          const [button] = refresh(event.currentTarget)
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      function* refresh(button) {
        yield
        button.dataset.url = "/updated"
        yield button
      }

      class Item extends Controller {
        open(event) {
          let button
          const values = ([, button] = refresh(event.currentTarget))
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      function* refresh(button) {
        yield
        yield
        button.dataset.url = "/updated"
        yield button
      }

      class Item extends Controller {
        open(event) {
          const [...buttons] = refresh(event.currentTarget)
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      function* refresh(button) {
        try {
          yield
        } finally {
          button.dataset.url = "/updated"
        }
      }

      class Item extends Controller {
        open(event) {
          const [button] = refresh(event.currentTarget)
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      function setup(first, second) {
        second.button.dataset.url = "/updated"
        return first.button.id
      }

      class Item extends Controller {
        open(event, enabled) {
          const button = event.currentTarget
          const primary = { button }
          const secondary = enabled ? { button, enabled: true } : { button, enabled: false }
          setup(primary, secondary)
          return button.dataset.url
        }
      }
    `,
    dedent`
      function relay(options) {
        setup({ nested: options.group, direct: options.other })
        return options.group.button
      }

      function setup(input) {
        input.nested.button.dataset.url = "/updated"
        return input[key]
      }

      class Item extends Controller {
        open(event) {
          const button = event.currentTarget
          relay({ group: { button }, other: button })
          return button.dataset.url
        }
      }
    `,
    dedent`
      import { refresh } from "./refresh.js"

      class Item extends Controller {
        open(event) {
          const button = event.currentTarget
          refresh(false || button)
          return button.dataset.url
        }
      }
    `,
    dedent`
      function setup(options) {
        options.button.dataset.url = "/updated"
      }

      class Item extends Controller {
        open(event, overrides) {
          const button = event.currentTarget
          const defaults = { ...overrides, button }
          setup({ ...{ ...defaults }, ...null })
          return button.dataset.url
        }
      }
    `,
    dedent`
      function setup(options) {
        options.button.dataset.url = "/updated"
      }

      class Item extends Controller {
        open(event) {
          const button = event.currentTarget
          const defaults = { get button() { return null } }
          setup({ ...defaults, button })
          return button.dataset.url
        }
      }
    `,
    dedent`
      function Setup(button) {
        button.dataset.url = "/updated"
      }

      class Item extends Controller {
        open(event) {
          const button = event.currentTarget
          new Setup(button)
          return button.dataset.url
        }
      }
    `,
    dedent`
      import { Base } from "./base.js"

      class Setup extends Base {}

      class Item extends Controller {
        open(event) {
          const button = event.currentTarget
          new Setup(button)
          return button.dataset.url
        }
      }
    `,
    dedent`
      class Setup {
        active = true

        constructor(button) {
          button.dataset.url = "/updated"
        }
      }

      class Item extends Controller {
        open(event) {
          const button = event.currentTarget
          new Setup(button)
          return button.dataset.url
        }
      }
    `,
    dedent`
      function setup(options) {
        options.button.dataset.url = "/updated"
      }

      class Item extends Controller {
        open(event, enabled) {
          const button = event.currentTarget
          const options = enabled ? { button } : { button: this.otherTarget }
          setup(options)
          return button.dataset.url
        }
      }
    `,
    dedent`
      function setup(options) {
        options.button.dataset.url = "/updated"
      }

      class Item extends Controller {
        open(event) {
          const button = event.currentTarget
          const defaults = { button }
          setup({ ...defaults })
          return button.dataset.url
        }
      }
    `,
    dedent`
      function* setup(button) {
        yield* (function* () {
          button.dataset.url = "/updated"
          yield button
        })()
      }

      class Item extends Controller {
        open(event) {
          const button = event.currentTarget
          setup(button).next()
          return button.dataset.url
        }
      }
    `,
    dedent`
      class Setup {
        constructor(button) {
          button.dataset.url = "/updated"
        }
      }

      class Item extends Controller {
        open(event) {
          const button = event.currentTarget
          new Setup(button)
          return button.dataset.url
        }
      }
    `,
    dedent`
      import { Setup } from "./setup.js"

      class Item extends Controller {
        open(event) {
          const button = event.currentTarget
          new Setup({ button })
          return button.dataset.url
        }
      }
    `,
    dedent`
      function setup(options) {
        const { group: { button } } = options
        button.dataset.url = "/updated"
      }

      class Item extends Controller {
        open(event) {
          const button = event.currentTarget
          const options = { original: button }
          Object.assign(options, { group: { button } })
          setup(options)
          return button.dataset.url
        }
      }
    `,
    dedent`
      function setup(options) {
        const { button } = options
        button.dataset.url = "/updated"
      }

      class Item extends Controller {
        open(event) {
          setup({ button: event.currentTarget })
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      function* refresh(button) {
        button.dataset.url = "/updated"
        yield button
      }

      class Item extends Controller {
        open(event) {
          for (const _button of refresh(event.currentTarget)) {
            return event.currentTarget.dataset.url
          }
        }
      }
    `,
    dedent`
      function* refresh(button) {
        yield
        button.dataset.url = "/updated"
      }

      class Item extends Controller {
        open(event) {
          const iterator = refresh(event.currentTarget)
          visit([...iterator], event.currentTarget.dataset.url)
        }
      }
    `,
    dedent`
      async function* refresh(button) {
        await ready()
        button.dataset.url = "/updated"
        yield button
      }

      class Item extends Controller {
        async open(event) {
          for await (const _button of refresh(event.currentTarget)) {
            return event.currentTarget.dataset.url
          }
        }
      }
    `,
    dedent`
      import { prepare } from "./prepare.js"

      function forward(_label, ...args) {
        prepare(...args)
      }

      class Item extends Controller {
        open(event) {
          forward("open", { button: event.currentTarget })
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      function setup(options) {
        options.button.dataset.url = "/updated"
      }

      class Item extends Controller {
        open(event) {
          setup({ button: this.otherTarget })
          const options = { button: event.currentTarget }
          setup(options)
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      function* refresh(button) {
        button.dataset.url = "/updated"
        yield
      }

      class Item extends Controller {
        open(event) {
          refresh(event.currentTarget).next()
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      function relay(options) {
        setup(options)
      }

      function setup(options) {
        const buttons = options.buttons
        buttons[0].dataset.url = "/updated"
      }

      class Item extends Controller {
        open(event) {
          relay({ buttons: [event.currentTarget] })
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      function* refresh(button) {
        yield* []
        button.dataset.url = "/updated"
      }

      class Item extends Controller {
        open(event) {
          refresh(event.currentTarget).next()
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      function* refresh(button) {
        yield
        button.dataset.url = "/updated"
      }

      class Item extends Controller {
        open(event) {
          const iterator = refresh(event.currentTarget)
          iterator.next()
          iterator.next()
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      import { prepare } from "./prepare.js"

      function setup(options) {
        prepare(options)
      }

      class Item extends Controller {
        open(event) {
          setup({ button: this.otherTarget })
          setup({ button: event.currentTarget })
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      import { prepare } from "./prepare.js"

      function setup({ options }) {
        const forward = () => prepare(options)
        forward()
      }

      class Item extends Controller {
        open(event) {
          setup({ options: { button: event.currentTarget } })
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      function* refresh(button, path = (button.dataset.url = "/updated")) {
        yield path
      }

      class Item extends Controller {
        open(event) {
          refresh(event.currentTarget)
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      import { refresh } from "./refresh.js"

      class Item extends Controller {
        open(event) {
          const button = event.currentTarget
          refresh(button)
          return button.dataset.url
        }
      }
    `,
    dedent`
      import { refresh } from "./refresh.js"

      class Item extends Controller {
        open(event) {
          const { dataset } = event.currentTarget
          refresh(dataset)
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      import { refresh } from "./refresh.js"

      function update(button) {
        const options = { element: button }
        refresh(...[options])
      }

      class Item extends Controller {
        open(event) {
          update(event.currentTarget)
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      import { refresh } from "./refresh.js"

      class Item extends Controller {
        open(event, active) {
          const button = event.currentTarget
          const options = { element: button }
          refresh(active ? { ...options } : { element: this.otherTarget })
          return button.dataset.url
        }
      }
    `,
    dedent`
      import { refresh } from "./refresh.js"

      class Item extends Controller {
        open(event, enabled) {
          const button = event.currentTarget
          refresh(enabled && button?.dataset)
          return button.dataset.url
        }
      }
    `,
    dedent`
      class Item extends Controller {
        open(event) {
          const button = event.currentTarget
          refresh(null ?? button)
          return button.dataset.url
        }
      }
    `,
    dedent`
      class Item extends Controller {
        open(event) {
          refresh(event)
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      class Item extends Controller {
        open(event) {
          const button = event.currentTarget
          button.click()
          return button.dataset.url
        }
      }
    `,
    dedent`
      class Base extends Controller {
        refresh(button) {
          button.dataset.url = "/updated"
        }
      }

      Base.prototype.refresh.call = () => {}

      class Item extends Base {
        open(event) {
          this.refresh.call(this, event.currentTarget)
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      class Item extends Controller {
        open(event) {
          this.refresh.call(this, event.currentTarget)
          return event.currentTarget.dataset.url
        }

        refresh(button) {
          button.dataset.url = "/updated"
        }
      }

      Item.prototype.refresh.call = () => {}
    `,
    dedent`
      function refresh(button) {
        button.dataset.url = "/updated"
      }

      refresh.call = () => {}

      class Item extends Controller {
        open(event) {
          refresh.call(null, event.currentTarget)
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      class Item extends Controller {
        open(event) {
          this.#refresh.call = () => {}
          this.#refresh.call(this, event.currentTarget)
          return event.currentTarget.dataset.url
        }

        #refresh(button) {
          button.dataset.url = "/updated"
        }
      }
    `,
    dedent`
      function refresh(button) {
        button.dataset.url = "/updated"
      }

      Reflect.apply = () => {}

      class Item extends Controller {
        open(event) {
          Reflect.apply(refresh, null, [event.currentTarget])
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      class Item extends Controller {
        async open(event) {
          const button = event.currentTarget
          await Promise.reject(...reasons).catch(() => { button.dataset.url = "/updated" })
          return button.dataset.url
        }
      }
    `,
    dedent`
      class Item extends Controller {
        async open(event) {
          const button = event.currentTarget
          await Promise.reject(button).catch(target => target).then(element => { element.dataset.url = "/updated" })
          return button.dataset.url
        }
      }
    `,
    dedent`
      class Item extends Controller {
        async open(event) {
          const button = event.currentTarget
          await Promise.resolve().then(() => button).then(target => { target.dataset.url = "/updated" })
          return button.dataset.url
        }
      }
    `,
    dedent`
      function update(target) {
        target.dataset.url = "/updated"
      }

      class Item extends Controller {
        async open(event) {
          const button = event.currentTarget
          const ready = Promise.resolve().then(() => { return button })
          await ready.then().then(target => target).then(update)
          return button.dataset.url
        }
      }
    `,
    dedent`
      class Item extends Controller {
        async open(event) {
          const button = event.currentTarget
          await Promise.reject("expired").catch(() => { button.dataset.url = "/updated" })
          return button.dataset.url
        }
      }
    `,
    dedent`
      class Item extends Controller {
        async open(event) {
          const button = event.currentTarget
          await Promise.resolve().then(() => { throw new Error("expired") })
            .then(undefined, () => { button.dataset.url = "/updated" })
          return button.dataset.url
        }
      }
    `,
    dedent`
      function refresh({ element }) {
        element.dataset.url = "/updated"
      }

      class Item extends Controller {
        open(event) {
          const button = event.currentTarget
          const options = { element: this.otherTarget }
          Object.assign(options, { element: button })
          refresh(options)
          return button.dataset.url
        }
      }
    `,
    dedent`
      class Item extends Controller {
        async open(event) {
          const button = event.currentTarget
          const ready = Promise.resolve()
          ready.then(() => {})
          await ready.then(() => { button.dataset.url = "/updated" })
          return button.dataset.url
        }
      }
    `,
    dedent`
      function refresh({ element }) {
        element.dataset.url = "/updated"
      }

      class Item extends Controller {
        open(event) {
          const button = event.currentTarget
          const input = { element: this.otherTarget }
          input.element = button
          refresh(input)
          return button.dataset.url
        }
      }
    `,
    dedent`
      function refresh(button) {
        const ready = Promise.resolve()
        return ready.then(() => { button.dataset.url = "/updated" })
      }

      class Item extends Controller {
        async open(event) {
          const button = event.currentTarget
          await refresh(button)
          return button.dataset.url
        }
      }
    `,
    dedent`
      function change({ button }) {
        button.dataset.url = "/updated"
      }

      class Item extends Controller {
        open(event) {
          change({ button: event.currentTarget })
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      function change({ settings: { button } }) {
        button.dataset.url = "/updated"
      }

      class Item extends Controller {
        open(event) {
          const options = { settings: { button: event.currentTarget } }
          change(options)
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      function refresh(button) {
        return Promise.resolve().then(() => { button.dataset.url = "/updated" })
      }

      class Item extends Controller {
        async open(event) {
          await refresh(event.currentTarget)
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      class Item extends Controller {
        async open(event) {
          const button = event.currentTarget
          await Promise.resolve("/updated").then(update).then(() => button.removeAttributeNS("", "data-url"))
          return button.dataset.url
        }
      }
    `,
    dedent`
      class Base extends Controller {
        refresh(button) {
          button.dataset.url = "/updated"
        }
      }

      class Item extends Base {
        open(event) {
          this.refresh.call(this, event.currentTarget)
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      async function refresh(button) {
        await Promise.resolve()
        button.dataset.url = "/updated"
      }

      class Item extends Controller {
        async open(event) {
          const button = event.currentTarget
          refresh(button)
          const read = async () => {
            await Promise.resolve()
            return button.dataset.url
          }
          return await read()
        }
      }
    `,
    dedent`
      async function refresh(button) {
        await Promise.resolve()
        button.dataset.url = "/updated"
      }

      class Item extends Controller {
        async open(event) {
          const button = event.currentTarget
          for (let index = 0; index < 2; index += 1) {
            await Promise.resolve()
            visit(button.dataset.url)
            refresh(button)
          }
        }
      }
    `,
    dedent`
      function refresh(button, { done = (button.dataset.url = "/updated") }) {}

      class Item extends Controller {
        open(event) {
          const options = { done: true }
          delete options.done
          refresh(event.currentTarget, options)
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      async function refresh(button, callback) {
        callback?.(await prepare())
        button.dataset.url = "/updated"
      }

      class Item extends Controller {
        open(event, callback) {
          refresh(event.currentTarget, callback)
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      class Item extends Controller {
        open(event, updated = (event.currentTarget.dataset.url = "/updated")) {
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      class Item extends Controller {
        open(event) {
          this.refresh.call(this, event.currentTarget)
          return event.currentTarget.dataset.url
        }

        refresh(button) {
          button.dataset.url = "/updated"
        }
      }
    `,
    dedent`
      function refresh(button, { nested: [, updated = (button.dataset.url = "/updated")], ...rest } = { nested: [] }) {}

      class Item extends Controller {
        open(event) {
          refresh(event.currentTarget)
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      function refresh(button, { done = (button.dataset.url = "/updated") }) {}

      class Item extends Controller {
        open(event) {
          refresh(event.currentTarget, {})
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      function refresh(button, { [button.dataset.url = "/updated"]: value }) {}

      class Item extends Controller {
        open(event) {
          refresh(event.currentTarget, {})
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      async function refresh(button) {
        const url = await loadUrl()
        button.dataset.url = url
      }

      class Item extends Controller {
        async open(event) {
          const button = event.currentTarget
          await refresh(button)
          return button.dataset.url
        }
      }
    `,
    dedent`
      async function refresh(button, ready) {
        if (ready) await prepare()
        button.dataset.url = "/updated"
      }

      class Item extends Controller {
        open(event, ready) {
          refresh(event.currentTarget, ready)
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      async function refresh(button) {
        await prepare()
        button.dataset.url = "/updated"
      }

      class Item extends Controller {
        async open(event) {
          const button = event.currentTarget
          refresh(button)
          await prepare()
          return button.dataset.url
        }
      }
    `,
    dedent`
      function refresh(button, updated = (button.dataset.url = "/updated")) {}

      class Item extends Controller {
        open(event, args) {
          refresh(event.currentTarget, ...args)
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      function refresh(button, updated = (button.dataset.url = "/updated")) {}

      class Item extends Controller {
        open(event) {
          refresh(event.currentTarget)
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      function refresh(button, updated = (button.dataset.url = "/updated")) {}

      class Item extends Controller {
        open(event, updated) {
          refresh(event.currentTarget, updated)
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      function refresh(button) {
        button.dataset.url = "/updated"
      }

      class Item extends Controller {
        open(event) {
          Reflect.apply(refresh, [], [event.currentTarget])
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      class Item extends Controller {
        open(event) {
          const data = this.cachedData ?? event.currentTarget.dataset
          data.url = "/updated"
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      class Item extends Controller {
        open(event) {
          const data = this.useSubmitter ? event.currentTarget.dataset : this.otherTarget.dataset
          data.url = "/updated"
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      class Item extends Controller {
        open(event) {
          const { dataset = event.currentTarget.dataset } = this.options
          dataset.url = "/updated"
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      class Item extends Controller {
        open(event) {
          update(event, this.options)
          return event.currentTarget.dataset.url
        }
      }

      function update(event, { element: { dataset } = event.currentTarget }) {
        dataset.url = "/updated"
      }
    `,
    dedent`
      class Item extends Controller {
        open(event) {
          const { element = event.currentTarget } = this.options
          return element.dataset.url
        }
      }
    `,
    dedent`
      class Item extends Controller {
        open(event) {
          const { dataset = {} } = event.currentTarget
          dataset.url = "/updated"
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      class Item extends Controller {
        open(event) {
          update(event.currentTarget)
          return event.currentTarget.dataset.url
        }
      }

      function update({ dataset: data = {} }) {
        data.url = "/updated"
      }
    `,
    dedent`
      class Item extends Controller {
        *open(event) {
          yield event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      class Item extends Controller {
        open(event) {
          const { dataset } = event.currentTarget
          dataset.url = "/updated"
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      class Item extends Controller {
        open(event) {
          const { currentTarget: { dataset: data } } = event
          Object.assign(data, { url: "/updated" })
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      class Items extends Controller {
        open(event) {
          const button = event.currentTarget
          const navigate = () => {
            const read = async () => {
              await prepare()
              return button.dataset.url
            }
            read()
          }
          navigate()
          button.dataset.url = "/updated"
        }
      }
    `,
    dedent`
      class Items extends Controller {
        open(event) {
          const button = event.currentTarget
          const read = async () => {
            await prepare()
            return button.dataset.url
          }
          read()
          button.dataset.url = "/updated"
        }
      }
    `,
    dedent`
      class Item extends Controller {
        open(event) {
          const button = event.currentTarget
          const navigate = () => visit(button.dataset.url)
          const run = navigate
          button.dataset.url = "/updated"
          run()
        }
      }
    `,
    dedent`
      class Item extends Controller {
        open(event) {
          const button = event.currentTarget
          queueMicrotask(() => visit(button.dataset.url))
          button.dataset.url = "/updated"
        }
      }
    `,
    dedent`
      class Item extends Controller {
        open(event) {
          const button = event.currentTarget
          return (() => button.dataset.url)(button.dataset.url = "/updated")
        }
      }
    `,
    dedent`
      class Item extends Controller {
        open(event) {
          const button = event.currentTarget
          this.#update.call(this, button)
          return button.dataset.url
        }

        #update(button) {
          button.dataset.url = "/updated"
        }
      }
    `,
    dedent`
      class Item extends Controller {
        forward(...args) {
          this.open.apply(this, args)
        }

        open(event) {
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      class Item extends Controller {
        forward(event) {
          this.open.apply(this, [event])
        }

        open(event) {
          return event.currentTarget.dataset.url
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
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      class Item extends Controller {
        open(event) {
          const button = event.currentTarget
          this.#update(button)
          return button.dataset.url
        }

        #update(button = this.element) {
          button.dataset.url = "/updated"
        }
      }
    `,
    dedent`
      class Item extends Controller {
        open(event) {
          this.#update(event)
          return event.currentTarget.dataset.url
        }

        #update(event, button = event.currentTarget) {
          button.dataset.url = "/updated"
        }
      }
    `,
    dedent`
      class Item extends Controller {
        open(event) {
          update(undefined)
          return event.currentTarget.dataset.url

          function update(button = event.currentTarget) {
            button.dataset.url = "/updated"
          }
        }
      }
    `,
    dedent`
      class Item extends Controller {
        open(event) {
          const button = event.currentTarget
          this.#update(null, button)
          return button.dataset.url
        }

        #update(button, next) {
          if (button) button.dataset.url = "/updated"
          else this.#update(next, null)
        }
      }
    `,
    "class Item extends Controller { go(event) { visit(event.params.url) } }",
    "class Item extends Controller { go(event) { visit(event.target.dataset.url) } }",
    "class Item extends Controller { go(event) { event.currentTarget.dataset.active = true } }",
    dedent`
      class Item extends Controller {
        open(event) {
          const button = event.currentTarget
          button.setAttribute("data-next-url", this.resolvedUrlValue)
          return button.dataset.nextUrl
        }
      }
    `,
    dedent`
      class Item extends Controller {
        open(event) {
          event.currentTarget.removeAttribute("data-url")
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      class Item extends Controller {
        open(event) {
          const button = event.currentTarget
          button.dataset.url = this.resolvedUrlValue
          return button.dataset.url
        }
      }
    `,
    dedent`
      class Item extends Controller {
        open(event) {
          const button = event.currentTarget
          this.#update(button)
          return button.dataset.url
        }

        #update(element) {
          const button = element
          button.dataset.url = "/updated"
        }
      }
    `,
    dedent`
      class Item extends Controller {
        open(event) {
          const button = event.currentTarget
          update(button)
          return button.dataset.url
        }
      }

      function update({ dataset: data }) {
        data.url = "/updated"
      }
    `,
    dedent`
      class Item extends Controller {
        open(event) {
          update(event, undefined)
          return event.currentTarget.dataset.url
        }
      }

      function update(event, { currentTarget: { dataset } } = event) {
        dataset.url = "/updated"
      }
    `,
    dedent`
      function update(data) {
        Object.assign(data, { url: "/updated" })
      }

      class Item extends Controller {
        open(event) {
          this.#update(event)
          return event.currentTarget.dataset.url
        }

        #update(event) {
          update(event.currentTarget.dataset)
        }
      }
    `,
    dedent`
      class Item extends Controller {
        open(event) {
          const button = event.currentTarget
          queueMicrotask(() => {
            button.dataset.url = "/updated"
            visit(button.dataset.url)
          })
        }
      }
    `,
    dedent`
      class Item extends Controller {
        open(event) {
          for (event.currentTarget.dataset.url of this.urls) {
            visit(event.currentTarget.dataset.url)
          }
        }
      }
    `,
    dedent`
      class Item extends Controller {
        open(event) {
          const data = event.currentTarget.dataset
          if (this.busy) Object.assign(data, { url: this.resolvedUrlValue })
          return event.currentTarget.dataset.url
        }
      }
    `,
    dedent`
      class Item extends Controller {
        open(event) {
          for (const _option of this.options) {
            visit(event.currentTarget.dataset.url)
            delete event.currentTarget.dataset.url
          }
        }
      }
    `,
    dedent`
      class Item extends Controller {
        go(event) {
          event = this.syntheticEvent
          visit(event.currentTarget.dataset.url)
        }
      }
    `,
    'class Item extends Controller { go(event) { Object.assign(event.currentTarget.dataset, { pending: "1" }) } }',
    "class Item extends Controller { itemTargetConnected(item) { visit(item.currentTarget.dataset.url) } }",
    dedent`
      class Item extends Controller {
        refresh(event) {
          this.open(event)
        }

        open(event) {
          visit(event.currentTarget.dataset.url)
        }
      }
    `,
    dedent`
      class Item extends Controller {
        watch() {
          const listener = this.open.bind(this)
          window.addEventListener("click", listener, { once: true })
        }

        open(event) {
          visit(event.currentTarget.dataset.url)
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
          visit(event.currentTarget.dataset.url)
        }
      }
    `
  ],
  invalid: [
    {
      code: dedent`
        function wrap(options) {
          if (options.stop) return
          return Promise.resolve().then(() => ({ nested: options, stop: true })).then(wrap)
        }

        class Item extends Controller {
          async open(event) {
            const button = event.currentTarget
            await wrap({ button })
            return button.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params" } ]
    },
    {
      code: dedent`
        Array.from = () => []

        function* refresh(button) {
          button.dataset.url = "/updated"
          yield button
        }

        class Item extends Controller {
          open(event) {
            const button = event.currentTarget
            Array.from(refresh(button))
            return button.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params" } ]
    },
    {
      code: dedent`
        function wrap(options, depth) {
          if (depth <= 0) return
          if (choose(depth)) wrap({ left: options }, depth - 1)
          else wrap({ right: options }, depth - 1)
        }

        function describe(tree) {
          return [tree.left, tree.right, tree.left.left, tree.right.right, tree.left.left.left,
            tree.right.right.right, tree.left.left.left.left, tree.right.right.right.right]
        }

        class Item extends Controller {
          open(event) {
            const button = event.currentTarget
            wrap({ button }, 2)
            return button.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params" } ]
    },
    {
      code: dedent`
        class Base extends Controller {
          refresh(button) {
            this.#reset(button)
          }

          #reset(button) {}
        }

        class Item extends Base {
          open(event) {
            const button = event.currentTarget
            super.refresh(button)
            return button.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params" } ]
    },
    {
      code: dedent`
        function visit(options, depth) {
          if (depth > 0) visit({ nested: options }, depth - 1)
        }

        class Item extends Controller {
          open(event) {
            const button = event.currentTarget
            visit({ button }, 2)
            return button.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params" } ]
    },
    {
      code: dedent`
        function* refresh(button) {
          button.dataset.url = "/updated"
          yield
        }

        class Item extends Controller {
          open(event) {
            const button = event.currentTarget
            const [after = button.dataset.url] = refresh(button, button.dataset.url)
            return after
          }
        }
      `,
      errors: [ { messageId: "params", line: 9, column: 58 } ]
    },
    {
      code: dedent`
        function* refresh(button) {
          yield
          button.dataset.url = "/updated"
          yield
        }

        class Item extends Controller {
          open(event) {
            const button = event.currentTarget
            const [url = button.dataset.url, next] = refresh(button)
            return url
          }
        }
      `,
      errors: [ { messageId: "params" } ]
    },
    {
      code: dedent`
        function* refresh(button) {
          try {
            yield
          } finally {
            yield
            button.dataset.url = "/updated"
          }
        }

        class Item extends Controller {
          open(event) {
            const [button] = refresh(event.currentTarget)
            return event.currentTarget.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params" } ]
    },
    {
      code: dedent`
        class Item extends Controller {
          open(event) {
            const button = event.currentTarget
            Reflect.set({}, "label", "updated", button.dataset)
            return button.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params" } ]
    },
    {
      code: dedent`
        function* refresh(button) {
          button.dataset.url = "/updated"
          yield button
        }

        class Item extends Controller {
          open(event) {
            const [] = refresh(event.currentTarget)
            return event.currentTarget.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params" } ]
    },
    {
      code: dedent`
        function* refresh(button) {
          yield
          button.dataset.url = "/updated"
        }

        class Item extends Controller {
          open(event) {
            const [button] = refresh(event.currentTarget)
            return event.currentTarget.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params" } ]
    },
    {
      code: dedent`
        function* refresh(button) {
          yield
          yield
          Reflect.set({}, "url", yield, button.dataset)
        }

        class Item extends Controller {
          open(event) {
            const [first, second] = refresh(event.currentTarget)
            return event.currentTarget.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params" } ]
    },
    {
      code: dedent`
        class Item extends Controller {
          open(event) {
            const button = event.currentTarget
            const read = () => button.dataset.url
            return read()
          }
        }
      `,
      errors: [ { messageId: "params", line: 4 } ]
    },
    {
      code: dedent`
        class Item extends Controller {
          open(event) {
            const iterator = [1].values()
            iterator.next()
            return event.currentTarget.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params", line: 5 } ]
    },
    {
      code: dedent`
        function setup(options) {
          if (options.button) options.button.dataset.url = "/updated"
        }

        class Item extends Controller {
          open(event) {
            const button = event.currentTarget
            const defaults = { __proto__: { button } }
            setup({ ...defaults })
            return button.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params", line: 10 } ]
    },
    {
      code: dedent`
        function setup(options) {
          options.button.dataset.url = "/updated"
        }

        class Item extends Controller {
          open(event) {
            const button = event.currentTarget
            setup(false ? { button } : { button: this.otherTarget })
            const defaults = { button: this.otherTarget }
            setup({ button, ...defaults })
            return button.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params", line: 11 } ]
    },
    {
      code: dedent`
        function* update(button) {
          yield button
          button.dataset.url = "/updated"
        }

        function* setup(button) {
          yield* update(button)
        }

        class Item extends Controller {
          open(event) {
            const button = event.currentTarget
            setup(button).next()
            return button.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params", line: 14 } ]
    },
    {
      code: dedent`
        class Setup {
          constructor(button) {
            this.name = button.name
          }
        }

        class Empty {}

        class Item extends Controller {
          open(event) {
            const button = event.currentTarget
            new Setup(button)
            new Empty(button)
            return button.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params", line: 14 } ]
    },
    {
      code: dedent`
        function* refresh(button) {
          button.dataset.url = "/updated"
          yield
        }

        class Item extends Controller {
          open(event) {
            const options = { ...refresh(event.currentTarget) }
            visit(options, event.currentTarget.dataset.url)
          }
        }
      `,
      errors: [ { messageId: "params", line: 9 } ]
    },
    {
      code: dedent`
        function setup(options) {
          options.other.dataset.url = "/updated"
        }

        class Item extends Controller {
          open(event) {
            setup({ button: event.currentTarget, other: this.otherTarget })
            return event.currentTarget.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params", line: 8 } ]
    },
    {
      code: dedent`
        function* refresh(button) {
          yield
          button.dataset.url = "/updated"
        }

        class Item extends Controller {
          open(event) {
            refresh(event.currentTarget).next()
            return event.currentTarget.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params", line: 9 } ]
    },
    {
      code: dedent`
        import { prepare } from "./prepare.js"

        function setup(options) {
          prepare(options)
        }

        class Item extends Controller {
          open(event) {
            const button = event.currentTarget
            setup({ ...button.dataset })
            return button.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params", line: 11 } ]
    },
    {
      code: dedent`
        function* refresh(button, path = (button.dataset.url = "/updated")) {
          yield path
        }

        class Item extends Controller {
          open(event) {
            refresh(event.currentTarget, "/initial")
            return event.currentTarget.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params", line: 8 } ]
    },
    {
      code: dedent`
        import { refresh } from "./refresh.js"

        class Item extends Controller {
          open(event) {
            const button = event.currentTarget
            refresh(this.otherTarget)
            refresh({ ...button.dataset })
            refresh(false && button, true || button)
            return button.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params", line: 9 } ]
    },
    {
      code: dedent`
        function refresh(button) {
          return button.dataset.url
        }

        class Item extends Controller {
          open(event) {
            const button = event.currentTarget
            refresh(button)
            const url = button.dataset.url
            unknownRefresh(button)
            return url
          }
        }
      `,
      errors: [ { messageId: "params", line: 9 } ]
    },
    {
      code: dedent`
        function* refresh(button) {
          button.dataset.url = "/updated"
          yield
        }

        class Item extends Controller {
          open(event) {
            const button = event.currentTarget
            refresh(button)
            return button.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params", line: 10 } ]
    },
    {
      code: dedent`
        class Item extends Controller {
          open(event) {
            const button = event.currentTarget
            Object.assign(button.dataset, { other: "updated" })
            return button.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params", line: 5 } ]
    },
    {
      code: dedent`
        class Item extends Controller {
          async open(event) {
            const button = event.currentTarget
            const ready = Promise.resolve()
            ready.then = () => Promise.resolve()
            await Promise.resolve(ready).then(() => { button.dataset.url = "/unreachable" })
            return button.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params", line: 7 } ]
    },
    {
      code: dedent`
        Promise.prototype.catch = () => Promise.resolve()

        class Item extends Controller {
          async open(event) {
            const button = event.currentTarget
            await Promise.reject("expired").catch(() => { button.dataset.url = "/unreachable" })
            return button.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params", line: 7 } ]
    },
    {
      code: dedent`
        class Item extends Controller {
          async open(event) {
            const button = event.currentTarget
            await Promise.resolve().then(() => 1).catch(() => { button.dataset.url = "/unreachable" })
            return button.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params", line: 5 } ]
    },
    {
      code: dedent`
        class Item extends Controller {
          async open(event) {
            const button = event.currentTarget
            await Promise.resolve().then(undefined, () => { button.dataset.url = "/unreachable" })
            return button.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params", line: 5 } ]
    },
    {
      code: dedent`
        function refresh({ element }) {
          element.dataset.url = "/updated"
        }

        class Item extends Controller {
          open(event) {
            const button = event.currentTarget
            const input = { element: button }
            input.element = this.otherTarget
            refresh(input)
            return button.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params", line: 11 } ]
    },
    {
      code: dedent`
        function refresh(button) {
          const ready = Promise.resolve()
          ready.then = () => {}
          return ready.then(() => { button.dataset.url = "/updated" })
        }

        class Item extends Controller {
          async open(event) {
            const button = event.currentTarget
            await refresh(button)
            return button.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params", line: 11 } ]
    },
    {
      code: dedent`
        function change({ button }) {
          button.dataset.url = "/updated"
        }

        class Item extends Controller {
          open(event) {
            change({ button: this.otherTarget })
            return event.currentTarget.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params", line: 8 } ]
    },
    {
      code: dedent`
        Object.defineProperty(Promise, Symbol.species, { value: nullConstructor })

        class Item extends Controller {
          async open(event) {
            const button = event.currentTarget
            await Promise.resolve().then(() => { button.dataset.url = "/updated" })
            return button.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params", line: 7 } ]
    },
    {
      code: dedent`
        const resolve = Promise.resolve

        class Item extends Controller {
          async open(event) {
            const button = event.currentTarget
            await resolve().then(() => { button.dataset.url = "/updated" })
            return button.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params", line: 7 } ]
    },
    {
      code: dedent`
        function refresh(button) {
          return Promise.resolve().then(() => { button.dataset.url = "/updated" })
        }

        class Item extends Controller {
          open(event) {
            refresh(event.currentTarget)
            return event.currentTarget.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params", line: 8 } ]
    },
    {
      code: dedent`
        Promise.prototype.then = () => {}

        class Item extends Controller {
          async open(event) {
            const button = event.currentTarget
            await Promise.resolve().then(() => { button.dataset.url = "/updated" })
            return button.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params", line: 7 } ]
    },
    {
      code: dedent`
        class Item extends Controller {
          async open(event, otherPromise) {
            const button = event.currentTarget
            await otherPromise.then(() => { button.dataset.url = "/updated" })
            return button.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params", line: 5 } ]
    },

    {
      code: dedent`
        async function refresh(button) {
          await Promise.resolve()
          button.dataset.url = "/updated"
        }

        class Item extends Controller {
          async open(event) {
            const button = event.currentTarget
            refresh(button)
            const read = async () => button.dataset.url
            return await read()
          }
        }
      `,
      errors: [ { messageId: "params", line: 10 } ]
    },
    {
      code: dedent`
        async function refresh(button) {
          await Promise.resolve()
          button.dataset.url = "/updated"
        }

        class Item extends Controller {
          async open(event) {
            const button = event.currentTarget
            await Promise.resolve()
            for (let index = 0; index < 2; index += 1) {
              visit(button.dataset.url)
              refresh(button)
            }
          }
        }
      `,
      errors: [ { messageId: "params", line: 11 } ]
    },

    {
      code: dedent`
        function refresh(button, { nested: [, updated = (button.dataset.url = "/updated")] } = { nested: [] }) {}

        class Item extends Controller {
          open(event) {
            refresh(event.currentTarget, { nested: [false, true] })
            return event.currentTarget.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params", line: 6 } ]
    },
    {
      code: dedent`
        async function refresh(button) {
          const url = await loadUrl()
          button.dataset.url = url
        }

        class Item extends Controller {
          open(event) {
            refresh(event.currentTarget)
            return event.currentTarget.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params", line: 9 } ]
    },
    {
      code: dedent`
        async function refresh(button) {
          button.dataset.url = await loadUrl()
        }

        class Item extends Controller {
          open(event) {
            refresh(event.currentTarget)
            return event.currentTarget.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params", line: 8 } ]
    },
    {
      code: dedent`
        async function refresh(button) {
          for await (const url of urls) button.dataset.url = url
        }

        class Item extends Controller {
          open(event) {
            refresh(event.currentTarget)
            return event.currentTarget.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params", line: 8 } ]
    },
    {
      code: dedent`
        function refresh(button, updated = (button.dataset.url = "/updated")) {}

        class Item extends Controller {
          open(event, syncing) {
            refresh(this.otherTarget)
            Reflect.apply(refresh, null, [this.otherTarget])
            refresh.apply(null, [event.currentTarget, !syncing])
            return event.currentTarget.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params", line: 8 } ]
    },
    {
      code: dedent`
        function refresh(button, updated = (button.dataset.url = "/updated")) {}

        class Item extends Controller {
          open(event) {
            refresh(event.currentTarget, true)
            return event.currentTarget.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params", line: 6 } ]
    },

    {
      code: dedent`
        class Item extends Controller {
          open(event) {
            const cachedData = ""
            const data = cachedData ?? event.currentTarget.dataset
            if (typeof data === "object") data.url = "/updated"
            return event.currentTarget.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params", line: 6 } ]
    },
    {
      code: dedent`
        class Item extends Controller {
          open(event) {
            const element = null ?? event.currentTarget
            return element.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params", line: 4 } ]
    },
    {
      code: dedent`
        class Item extends Controller {
          open(event) {
            const useSubmitter = true
            const element = useSubmitter ? event.currentTarget : this.otherTarget
            return element.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params", line: 5 } ]
    },
    {
      code: dedent`
        class Item extends Controller {
          open(event) {
            const useSubmitter = false
            const data = useSubmitter ? event.currentTarget.dataset : this.otherTarget.dataset
            data.url = "/updated"
            return event.currentTarget.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params", line: 6 } ]
    },
    {
      code: dedent`
        class Item extends Controller {
          open(event) {
            const { dataset } = event.currentTarget
            dataset.label = "Updated"
            return event.currentTarget.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params", line: 5 } ]
    },
    {
      code: dedent`
        class Item extends Controller {
          open(event) {
            update(this.otherTarget)
            return event.currentTarget.dataset.url
          }
        }

        function update({ dataset }) {
          dataset.url = "/updated"
        }
      `,
      errors: [ { messageId: "params", line: 4 } ]
    },
    {
      code: dedent`
        class Items extends Controller {
          open(event) {
            const button = event.currentTarget
            const read = async () => {
              visit(button.dataset.url)
              await prepare()
            }
            read()
            button.dataset.url = "/updated"
          }
        }
      `,
      errors: [ { messageId: "params", line: 5 } ]
    },
    {
      code: dedent`
        class Items extends Controller {
          async open(event) {
            const button = event.currentTarget
            const read = async () => {
              await prepare()
              return button.dataset.url
            }
            await read()
            button.dataset.url = "/updated"
          }
        }
      `,
      errors: [ { messageId: "params", line: 6 } ]
    },
    {
      code: "class Items extends Controller { open(event) { return event.currentTarget.dataset.itemId.trim() } }",
      errors: [ {
        message: /Encode the attribute value as a JSON string when the JavaScript needs the original string/u
      } ]
    },
    {
      code: dedent`
        class Item extends Controller {
          open(event) {
            const button = event.currentTarget
            const navigate = () => visit(button.dataset.url)
            navigate()
            button.dataset.url = "/updated"
          }
        }
      `,
      errors: [ { messageId: "params", line: 4 } ]
    },
    {
      code: dedent`
        class Item extends Controller {
          open(event) {
            const button = event.currentTarget
            this.#update.call(this, this.otherTarget)
            return button.dataset.url
          }

          #update(button) {
            button.dataset.url = "/updated"
          }
        }
      `,
      errors: [ { messageId: "params", line: 5 } ]
    },
    {
      code: dedent`
        class Item extends Controller {
          open(event) {
            const button = event.currentTarget
            this.#update(this.otherTarget)
            visit(button.dataset.url)
            this.#update(button)
          }

          #update(button) {
            button.dataset.url = "/updated"
          }
        }
      `,
      errors: [ { messageId: "params", line: 5 } ]
    },
    {
      code: dedent`
        class Item extends Controller {
          open(event) {
            const button = event.currentTarget
            this.#update(button)
            return button.dataset.url
          }

          #update(button) {
            button.dataset.label = "Updated"
            queueMicrotask(() => { button.dataset.url = "/updated" })
          }
        }
      `,
      errors: [ { messageId: "params", line: 5 } ]
    },
    {
      code: dedent`
        class Item extends Controller {
          open(event) {
            const label = "title"
            const button = event.currentTarget
            button.setAttribute(label, this.titleValue)
            visit(button.dataset.url)
          }
        }
      `,
      errors: [ { messageId: "params" } ]
    },
    {
      code: dedent`
        class Item extends Controller {
          open(event) {
            const button = event.currentTarget
            button.dataset.other = "yes"
            visit(button.dataset.url)
            button.dataset.url = this.resolvedUrlValue
          }
        }
      `,
      errors: [ { messageId: "params", line: 5 } ]
    },
    {
      code: dedent`
        class Item extends Controller {
          async open(event) {
            const button = event.currentTarget
            await prepare()
            return button.dataset.url
          }
        }
      `,
      errors: [ { messageId: "params" } ]
    },
    {
      code: "class Item extends Controller { open = (event) => visit(event.currentTarget.dataset.url) }",
      errors: [ { messageId: "params" } ]
    },
    {
      code: dedent`
        import * as Stimulus from "@hotwired/stimulus"

        export default class extends Stimulus.Controller {
          go(event) {
            visit(event.currentTarget.dataset.url)
          }
        }
      `,
      errors: [ { messageId: "params" } ]
    },
    {
      code: "class Item extends Controller { go(event) { visit(event.currentTarget.dataset.url) } }",
      errors: [ { messageId: "params" } ]
    },
    {
      code: dedent`
        class Item extends Controller {
          go(event) {
            visit(event.currentTarget.dataset.url)
            event = this.syntheticEvent
            visit(event.currentTarget.dataset.url)
          }
        }
      `,
      errors: [ { messageId: "params", line: 3 } ]
    },
    {
      code: dedent`
        class Item extends Controller {
          go(event) {
            const button = event.currentTarget
            visit(button.dataset.url)
          }
        }
      `,
      errors: [ { messageId: "params" } ]
    }
  ]
})
