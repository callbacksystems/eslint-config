import { isBuiltin } from "node:module"
import path from "node:path"
import { Minimatch } from "minimatch"
import { BindingResolver } from "#helpers/scope/binding_resolver"
import { classElementHolding, isClassNode, isLexicalThisOf, superclassOf } from "#helpers/syntax/classes"
import { importBindingOf, importedNameFrom } from "#helpers/scope/import_binding"
import { resolvedMemberKeyOf } from "#helpers/classes/resolved_member_key"
import { staticStringValueOf } from "#helpers/syntax/literals"
import { NearestAncestor } from "#helpers/syntax/nearest_ancestor"
import { TEST_FILES } from "#constants/files"

const CONFIG_KEYS = new Set([ "targets", "classes", "values", "outlets" ])
const IDENTIFIER_PART = "[a-z0-9]+(?:-[a-z0-9]+)*"
const STIMULUS_CONTROLLER_IDENTIFIER = new RegExp(`^${IDENTIFIER_PART}(?:--${IDENTIFIER_PART})*$`, "u")
const enclosingControllers = new NearestAncestor((node) => isStimulusController(node))
const controllerAncestorsByBindings = new WeakMap()
const ancestryByClass = new WeakMap()
const controllerModules = new WeakMap()
const controllerFiles = new Minimatch("**/controllers/**/*_controller.js", { dot: true }).makeRe()
const testFiles = TEST_FILES.map((pattern) => new Minimatch(pattern, { dot: true }).makeRe())
const STIMULUS = "@hotwired/stimulus"

export function isStimulusController(classNode, bindings) {
  return isClassNode(classNode) && new StimulusAncestry(classNode, bindings).isController
}

export function stimulusBindingsFor(context) {
  return new StimulusSource(context).bindings
}

export function canBeStimulusController(classNode, bindings) {
  return new StimulusAncestry(classNode, bindings).canBeController
}

export function enclosingStimulusController(node, bindings) {
  if (bindings) {
    if (!controllerAncestorsByBindings.has(bindings)) {
      controllerAncestorsByBindings.set(bindings,
        new NearestAncestor((candidate) => isStimulusController(candidate, bindings)))
    }
    return controllerAncestorsByBindings.get(bindings).above(node)
  } else {
    return enclosingControllers.above(node)
  }
}

export function isControllerInstanceThis(node, controller = enclosingStimulusController(node)) {
  return node?.type === "ThisExpression" && isControllerInstanceContext(node, controller)
}

export function isControllerInstanceContext(node, controller = enclosingStimulusController(node)) {
  return Boolean(node) && Boolean(controller) && new ControllerContext(node, controller).isInstance
}

export function isStimulusControllerIdentifier(name) {
  return typeof name === "string" && STIMULUS_CONTROLLER_IDENTIFIER.test(name)
}

export function stimulusPropertyStemOf(identifier) {
  return identifier.replaceAll("--", "-").replaceAll(/-([a-z0-9])/gu, (_, character) => character.toUpperCase())
}

export function stimulusControllerConfigOf(classBody, bindings) {
  return new StimulusControllerConfig(classBody, bindings)
}

class StimulusAncestry {
  #classNode
  #bindings

  constructor(classNode, bindings) {
    this.#classNode = classNode
    this.#bindings = bindings
  }

  get isController() {
    switch (this.#origin) {
      case "stimulus":
      case "global": return true
      case "external": return this.#isControllerModuleExport
      default: return false
    }
  }

  get canBeController() {
    return this.#origin === "stimulus" || this.#origin === "external"
  }

