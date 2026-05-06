import { classListElementOf } from "#helpers/objects/dom_class_list"
import { LocalObjectMembers } from "#helpers/objects/local_object_members"
import { isParameterCapturedIn } from "#helpers/syntax/functions"
import { NativeEvaluationInput } from "#helpers/flow/native_evaluation_input"
import { OriginalParameterValues } from "#helpers/functions/original_parameter_values"
import { ResolutionCache } from "#helpers/scope/resolution_cache"
import { resolvedPublicMemberNameOf } from "#helpers/classes/resolved_member_key"
import { alphabetically, byPosition } from "#helpers/syntax/sorting"
import { staticStringValueOf } from "#helpers/syntax/literals"

const UNDEFINED_KINDS = [ "undefined" ]
const UNKNOWN_KINDS = [ "unknown" ]

export class ElementStateValues {
  #evidence
  #initializers = new Set()
  #origins = new ResolutionCache(this, null)
  #parameters

  constructor(evidence, parameters = new Map()) {
    this.#evidence = evidence
    this.#parameters = parameters
  }

  isElement(node) {
    const origin = this.#origins.valueFrom(node)
    return Array.isArray(origin) ? origin.includes("element") : Boolean(origin) && this.#evidence.isElement(origin)
  }

  isClassList(node) {
    return this.#kindsOf(node).includes("classList")
  }

  canMatchToken(node) {
    return this.#kindsOf(node).some((kind) => kind !== "otherToken")
  }

  forCall(functionNode, args) {
    const captured = new Map(this.#parameters.entries()
      .filter(([ parameter ]) => isParameterCapturedIn(parameter, functionNode)))
    return new ElementStateValues(this.#evidence, captured).#withArguments(functionNode, { args, caller: this })
  }

  get signature() {
    return `${this.#parameterSignature}|${this.#initializerSignature}`
  }

  get initializers() {
    return this.#initializers.values()
  }

  stepFrom(node) {
    return node.type === "Identifier" ? this.#identifierStepFrom(node) : ResolutionCache.final(node)
  }

  #kindsOf(node) {
    const origin = this.#origins.valueFrom(node)
    if (Array.isArray(origin)) return origin
    return origin ? this.#expressionKindsOf(origin) : UNKNOWN_KINDS
  }

  #expressionKindsOf(node) {
    if (this.#evidence.isElement(node)) return [ "element" ]

    const element = classListElementOf(node, this.#evidence.bindings)
    return element ? this.#classListKindsOf(element) : this.#tokenKindsOf(node)
  }

  #classListKindsOf(element) {
    const origin = this.#origins.valueFrom(element)
    if (Array.isArray(origin)) {
      return Array.from(new Set(origin.map((kind) => kind === "element" ? "classList" : "unknown")))
    } else {
      return this.isElement(element) ? [ "classList" ] : UNKNOWN_KINDS
    }
  }

  #tokenKindsOf(node) {
    const token = staticStringValueOf(node)
    if (token !== null && !this.#evidence.matchesToken(token)) return [ "otherToken" ]

    const input = new NativeEvaluationInput(node, this.#evidence.bindings)
    if (input.isUndefined) return UNDEFINED_KINDS

    return input.isDefined ? [ "defined" ] : UNKNOWN_KINDS
  }

  get #parameterSignature() {
    return Array.from(this.#parameters).sort(([ left ], [ right ]) => byPosition(left, right))
      .map(([ parameter, kinds ]) => `${parameter.range[0]}:${kinds.toSorted(alphabetically).join("/")}`).join(",")
  }

  get #initializerSignature() {
    return Array.from(this.#initializers, (node) => node.range[0]).join(",")
  }

  #identifierStepFrom(node) {
    const { bindings } = this.#evidence
    const parameter = OriginalParameterValues.for(bindings).parameterAt(node)
    if (this.#parameters.has(parameter)) return ResolutionCache.final(this.#parameters.get(parameter))

    const value = bindings.stableValueFor(node) ?? bindings.variableInitializerFor(node)
    return value ? ResolutionCache.following(value) : ResolutionCache.final(node)
  }

  #withArguments(functionNode, { args, caller }) {
    const spread = args.findIndex((argument) => argument?.type === "SpreadElement")
    functionNode.params.forEach((pattern, index) => {
      const argument = spread !== -1 && index >= spread ? null : args[index]
      this.#bindPattern(pattern, [ caller.#sourceOf(argument) ])
    })
    return this
  }

  #bindPattern(pattern, sources) {
    switch (pattern.type) {
      case "Identifier":
        this.#parameters.set(pattern, sourceKinds(sources))
        break
      case "AssignmentPattern":
        this.#bindPattern(pattern.left, this.#sourcesWithDefault(sources, pattern.right))
        break
      case "ObjectPattern":
        pattern.properties.forEach((property) => this.#bindProperty(property, sources))
        break
      default:
        this.#initializers.add(pattern)
    }
  }

  #sourcesWithDefault(sources, initializer) {
    if (sources.some(({ kinds }) => kinds.some(canBeUndefined))) {
      this.#initializers.add(initializer)
      return [ ...definedSources(sources), this.#sourceOf(initializer) ]
    } else {
      return sources
    }
  }

  #sourceOf(argument, { at = argument?.parent } = {}) {
    return { argument, at, caller: this, kinds: argument === undefined ? UNDEFINED_KINDS : this.#kindsOf(argument) }
  }

  #bindProperty(property, sources) {
    if (property.type === "Property") {
      if (property.computed) this.#initializers.add(property.key)
      const name = resolvedPublicMemberNameOf(property, this.#evidence.bindings)
      this.#bindPattern(property.value, sources.map(({ argument, at, caller }) =>
        caller.#sourceOf(this.#memberOf(argument, { name, at }), { at })))
    } else {
      this.#initializers.add(property)
    }
  }

  #memberOf(argument, { name, at }) {
    return LocalObjectMembers.for(this.#evidence.bindings).valueAt(argument, { access: { name }, at })
  }
}

function sourceKinds(sources) {
  return Array.from(new Set(sources.flatMap(({ kinds }) => kinds)))
}

function canBeUndefined(kind) {
  return kind === "undefined" || kind === "unknown"
}

function definedSources(sources) {
  return sources.map((source) => ({ ...source, kinds: definedAlternativesOf(source.kinds) }))
    .filter(({ kinds }) => kinds.length > 0)
}

function definedAlternativesOf(kinds) {
  return kinds.filter((kind) => kind !== "undefined").map((kind) => kind === "unknown" ? "defined" : kind)
}
