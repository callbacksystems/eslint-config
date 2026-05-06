// Route segments for Rails requests and frame navigation come from Rails URL helpers.

import { enclosingStimulusController, isControllerInstanceThis, stimulusBindingsFor } from "#helpers/classes/stimulus"
import { memberWriteOperationOf } from "#helpers/classes/member_write_targets"
import { GlobalValueIdentity } from "#helpers/scope/global_value_identity"
import { importedNameFrom } from "#helpers/scope/import_binding"
import { isTurboAccess } from "#helpers/scope/turbo_reference"
import { javascriptPathOf } from "#helpers/rails/javascript_path"
import { nodesIn } from "#helpers/syntax/ast"
import { PointwiseAliasConfinement } from "#helpers/scope/pointwise_alias_confinement"
import { reportProblems } from "#helpers/eslint/report"
import { RouteReferences } from "#helpers/rails/route_references"
import { valueLeavesFrom } from "#helpers/flow/value_leaves"
import { RoutePrefix } from "#helpers/rails/route_prefix"
import { resolvedPublicMemberNameOf } from "#helpers/classes/resolved_member_key"
import { stableExpressionFor } from "#helpers/flow/stable_expression"
import { StableAliasGroups } from "#helpers/scope/stable_alias_groups"

const PATH_PROPERTY = /Path(?:Value|Param)?$/u
const RAILS_REQUEST = "@rails/request.js"
const LOCATION_ADDRESSES = new Set([ "href", "origin" ])
const REQUEST_METHODS = new Set([ "destroy", "get", "patch", "post", "put" ])
const URL_DESTINATION_FIELDS = new Set([ "href", "host", "hostname", "protocol", "port", "pathname" ])
const urlOwnership = {}

export default {
  meta: {
    type: "suggestion",
    docs: { description: "Prefer Rails-generated paths for application requests and frame navigation" },
    schema: [],
    messages: { path: "Pass the complete route from Rails. Build client-side queries with URL.searchParams." }
  },
  create(context) {
    return javascriptPathOf(context.physicalFilename)
      ? { "Program:exit": () => reportProblems(context, new RoutePaths(stimulusBindingsFor(context))) }
      : {}
  }
}

class RoutePaths {
  #bindings

  constructor(bindings) {
    this.#bindings = bindings
  }

