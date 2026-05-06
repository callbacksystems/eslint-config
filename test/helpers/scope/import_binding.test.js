import assert from "node:assert/strict"
import { test } from "node:test"
import { importedNameFrom, importedNameOf } from "#helpers/scope/import_binding"
import { BindingResolver } from "#helpers/scope/binding_resolver"
import { dedent, ParsedCode } from "#support"

test("resolves string-named imports and rejects a namespace used as a named import", () => {
  const parsed = new ParsedCode(dedent`
    import { "data-item" as item } from "widgets"
    import * as widgets from "widgets"

    use(item, widgets)
  `)
  const [ item, widgets ] = parsed.firstNodeOfType("CallExpression").arguments
  const bindings = BindingResolver.for(parsed.sourceCode)

  assert.equal(importedNameFrom(item, { source: "widgets", bindings }), "data-item")
  assert.equal(importedNameFrom(widgets, { source: "widgets", bindings }), null)
  assert.equal(importedNameOf(parsed.firstNodeOfType("ImportNamespaceSpecifier")), null)
})