  get #origin() {
    if (this.#bindings) {
      if (!ancestryByClass.has(this.#classNode)) ancestryByClass.set(this.#classNode, this.#inheritanceOrigin)
      return ancestryByClass.get(this.#classNode)
    } else {
      return new StimulusSuperclass(this.#classNode.superClass).origin
    }
  }

  get #inheritanceOrigin() {
    const seen = new Set()
    let current = this.#classNode
    while (current && !seen.has(current)) {
      const { origin } = new StimulusSuperclass(current.superClass, this.#bindings)
      if (origin) return origin

      seen.add(current)
      current = superclassOf(current, this.#bindings)
    }
    return null
  }

  get #isControllerModuleExport() {
    return controllerModules.get(this.#bindings) === true && this.#classNode.parent?.type === "ExportDefaultDeclaration"
  }
}

class StimulusSuperclass {
  #node
  #bindings

  constructor(node, bindings) {
    this.#node = node
    this.#bindings = bindings
  }

  get origin() {
    if (this.#isImported) return "stimulus"
    if (this.#hasExternalBase) return "external"
    return this.#hasGlobalControllerName ? "global" : null
  }

  get #isImported() {
    return Boolean(this.#bindings)
      && importedNameFrom(this.#node, { source: STIMULUS, bindings: this.#bindings }) === "Controller"
  }

  get #hasExternalBase() {
    const definition = this.#bindings ? importBindingOf(this.#node, this.#bindings) : null
    if (!definition || definition.node.type === "ImportNamespaceSpecifier") return false

    const source = definition.parent.source.value
    return source !== STIMULUS && !isBuiltin(source)
  }

  get #hasGlobalControllerName() {
    return this.#node?.type === "Identifier" && this.#node.name === "Controller"
      && !this.#bindings?.variableFor(this.#node)?.defs.length
  }
}

class StimulusSource {
  #context

  constructor(context) {
    this.#context = context
    this.bindings = BindingResolver.for(context.sourceCode)
    if (!controllerModules.has(this.bindings)) {
      controllerModules.set(this.bindings, this.#isControllerModule)
    }
  }

  get #isControllerModule() {
    const { cwd, physicalFilename } = this.#context
    const filename = path.relative(cwd, physicalFilename).split(path.sep).join("/")
    return controllerFiles.test(filename) && testFiles.every((pattern) => !pattern.test(filename))
  }
}

class ControllerContext {
  #node
  #controller

  constructor(node, controller) {
    this.#node = node
    this.#controller = controller
  }

  get isInstance() {
    return this.#isInsideInstanceMember(classElementHolding(this.#node, this.#controller))
  }

  #isInsideInstanceMember(member) {
    return Boolean(member) && !member.static && Boolean(member.value)
      && (this.#node === member.value || isLexicalThisOf(this.#node, member.value))
  }
}

class StimulusControllerConfig {
  #classBody
  #bindings
  #cachedEntries

  constructor(classBody, bindings) {
    this.#classBody = classBody
    this.#bindings = bindings
  }

  get entries() {
    return this.#cachedEntries ??= this.#classBody.body
      .map((member) => new StimulusConfigEntry(member, this.#bindings))
      .filter((entry) => entry.isConfig)
  }

  namesIn(name) {
    return this.#entryFor(name)?.names ?? []
  }

  arrayNamesIn(name) {
    return this.#entryFor(name)?.arrayNames ?? []
  }

  objectNamesIn(name) {
    return this.#entryFor(name)?.objectNames ?? []
  }

  #entryFor(name) {
    return this.entries.findLast((entry) => entry.name === name)
  }
}

class StimulusConfigEntry {
  #member
  #bindings
  #cachedKey
  #cachedValue

  constructor(member, bindings) {
    this.#member = member
    this.#bindings = bindings
  }

  get isConfig() {
    return this.#member.type === "PropertyDefinition" && this.#member.static
      && CONFIG_KEYS.has(this.name)
  }

  get name() {
    return this.#key?.name ?? null
  }

  get declarations() {
    return this.#value.declarations
  }

  get names() {
    return this.#value.names
  }

  get arrayNames() {
    return this.#value.arrayNames
  }

  get objectNames() {
    return this.#value.objectNames
  }

  get #key() {
    return this.#cachedKey ??= resolvedMemberKeyOf(this.#member, this.#bindings)
  }

  get #value() {
    return this.#cachedValue ??= new StimulusConfigValue(this.#member.value, this.#bindings)
  }
}

class StimulusConfigValue {
  #node
  #bindings
  #cachedArrayDeclarations
  #cachedObjectDeclarations
  #cachedObjectNames

  constructor(node, bindings) {
    this.#node = node
    this.#bindings = bindings
  }

  get declarations() {
    if (this.#node?.type === "ArrayExpression") return this.#arrayDeclarations
    return this.#node?.type === "ObjectExpression" ? this.#objectDeclarations : []
  }

  get names() {
    return this.#node?.type === "ArrayExpression" ? this.arrayNames : this.objectNames
  }

  get arrayNames() {
    return this.#arrayDeclarations.map((declaration) => declaration.name)
  }

  get objectNames() {
    return this.#cachedObjectNames ??= this.#node?.type === "ObjectExpression"
      ? this.#node.properties
        .filter((property) => property.type === "Property")
        .map((property) => resolvedMemberKeyOf(property, this.#bindings)?.name ?? null)
        .filter(Boolean)
      : []
  }

  get #arrayDeclarations() {
    return this.#cachedArrayDeclarations ??= this.#node?.type === "ArrayExpression"
      ? this.#node.elements
        .map((element) => new StimulusDeclaredName(element, staticStringValueOf(element)))
        .filter((declaration) => declaration.name !== null)
      : []
  }

  get #objectDeclarations() {
    return this.#cachedObjectDeclarations ??= this.#node.properties
      .filter((property) => property.type === "Property")
      .map((property) => new StimulusDeclaredName(property.key, declaredStringNameOf(property, this.#bindings)))
      .filter((declaration) => declaration.name !== null)
  }
}

class StimulusDeclaredName {
  constructor(node, name) {
    this.node = node
    this.name = name
  }
}

function declaredStringNameOf(property, bindings) {
  if (property.key.type === "Identifier") {
    return property.computed ? resolvedMemberKeyOf(property, bindings)?.name ?? null : property.key.name
  }
  return staticStringValueOf(property.key)
}
