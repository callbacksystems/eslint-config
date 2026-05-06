import { enclosingFunction } from "#helpers/syntax/functions"
import { ExecutionDominance } from "#helpers/flow/execution_dominance"
import { StableAliasGroups } from "#helpers/scope/stable_alias_groups"

const indexes = new WeakMap()

export class LocalCallSites {
  #bindings
  #execution
  #forwarding
  #policy = {}
  #sites = new WeakMap()

  static for(bindings) {
    if (!indexes.has(bindings)) indexes.set(bindings, new LocalCallSites(bindings))
    return indexes.get(bindings)
  }

  constructor(bindings, { forwarding = null } = {}) {
    this.#bindings = bindings
    this.#execution = new ExecutionDominance(bindings.sourceCode.ast)
    this.#forwarding = forwarding
  }

  withinParentOf(functionNode) {
    if (!this.#sites.has(functionNode)) this.#sites.set(functionNode, this.#sitesOf(functionNode))
    return this.#sites.get(functionNode)
  }

  #sitesOf(functionNode) {
    const inline = this.#callOf(functionNode)
    if (inline) return this.#execution.isReachable(inline) ? [ inline ] : []

    return this.#boundSitesOf(functionNode)
  }

  #callOf(node) {
    return directCallOf(node) ?? this.#forwarding?.callFor(node) ?? null
  }

  #boundSitesOf(functionNode) {
    const identifier = bindingIdentifierOf(functionNode)
    const group = identifier && this.#aliasGroups.groupFor(identifier)
    return group?.isConfinedFor(this.#policy, (reference) => this.#isLocalCall(reference, functionNode))
      ? Array.from(group.variables).flatMap((variable) => this.#callsOf(variable))
      : null
  }

  get #aliasGroups() {
    return StableAliasGroups.for(this.#bindings.sourceCode, this.#bindings)
  }

  #isLocalCall({ identifier }, functionNode) {
    return !this.#execution.isReachable(identifier)
      || (Boolean(this.#callOf(identifier)) && enclosingFunction(identifier) === enclosingFunction(functionNode))
  }

  #callsOf(variable) {
    return variable.references
      .map(({ identifier }) => this.#callOf(identifier))
      .filter((call) => call && this.#execution.isReachable(call))
  }
}

function directCallOf(node) {
  const { parent } = node
  return parent?.type === "CallExpression" && parent.callee === node ? parent : null
}

function bindingIdentifierOf(functionNode) {
  if (functionNode.type === "FunctionDeclaration") return functionNode.id

  const { parent } = functionNode
  return parent?.type === "VariableDeclarator" && isIdentifierInitializer(parent, functionNode)
    ? parent.id
    : null
}

function isIdentifierInitializer(declarator, node) {
  return declarator.init === node && declarator.id.type === "Identifier"
}
