import rule from "#rules/rails/prefer_server_generated_paths"
import { dedent, tester } from "#support"

const INTERPOLATION = "${"
const BACKTICK = "`"
const FILENAME = "app/javascript/controllers/item_controller.js"

tester.run("rails/prefer-server-generated-paths", rule, {
  valid: [
    { filename: FILENAME, code: `fetch(${BACKTICK}${INTERPOLATION}routes[key]}/new${BACKTICK})` },
    { filename: FILENAME, code: 'const widget = { frameTarget: {} }; widget.frameTarget.src = "/metadata/item"' },
    {
      filename: FILENAME,
      code: 'const widget = { frameTarget: {}, open() { this.frameTarget.src = "/metadata/item" } }; widget.open()'
    },
    { filename: FILENAME, code: String.raw`fetch("/\t/other.test/asset")` },
    { filename: FILENAME, code: 'Turbo.visit = () => {}; Turbo.visit("/messages")' },
    { filename: FILENAME, code: 'window.Turbo.visit = () => {}; Turbo.visit("/messages")' },
    {
      filename: FILENAME,
      code: dedent`
        const url = urgent ? new URL("/urgent", location.origin) : new URL("/messages", location)
        url.hostname = "api.example"
        fetch(url.href)
      `
    },
    { filename: FILENAME, code: 'const urgent = false; fetch(urgent ? "/unused" : generatedPath)' },
    { filename: FILENAME, code: 'let frame = this.frameTarget; frame = this.modalTarget; frame.src = "/messages"' },
    { filename: FILENAME, code: 'let base = this.messagesPathValue; base = this.cdnUrlValue; fetch(base + "/new")' },
    {
      filename: FILENAME,
      code: 'Object.defineProperty(window.navigator, "serviceWorker", { value: fake }); '
        + 'navigator.serviceWorker.register("/worker")'
    },
    {
      filename: FILENAME,
      code: 'navigator.serviceWorker.register = fakeRegister; window.navigator.serviceWorker.register("/worker")'
    },
    { filename: FILENAME, code: `const slash = "/"; fetch(\`${INTERPOLATION}slash}${INTERPOLATION}slash}cdn.test\`)` },
    { filename: FILENAME, code: `const host = "/cdn.example.com"; fetch(\`/${INTERPOLATION}host}/items\`)` },
    { filename: FILENAME, code: `const prefix = ""; fetch(\`/${INTERPOLATION}prefix}/cdn.example.com/items\`)` },
    { filename: FILENAME, code: 'fetch("//cdn.example.com/items")' },
    { filename: FILENAME, code: String.raw`fetch("/\\cdn.example.com/items")` },
    {
      filename: FILENAME,
      code: 'let url; url = new URL("/items", location.origin); url.hostname = "api.example"; fetch(url)'
    },
    {
      filename: FILENAME,
      code: dedent`
        function request(url) {
          url.hostname = "api.example"
          fetch(url)
        }

        request(new URL("/items", location.origin))
      `
    },
    {
      filename: FILENAME,
      code: 'const url = new URL("/items", location.origin); url.hostname = "api.example"; fetch(url)'
    },
    {
      filename: FILENAME,
      code: 'const url = new URL("/items", location.origin); url.hostname = "api.example"; fetch(url.href)'
    },
    { filename: FILENAME, code: 'const url = "/items"; fetch(url.href)' },
    {
      filename: FILENAME,
      code: dedent`
        const url = new URL("/items", location.origin)
        const requestUrl = url
        requestUrl.href = "https://api.example/items"
        fetch(url)
      `
    },
    { filename: FILENAME, code: 'function load(fetch) { const request = fetch; request("/items") }' },
    { filename: FILENAME, code: 'window.fetch = mockedFetch; const request = window.fetch; request("/items")' },
    { filename: FILENAME, code: 'fetch(new URL("/items", "https://example.com"))' },
    { filename: FILENAME, code: "fetch(new URL(this.itemsPathValue, location.origin))" },
    { filename: FILENAME, code: 'function load(URL) { fetch(new URL("/items", location.origin)) }' },
    { filename: FILENAME, code: 'function load(location) { fetch(new URL("/items", location.origin)) }' },
    { filename: FILENAME, code: 'fetch("https://example.com/items")' },
    { filename: FILENAME, code: 'fetch("/" + "/example.com/items")' },
    { filename: FILENAME, code: 'fetch("/" + ("/" + host) + "/items")' },
    { filename: FILENAME, code: 'fetch("/" + path)' },
    { filename: FILENAME, code: `const icon = \`${INTERPOLATION}this.cdnUrlValue}/icons/check.svg\`` },
    { filename: FILENAME, code: `fetch(\`${INTERPOLATION}this.cdnUrlValue}/icons/check.svg\`)` },
    { filename: FILENAME, code: `render(\`${INTERPOLATION}this.iconPathValue}/check.svg\`)` },
    { filename: FILENAME, code: "fetch(this.itemsUrlValue)" },
    { filename: FILENAME, code: 'import { visit } from "./other.js"\nvisit("/items")' },
    { filename: FILENAME, code: 'import * as Request from "./request.js"\nRequest.get("/items")' },
    { filename: FILENAME, code: 'import { FetchRequest } from "./other.js"\nnew FetchRequest("get", "/items")' },
    { filename: FILENAME, code: 'fetch(this.cdnUrlValue + "/icons/check.svg")' },
    { filename: FILENAME, code: 'function load(fetch) { fetch("/items") }' },
    { filename: FILENAME, code: 'function load(window) { window.fetch("/items") }' },
    { filename: FILENAME, code: 'window.fetch = mockedFetch; globalThis.fetch("/items")' },
    {
      filename: FILENAME,
      code: 'fetch = mockedFetch; window.fetch("/items")',
      languageOptions: { globals: { fetch: "writable" } }
    },
    { filename: FILENAME, code: 'if (testMode) { fetch = mockedFetch } window.fetch("/items")' },
    { filename: FILENAME, code: '[window.fetch("/items").result] = (fetch = mockedFetch, [])' },
    { filename: "test/items.js", code: 'fetch("/items")' }
  ],
  invalid: [
    {
      filename: FILENAME,
      code: 'fetch(active ? new URL("/messages", location.origin) : generatedPath)',
      errors: [ { messageId: "path" } ]
    },
    {
      filename: FILENAME,
      code: 'fetch("/école"); fetch("/.well-known/change-password")',
      errors: [ { messageId: "path" }, { messageId: "path" } ]
    },
    {
      filename: FILENAME,
      code: dedent`
        const first = urgent ? new URL("/urgent", location) : new URL("/messages", location)
        const second = active ? new URL("/active", location) : new URL("/drafts", location)
        second.hostname = "api.example"
        fetch(first.href)
        fetch(second.href)
      `,
      errors: [ { messageId: "path", line: 1 }, { messageId: "path", line: 1 } ]
    },
    {
      filename: FILENAME,
      code: 'const url = urgent ? new URL("/urgent", location) : new URL("/messages", location); fetch(url.href)',
      errors: [ { messageId: "path" }, { messageId: "path" } ]
    },
    {
      filename: FILENAME,
      code: 'const path = urgent ? "/urgent" : "/messages"; fetch(path)',
      errors: [ { messageId: "path" }, { messageId: "path" } ]
    },
    { filename: FILENAME, code: 'fetch(true ? "/messages" : "/unused")', errors: [ { messageId: "path" } ] },
    {
      filename: FILENAME,
      code: 'class Item extends Controller { open() { const frame = this.frameTarget; frame.src = "/messages" } }',
      errors: [ { messageId: "path" } ]
    },
    {
      filename: FILENAME,
      code: 'const base = this.messagesPathValue; fetch(base + "/new")',
      errors: [ { messageId: "path" } ]
    },
    {
      filename: FILENAME,
      code: `const base = this.messagesPathValue; fetch(\`${INTERPOLATION}base}/new\`)`,
      errors: [ { messageId: "path" } ]
    },
    {
      filename: FILENAME,
      code: 'window.navigator.serviceWorker.register("/worker")',
      errors: [ { messageId: "path" } ]
    },
    {
      filename: FILENAME,
      code: 'const { serviceWorker } = self.navigator; serviceWorker.register("/worker")',
      errors: [ { messageId: "path" } ]
    },
    { filename: FILENAME, code: '(path => fetch(path))("/items")', errors: [ { messageId: "path" } ] },
    { filename: FILENAME, code: '(function (path) { fetch(path) })("/items")', errors: [ { messageId: "path" } ] },
    {
      filename: FILENAME,
      code: `const resource = "items"; fetch(\`/${INTERPOLATION}resource}/recent\`)`,
      errors: [ { messageId: "path" } ]
    },
    { filename: FILENAME, code: 'fetch("/?page=2")', errors: [ { messageId: "path" } ] },
    { filename: FILENAME, code: 'fetch("/%C3%A1rea")', errors: [ { messageId: "path" } ] },
    {
      filename: FILENAME,
      code: dedent`
        const url = new URL("/items", location.origin)
        url.searchParams.set("q", query)
        fetch(url.href)
      `,
      errors: [ { messageId: "path", line: 1 } ]
    },
    {
      filename: FILENAME,
      code: dedent`
        const url = new URL("/items", location.origin)
        const address = url["href"]
        url.hostname = "api.example"
        fetch(address)
      `,
      errors: [ { messageId: "path", line: 1 } ]
    },
    {
      filename: FILENAME,
      code: 'let url; url = new URL("/items", location.origin); fetch(url)',
      errors: [ { messageId: "path" } ]
    },
    {
      filename: FILENAME,
      code: 'function request(url) { fetch(url) } request(new URL("/items", location.origin))',
      errors: [ { messageId: "path" } ]
    },
    {
      filename: FILENAME,
      code: 'const url = new URL("/items", location.origin); fetch(url); fetch(url)',
      errors: [ { messageId: "path" } ]
    },
    {
      filename: FILENAME,
      code: 'const url = new URL("/items", location.origin); url.search = "?q=books"; fetch(url)',
      errors: [ { messageId: "path" } ]
    },
    {
      filename: FILENAME,
      code: 'const url = new URL("/items", location.origin); fetch(url); url.hostname = "api.example"',
      errors: [ { messageId: "path" } ]
    },
    { filename: FILENAME, code: 'const request = window.fetch; request("/items")', errors: [ { messageId: "path" } ] },
    {
      filename: FILENAME,
      code: 'const request = window.fetch; window.fetch = mockedFetch; request("/items")',
      errors: [ { messageId: "path" } ]
    },
    { filename: FILENAME, code: 'fetch(new URL("/items", window.location.href))', errors: [ { messageId: "path" } ] },
    {
      filename: FILENAME,
      code: dedent`
        const url = new URL("/items", location.origin)
        url.searchParams.set("q", query)
        fetch(url)
      `,
      errors: [ { messageId: "path", line: 1 } ]
    },
    {
      filename: FILENAME,
      code: 'const path = "/items"; fetch(new globalThis.URL(path, location))',
      errors: [ { messageId: "path" } ]
    },
    { filename: FILENAME, code: 'fetch("/items")', errors: [ { messageId: "path" } ] },
    { filename: FILENAME, code: 'fetch("/" + "items")', errors: [ { messageId: "path" } ] },
    { filename: FILENAME, code: 'fetch("/" + "")', errors: [ { messageId: "path" } ] },
    { filename: FILENAME, code: 'fetch("/" + ("items/" + id))', errors: [ { messageId: "path" } ] },
    { filename: FILENAME, code: 'fetch(this.itemsPathValue + ("/" + "new"))', errors: [ { messageId: "path" } ] },
    { filename: FILENAME, code: 'window.fetch("/items")', errors: [ { messageId: "path" } ] },
    {
      filename: FILENAME,
      code: 'window.fetch("/items"); if (testMode) { fetch = mockedFetch }',
      errors: [ { messageId: "path" } ]
    },
    {
      filename: FILENAME,
      code: 'window.fetch("/items"); if (testMode) { fetch = mockedFetch }',
      languageOptions: { globals: { fetch: "writable" } },
      errors: [ { messageId: "path" } ]
    },
    { filename: FILENAME, code: 'globalThis.fetch("/items")', errors: [ { messageId: "path" } ] },
    { filename: FILENAME, code: 'self.fetch("/items")', errors: [ { messageId: "path" } ] },
    {
      filename: FILENAME,
      code: 'let fetch = mockedFetch; fetch = anotherMock; window.fetch("/items")',
      languageOptions: { sourceType: "script" },
      errors: [ { messageId: "path" } ]
    },
    {
      filename: FILENAME,
      code: 'import * as Request from "@rails/request.js"\nRequest.get("/items")',
      errors: [ { messageId: "path" } ]
    },
    {
      filename: FILENAME,
      code: 'import { FetchRequest as Request } from "@rails/request.js"\nawait new Request("get", "/items").perform()',
      errors: [ { messageId: "path" } ]
    },
    { filename: FILENAME, code: 'fetch(this.itemsPathValue + "/new")', errors: [ { messageId: "path" } ] },
    { filename: FILENAME, code: 'fetch(this.itemsPathValue + "/new/" + id)', errors: [ { messageId: "path" } ] },
    { filename: FILENAME, code: 'fetch(this.itemsPathValue + ("/new/" + id))', errors: [ { messageId: "path" } ] },
    { filename: FILENAME, code: 'fetch("/items/" + id)', errors: [ { messageId: "path" } ] },
    { filename: FILENAME, code: 'Turbo.visit("/")', errors: [ { messageId: "path" } ] },
    {
      filename: FILENAME,
      code: 'import { Turbo } from "@hotwired/turbo-rails"\nTurbo.visit("/items")',
      errors: [ { messageId: "path" } ]
    },
    {
      filename: FILENAME,
      code: 'import { visit as navigate } from "@hotwired/turbo"\nnavigate("/items")',
      errors: [ { messageId: "path" } ]
    },
    { filename: FILENAME, code: 'navigator.serviceWorker.register("/worker")', errors: [ { messageId: "path" } ] },
    {
      filename: FILENAME,
      code: 'class Item extends Controller { open() { this.frameTarget.src = "/items/new" } }',
      errors: [ { messageId: "path" } ]
    },
    {
      filename: FILENAME,
      code: dedent`
        class Item extends Controller {
          open(event) {
            const button = event.currentTarget
            this.#show(${BACKTICK}${INTERPOLATION}button.dataset.itemPath}/new${BACKTICK})
          }

          #show(path) {
            this.frameTarget.src = path
          }
        }
      `,
      errors: [ { messageId: "path" } ]
    }
  ]
})
