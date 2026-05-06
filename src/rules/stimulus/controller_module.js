// Controller modules export a single Stimulus class and may declare private functions after it.
// The reserved entry points only wire up controllers.

import path from "node:path"
import { importBindingOf, importedNameFrom, importedNameOf } from "#helpers/scope/import_binding"
import { canBeStimulusController, isStimulusControllerIdentifier, stimulusBindingsFor } from "#helpers/classes/stimulus"
import { isClassNode } from "#helpers/syntax/classes"
import { reportProblems } from "#helpers/eslint/report"
import { resolvedPublicMemberNameOf } from "#helpers/classes/resolved_member_key"
import { stableExpressionFor } from "#helpers/flow/stable_expression"
import { staticStringValueOf } from "#helpers/syntax/literals"

const BOOTSTRAP_FILES = new Set([ "application.js", "index.js" ])
const STIMULUS = "@hotwired/stimulus"
const WEBPACK_HELPERS = "@hotwired/stimulus-webpack-helpers"
const APPLICATION_MODULE = /(?:^|\/)(?:application|stimulus)(?:\.js)?$/u
const LOADER_FUNCTIONS = new Set([ "eagerLoadControllersFrom", "lazyLoadControllersFrom" ])
const REGISTRATION_METHODS = new Set([ "load", "registerActionOption" ])

export default {
  meta: {
    type: "suggestion",
    docs: { description: "Require Stimulus controller exports and reserve bootstrap files for registration" },
    schema: [],
    messages: {
      filename: "Name Stimulus controller files *_controller.js and put other modules outside controllers.",
      export: "Default-export a class that extends the Stimulus Controller here.",
      statement: "Keep only imports, the default-exported controller, and private function declarations after it.",
      bootstrap: "Keep only Stimulus setup and registration here. Move unrelated code outside controllers."
    }
  },
  create(context) {
    const bindings = stimulusBindingsFor(context)
    const filename = context.physicalFilename
    return { Program: (node) => reportProblems(context, new ControllerModule(node, { bindings, filename })) }
  }
}

class ControllerModule {
  #node
  #filename
  #bindings

  constructor(node, { bindings, filename }) {
    this.#node = node
    this.#filename = filename
    this.#bindings = bindings
  }