  get problems() {
    const paths = new Set(this.#routeValues().filter((node) => this.#isRootPath(node) || this.#extendsPath(node)))
    return Array.from(paths, (node) => ({ node, messageId: "path" }))
  }

  #routeValues() {
    return new RouteValues(this.#routeRoots, this.#bindings).leaves
  }

  get #routeRoots() {
    return nodesIn(this.#bindings.sourceCode).map((node) => this.#routeOf(node)).filter(Boolean)
  }

  #routeOf(node) {
    if (node.type === "CallExpression") {
      return new RequestCallee(node.callee, this.#bindings).usesRoute ? node.arguments[0] : null
    }
    if (node.type === "NewExpression" && this.#isFetchRequest(node.callee)) return node.arguments[1]

    return node.type === "AssignmentExpression" && this.#isFrameSource(node.left) ? node.right : null
  }

  #isFetchRequest(callee) {
    return importedNameFrom(callee, { source: RAILS_REQUEST, bindings: this.#bindings }) === "FetchRequest"
  }

  #isFrameSource(node) {
    if (node.type !== "MemberExpression" || resolvedPublicMemberNameOf(node, this.#bindings) !== "src") return false

    const receiver = stableExpressionFor(node.object, this.#bindings)
    return receiver.type === "MemberExpression"
      && resolvedPublicMemberNameOf(receiver, this.#bindings) === "frameTarget"
      && isControllerInstanceThis(receiver.object, enclosingStimulusController(receiver, this.#bindings))
  }

  #isRootPath(node) {
    const prefix = new RoutePrefix(node, this.#bindings)
    return prefix.isRoute || (prefix.text === "/" && !RoutePrefix.isConcatenation(node))
  }

  #extendsPath(node) {
    if (node?.type === "TemplateLiteral") {
      return node.quasis[0].value.cooked === "" && isPathProperty(node.expressions[0], this.#bindings)
        && new RoutePrefix(node.quasis[1], this.#bindings).isPath
    }
    return RoutePrefix.isConcatenation(node) && this.#isConcatenatedPath(node)
  }

  #isConcatenatedPath(node) {
    let first = node
    while (RoutePrefix.isConcatenation(first.left)) first = first.left

    return isPathProperty(first.left, this.#bindings)
      && new RoutePrefix(first.right, this.#bindings).isPath
  }
}

class RouteValues {
  #bindings
  #references
  #roots

  constructor(roots, bindings) {
    this.#roots = roots
    this.#bindings = bindings
    this.#references = new RouteReferences(bindings)
  }

  get leaves() {
    return this.#leaves()
  }

  *#leaves() {
    for (const root of this.#roots) yield* valueLeavesFrom([ root ], (node) => this.#valuesOf(node, root))
  }

  #valuesOf(node, use) {
    if (node.type === "NewExpression") return this.#pathsOfUrl(node, { use })

    return node.type === "MemberExpression" && resolvedPublicMemberNameOf(node, this.#bindings) === "href"
      ? this.#pathsFromHref(node.object)
      : this.#references.valuesOf(node)
  }

  #pathsOfUrl(construction, { use }) {
    return new ApplicationUrl(construction, { use, bindings: this.#bindings, references: this.#references }).paths
  }

  #pathsFromHref(receiver) {
    return this.#references.leavesOf(receiver).filter((node) => node.type === "NewExpression")
      .flatMap((node) => this.#pathsOfUrl(node, { use: receiver }) ?? []).toArray()
  }
}

class ApplicationUrl {
  #globals
  #lookup
  #node

  constructor(node, lookup) {
    this.#node = node
    this.#lookup = lookup
    this.#globals = new GlobalValueIdentity(lookup.bindings)
  }

  get paths() {
    return this.#isApplicationUrl && this.#keepsDestination
      ? [ this.#node.arguments[0] ]
      : null
  }

  get #isApplicationUrl() {
    return this.#hasApplicationBase && this.#globals.matchesBrowserGlobal(this.#node.callee, "URL")
  }

  get #hasApplicationBase() {
    const base = stableExpressionFor(this.#node.arguments[1], this.#lookup.bindings)
    return Boolean(base) && this.#isLocationValue(base)
  }

  #isLocationValue(node) {
    return this.#globals.matchesBrowserGlobal(node, "location") || this.#isLocationMember(node)
  }

  #isLocationMember(node) {
    return node.type === "MemberExpression"
      && LOCATION_ADDRESSES.has(resolvedPublicMemberNameOf(node, this.#lookup.bindings))
      && this.#globals.matchesBrowserGlobal(node.object, "location")
  }

  get #keepsDestination() {
    return new UrlDestination(this.#node, this.#lookup).isStable
  }
}

class UrlDestination {
  #bindings
  #node
  #use
  #references

  constructor(node, { bindings, use, references }) {
    this.#node = node
    this.#use = use
    this.#bindings = bindings
    this.#references = references
  }

  get isStable() {
    if (this.#node === this.#use) return true

    const group = this.#aliases.groupForValue(this.#node)
    return group ? this.#isConfined(group) : this.#hasNoChangeThroughInferredAliases
  }

  get #aliases() {
    return StableAliasGroups.for(this.#bindings.sourceCode, this.#bindings)
  }

  #isConfined(group) {
    const reference = this.#aliases.referenceFor(this.#use)
    return group.isConfinedAt({
      reference,
      ignoredReference: reference,
      target: this.#use.parent,
      policy: urlOwnership,
      isSafeReference: ({ identifier }) => this.#isSafeUse(identifier)
    })
  }

  #isSafeUse(identifier) {
    const { parent } = identifier
    return parent.type === "MemberExpression" && parent.object === identifier
      ? this.#isSafeMember(parent)
      : parent.type === "CallExpression" && this.#isRequestArgument(identifier, parent)
  }

  #isSafeMember(member) {
    if (memberWriteOperationOf(member)) {
      const name = resolvedPublicMemberNameOf(member, this.#bindings)
      return name !== null && !URL_DESTINATION_FIELDS.has(name)
    } else {
      return true
    }
  }

  #isRequestArgument(identifier, call) {
    return call.arguments[0] === identifier && new RequestCallee(call.callee, this.#bindings).usesRoute
  }

  get #hasNoChangeThroughInferredAliases() {
    const { sourceCode } = this.#bindings
    const reference = this.#aliases.referenceFor(this.#use)
    return new PointwiseAliasConfinement(this.#inferredReferences, {
      isSafeReference: ({ identifier }) => this.#isSafeUse(identifier),
      rootScope: sourceCode.getScope(this.#use).variableScope,
      sourceCode
    }).isSafeAt(this.#use.parent, reference, { ignoredReference: reference })
  }

  get #inferredReferences() {
    return this.#references.referencesTo(this.#node)
  }
}

class RequestCallee {
  #node
  #bindings

  constructor(node, bindings) {
    this.#node = node
    this.#bindings = bindings
  }

  get usesRoute() {
    return isTurboAccess(this.#node, "visit", this.#bindings)
      || this.#isRailsRequest || this.#isFetch
      || (this.#node.type === "MemberExpression" && this.#isWorkerRegistration)
  }

  get #isRailsRequest() {
    return REQUEST_METHODS.has(importedNameFrom(this.#node, { source: RAILS_REQUEST, bindings: this.#bindings }))
  }

  get #isFetch() {
    return new GlobalValueIdentity(this.#bindings).matchesBrowserGlobal(
      stableExpressionFor(this.#node, this.#bindings), "fetch")
  }

  get #isWorkerRegistration() {
    return new GlobalValueIdentity(this.#bindings).matchesBrowserGlobal(
      this.#node, "navigator", [ "serviceWorker", "register" ])
  }
}

function isPathProperty(node, bindings) {
  const value = stableExpressionFor(node, bindings)
  return value?.type === "MemberExpression" && PATH_PROPERTY.test(resolvedPublicMemberNameOf(value, bindings) ?? "")
}
