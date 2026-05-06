import { createTypeScriptImportResolver } from "eslint-import-resolver-typescript"
import expo from "eslint-plugin-expo"
import globals from "globals"
import { COMPONENT_FILENAME_CASES, DEFAULT_FILES, REACT_FILES, TEST_FILES } from "#constants/files"
import { enableRules } from "#helpers/eslint/config"
import { VirtualModulesResolver } from "#helpers/eslint/virtual_modules_resolver"
import reactBase from "#internal/react_base"

const ROUTE_PREFIX = /^\+/u
// Expo's Metro source extensions, each tried as `.ios`, `.android` and `.native` before the shared file. `.mjs` stays
// out since Node needs it written in ESM imports.
const SOURCE_EXTENSIONS = [ ".ts", ".tsx", ".js", ".jsx", ".json", ".cjs" ]
const PLATFORMS = [ "ios", "android", "native" ]
const RESOLVED_EXTENSIONS = SOURCE_EXTENSIONS.flatMap(extension => [
  ...PLATFORMS.map(platform => `.${platform}${extension}`),
  extension
])

export default [
  { name: "@callbacksystems/react_native/ignores", ignores: [ ".expo/**", ".expo-shared/**" ] },
  ...reactBase,
  {
    name: "@callbacksystems/react_native",
    files: DEFAULT_FILES,
    plugins: { expo },
    languageOptions: {
      globals: {
        ...globals.node,
        // React Native's runtime globals beyond the node set.
        __DEV__: "readonly",
        cancelAnimationFrame: "readonly",
        cancelIdleCallback: "readonly",
        ErrorUtils: "readonly",
        requestAnimationFrame: "readonly",
        requestIdleCallback: "readonly",
        XMLHttpRequest: "readonly"
      }
    },
    settings: {
      "import-x/resolver-next": [
        new VirtualModulesResolver(),
        createTypeScriptImportResolver({ extensions: RESOLVED_EXTENSIONS })
      ]
    },
    rules: {
      ...enableRules([
        "expo/no-dynamic-env-var",
        "expo/no-env-var-destructuring",
        "expo/prefer-box-shadow",
        "expo/use-dom-exports"
      ]),
      // HTML-specific React rule that does not apply to native views.
      "react/no-unknown-property": "off",
      // No browserslist target describes Hermes, so the rule measures polyfills against whatever Node runs ESLint.
      "unicorn/no-unnecessary-polyfills": "off",
      // Expo Router reserves the `+` prefix (`+not-found`), and its other conventions already read as snake case.
      "unicorn/filename-case": [ "error", { case: "snakeCase", ignore: [ ROUTE_PREFIX ] } ]
    }
  },
  {
    name: "@callbacksystems/react_native/components",
    files: REACT_FILES,
    rules: { "unicorn/filename-case": [ "error", { cases: COMPONENT_FILENAME_CASES, ignore: [ ROUTE_PREFIX ] } ] }
  },
  {
    // Expo Router reads `unstable_settings` by name from a layout, next to the component it also looks up.
    name: "@callbacksystems/react_native/layouts",
    files: [ "src/app/**/_layout.{js,jsx}" ],
    rules: {
      camelcase: [ "error", { properties: "never", ignoreDestructuring: true, allow: [ "unstable_settings" ] } ],
      "callbacksystems/no-mixed-exports": "off"
    }
  },
  {
    // Expo generates a local native module as a kebab-case directory, its files included.
    name: "@callbacksystems/react_native/modules",
    files: [ "modules/**/*.{cjs,js,jsx,mjs}" ],
    rules: { "unicorn/filename-case": [ "error", { cases: { kebabCase: true, snakeCase: true } } ] }
  },
  {
    // Expo ships its own Jest preset, so the test runner is known here.
    name: "@callbacksystems/react_native/tests",
    files: TEST_FILES,
    languageOptions: { globals: globals.jest }
  }
]