  get problems() {
    if (this.#isBootstrapFile) return this.#bootstrapProblems

    return this.#filename.endsWith("_controller.js")
      ? this.#controllerProblems
      : [ { node: this.#node, messageId: "filename" } ]
  }

  get #isBootstrapFile() {
    return BOOTSTRAP_FILES.has(path.basename(this.#filename))
      && path.basename(path.dirname(this.#filename)) === "controllers"
  }

  get #bootstrapProblems() {
    const statements = this.#statements
    const bootstrap = new StimulusBootstrap(statements, this.#bindings)
    return statements.filter((statement) => !bootstrap.includes(statement))
      .map((node) => ({ node, messageId: "bootstrap" }))
  }

  get #statements() {
    return this.#node.body.filter((statement) => statement.type !== "ImportDeclaration")
  }

  get #controllerProblems() {
    const exported = this.#node.body.find((statement) => statement.type === "ExportDefaultDeclaration")
    const controller = this.#isControllerExport(exported) ? exported : null
    const extra = this.#statements.filter((statement) => statement !== exported
      && !(controller && statement.type === "FunctionDeclaration" && statement.range[0] >= controller.range[1]))
      .map((node) => ({ node, messageId: "statement" }))
    return controller
      ? extra
      : [ { node: exported ?? this.#node, messageId: "export" }, ...extra ]
  }

  #isControllerExport(statement) {
    const declaration = statement?.declaration
    return isClassNode(declaration) && canBeStimulusController(declaration, this.#bindings)
  }
}

class StimulusBootstrap {
  #application
  #bindings
  #webpack

  constructor(statements, bindings) {
    this.#bindings = bindings
    this.#application = new StimulusApplication(statements, bindings)
    this.#webpack = new WebpackControllerLoads(statements, { bindings, application: this.#application })
  }

  includes(statement) {
    switch (statement.type) {
      case "VariableDeclaration": return this.#createsApplication(statement) || this.#webpack.includes(statement)
      case "ExportNamedDeclaration": return this.#exportsApplication(statement)
      case "ExportDefaultDeclaration": return this.#application.matches(statement.declaration)
      case "ExpressionStatement": return this.#includesExpression(statement.expression)
      default: return false
    }
  }

  #createsApplication(declaration) {
    return declaration.kind === "const" && declaration.declarations.every((item) => this.#createsApplicationAt(item))
  }

  #createsApplicationAt(declarator) {
    return declarator.id.type === "Identifier" && this.#application.createsAt(declarator.init)
  }

  #exportsApplication(statement) {
    if (statement.source) return false
    if (statement.declaration) {
      return statement.declaration.type === "VariableDeclaration" && this.#createsApplication(statement.declaration)
    }
    return statement.specifiers.every((specifier) => this.#application.matches(specifier.local))
  }

  #includesExpression(node) {
    return new BootstrapExpression(node, { application: this.#application, bindings: this.#bindings }).isPresent
  }
}

class StimulusApplication {
  #bindings
  #exposures

  constructor(statements, bindings) {
    this.#bindings = bindings
    this.#exposures = new WindowStimulusExposure(statements, bindings)
  }

  matches(node) {
    return this.#matchesLocal(node) || this.#matchesLocal(this.#exposures.valueAt(node))
  }

  isWindowProperty(node) {
    return this.#exposures.isProperty(node)
  }

  createsAt(node) {
    return this.#isConstruction(node) || (node?.type === "CallExpression" && this.#isApplicationStart(node.callee))
  }

  startsInstanceAt(callee) {
    return this.#isStartAccess(callee) && this.#isConstruction(stableExpressionFor(callee.object, this.#bindings))
  }

  #matchesLocal(node) {
    return this.#isImportedApplication(node) || this.createsAt(stableExpressionFor(node, this.#bindings))
  }

  #isImportedApplication(node) {
    const definition = importBindingOf(node, this.#bindings)
    if (definition) {
      const name = importedNameOf(definition.node)
      const source = definition.parent.source.value
      return name === "application" || (Boolean(name) && source !== STIMULUS && APPLICATION_MODULE.test(source))
    } else {
      return false
    }
  }

  #isConstruction(node) {
    return node?.type === "NewExpression" && this.#isApplicationClass(node.callee)
  }

  #isApplicationClass(node) {
    return importedNameFrom(node, { source: STIMULUS, bindings: this.#bindings }) === "Application"
  }

  #isApplicationStart(callee) {
    return this.#isStartAccess(callee) && this.#isApplicationClass(callee.object)
  }

  #isStartAccess(callee) {
    return callee.type === "MemberExpression" && resolvedPublicMemberNameOf(callee, this.#bindings) === "start"
  }
}

class WindowStimulusExposure {
  #assignments
  #bindings

  constructor(statements, bindings) {
    this.#bindings = bindings
    this.#assignments = statements.flatMap((statement) => this.#windowAssignmentIn(statement))
  }

  valueAt(node) {
    if (this.#readsExposedApplication(node)) {
      const assignment = this.#assignments.findLast((candidate) => candidate.range[1] <= node.range[0])
      return assignment?.operator === "=" ? assignment.right : null
    } else {
      return null
    }
  }

  isProperty(node) {
    return node.type === "MemberExpression" && resolvedPublicMemberNameOf(node, this.#bindings) === "Stimulus"
      && node.object.type === "Identifier" && node.object.name === "window"
      && this.#bindings.isUnmodifiedGlobal(node.object)
  }

  #windowAssignmentIn(statement) {
    const { expression } = statement
    return expression?.type === "AssignmentExpression" && this.isProperty(expression.left) ? [ expression ] : []
  }

  #readsExposedApplication(node) {
    return this.isProperty(node) || (node.type === "Identifier" && node.name === "Stimulus"
      && this.#bindings.isUnmodifiedGlobal(node))
  }
}

class WebpackControllerLoads {
  #application
  #bindings
  #contexts = new Set()

  constructor(statements, { application, bindings }) {
    this.#application = application
    this.#bindings = bindings
    statements.forEach((statement) => this.#record(statement))
  }

  includes(declaration) {
    return declaration.kind === "const" && declaration.declarations.every(({ id, init }) =>
      id.type === "Identifier" && this.#contexts.has(init))
  }

  #record(statement) {
    if (statement.type === "ExpressionStatement" && this.#isLoadCall(statement.expression)) {
      statement.expression.arguments.forEach((argument) => this.#recordContextOf(argument))
    }
  }

  #isLoadCall(call) {
    if (call.type !== "CallExpression" || call.callee.type !== "MemberExpression") return false

    return resolvedPublicMemberNameOf(call.callee, this.#bindings) === "load"
      && this.#application.matches(call.callee.object)
  }

  #recordContextOf(definitions) {
    if (definitions.type === "CallExpression"
      && importedNameFrom(definitions.callee, { source: WEBPACK_HELPERS, bindings: this.#bindings })
      === "definitionsFromContext") {
      const context = stableExpressionFor(definitions.arguments[0], this.#bindings)
      if (this.#isRequireContext(context)) this.#contexts.add(context)
    }
  }

  #isRequireContext(call) {
    if (call?.type !== "CallExpression" || call.callee.type !== "MemberExpression") return false

    const { object } = call.callee
    return resolvedPublicMemberNameOf(call.callee, this.#bindings) === "context"
      && object.type === "Identifier" && object.name === "require" && this.#bindings.isUnmodifiedGlobal(object)
  }
}

class BootstrapExpression {
  #node
  #application
  #bindings

  constructor(node, { application, bindings }) {
    this.#node = node
    this.#application = application
    this.#bindings = bindings
  }

  get isPresent() {
    if (this.#isInstanceStart) return true

    return this.#node.type === "CallExpression"
      ? this.#isLoaderCall || this.#isRegistrationCall
      : this.#node.type === "AssignmentExpression" && this.#isApplicationSetting
  }

  get #isInstanceStart() {
    const call = this.#node.type === "AwaitExpression" ? this.#node.argument : this.#node
    return call.type === "CallExpression" && this.#application.startsInstanceAt(call.callee)
  }

  get #isLoaderCall() {
    return LOADER_FUNCTIONS.has(importedNameFrom(this.#node.callee, {
      source: "@hotwired/stimulus-loading", bindings: this.#bindings
    }))
  }

  get #isRegistrationCall() {
    const { callee } = this.#node
    if (callee.type !== "MemberExpression" || !this.#application.matches(callee.object)) return false

    const name = resolvedPublicMemberNameOf(callee, this.#bindings)
    return REGISTRATION_METHODS.has(name) || (name === "register" && this.#hasRegistrationArguments)
  }

  get #hasRegistrationArguments() {
    const [ identifier, controller ] = this.#node.arguments
    return isStimulusControllerIdentifier(staticStringValueOf(identifier))
      && Boolean(importBindingOf(controller, this.#bindings))
  }

  get #isApplicationSetting() {
    return this.#node.operator === "=" && this.#node.left.type === "MemberExpression"
      && (this.#isDebugSetting || this.#exposesApplication)
  }

  get #isDebugSetting() {
    return resolvedPublicMemberNameOf(this.#node.left, this.#bindings) === "debug"
      && this.#application.matches(this.#node.left.object)
  }

  get #exposesApplication() {
    return this.#application.isWindowProperty(this.#node.left) && this.#application.matches(this.#node.right)
  }
}
