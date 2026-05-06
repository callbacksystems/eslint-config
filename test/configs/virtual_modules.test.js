import assert from "node:assert/strict"
import { test } from "node:test"
import { fileURLToPath } from "node:url"
import { VirtualModulesResolver } from "#helpers/eslint/virtual_modules_resolver"
import { lintFixture } from "#support"

test("sibling source folders reuse a project root discovered by the resolver", () => {
  const resolver = new VirtualModulesResolver()
  const fixtures = [
    new URL("virtual_modules.test.js", import.meta.url), new URL("../support/index.js", import.meta.url)
  ]
  fixtures.map(fileURLToPath).forEach((source) => {
    assert.deepEqual(resolver.resolve("astro:content", source), { found: true, path: null })
  })
})

// The fixture climbs to this repository's own manifest, where `astro` is the devDependency the resolver reads.
test("a virtual module resolves through the whole pipeline", async () => {
  const { ruleIds } = await lintFixture({ subdir: "virtual_modules", file: "resolved.js" })
  assert.ok(!ruleIds.has("import-x/no-unresolved"), "`astro:` and `virtual:` come from a dependency of this project")
})

test("a scheme sorts with the builtins rather than the packages", async () => {
  const { ruleIds } = await lintFixture({ subdir: "virtual_modules", file: "misplaced.js" })
  assert.ok(ruleIds.has("import-x/order"), "`astro:content` must lead `eslint`")
})
