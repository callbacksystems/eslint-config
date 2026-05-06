import { STIMULUS_NAME_GROUPS } from "#constants/member_groups"
import { TEST_FILES } from "#constants/files"
import { enableRules } from "#helpers/eslint/config"
import callbacksystems from "#rules"

export default [
  {
    name: "@callbacksystems/stimulus",
    plugins: { callbacksystems },
    rules: {
      ...enableRules([
        "callbacksystems/stimulus/action-naming",
        "callbacksystems/stimulus/controller-shape",
        "callbacksystems/stimulus/no-imperative-event-listener",
        "callbacksystems/stimulus/no-instance-state-assignment",
        "callbacksystems/stimulus/no-manual-static-attribute-query",
        "callbacksystems/stimulus/prefer-action-options",
        "callbacksystems/stimulus/prefer-action-params",
        "callbacksystems/stimulus/prefer-outlets",
        "callbacksystems/stimulus/prefer-dispatch",
        "callbacksystems/stimulus/static-config-keys-camelcase",
        "callbacksystems/stimulus/use-has-target-getter"
      ]),
      "callbacksystems/step-down-methods": [ "error", { nameGroups: STIMULUS_NAME_GROUPS } ]
    }
  },
  {
    // The application entry point can expose `window.Stimulus` for debugging.
    name: "@callbacksystems/stimulus/application",
    files: [ "**/controllers/application.js" ],
    rules: { "@stylistic/no-multi-spaces": "off", "unicorn/no-global-object-property-assignment": "off" }
  },
  {
    name: "@callbacksystems/stimulus/controller-modules",
    files: [ "**/controllers/**/*.{cjs,js,jsx,mjs}" ],
    ignores: TEST_FILES,
    rules: enableRules([ "callbacksystems/stimulus/controller-module" ])
  },
  {
    // Only a controller keeps its getters below its actions, and the file name is what registers one as a controller.
    // The generator writes `connect() {\n  }` with the brace on its own line, and that stays as generated.
    name: "@callbacksystems/stimulus/controllers",
    files: [ "**/*_controller.js" ],
    plugins: { callbacksystems },
    rules: {
      "callbacksystems/step-down-methods": [ "error", { nameGroups: STIMULUS_NAME_GROUPS, separateAccessors: true } ],
      "unicorn/empty-brace-spaces": "off"
    }
  }
]
