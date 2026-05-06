// The Rails JavaScript entry point imports modules. Startup behavior lives in initializers.

import { javascriptPathOf } from "#helpers/rails/javascript_path"
import { reportProblems } from "#helpers/eslint/report"

const DIRECTORIES = new Set([ "channels", "constants", "controllers", "helpers", "initializers", "lib", "models" ])

export default {
  meta: {
    type: "suggestion",
    docs: { description: "Enforce the Rails JavaScript directory layout and an imports-only entry point" },
    schema: [],
    messages: {
      directory: "Place this file under channels, constants, controllers, helpers, initializers, lib or models.",
      duplicateEntry: "Reserve application.js for app/javascript/application.js. Put startup code under initializers.",
      entryStatement: "Move this statement to an initializer. application.js only imports modules."
    }
  },
  create(context) {
    const file = javascriptPathOf(context.physicalFilename)
    return file ? { Program: (node) => reportProblems(context, new JavaScriptLayout(node, file)) } : {}
  }
}

class JavaScriptLayout {
  #node
  #file

  constructor(node, file) {
    this.#node = node
    this.#file = file
  }

  get problems() {
    if (this.#file === "application.js") return this.#entryStatements
    if (this.#file.endsWith("/application.js")) return [ { node: this.#node, messageId: "duplicateEntry" } ]

    return this.#isInAllowedDirectory ? [] : [ { node: this.#node, messageId: "directory" } ]
  }

  get #entryStatements() {
    return this.#node.body.filter((statement) => statement.type !== "ImportDeclaration")
      .map((node) => ({ node, messageId: "entryStatement" }))
  }

  get #isInAllowedDirectory() {
    const [ directory, child ] = this.#file.split("/", 2)
    return Boolean(child) && DIRECTORIES.has(directory)
  }
}
