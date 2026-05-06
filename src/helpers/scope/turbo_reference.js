import { GlobalValueIdentity } from "#helpers/scope/global_value_identity"
import { importBindingOf, importedNameFrom } from "#helpers/scope/import_binding"
import { resolvedPublicMemberNameOf } from "#helpers/classes/resolved_member_key"
import { stableExpressionFor } from "#helpers/flow/stable_expression"

const TURBO = "@hotwired/turbo"
const TURBO_RAILS = "@hotwired/turbo-rails"

export function isTurboAccess(node, name, bindings) {
  return new TurboAccess(node, bindings).matches(name)
}

class TurboAccess {
  #node
  #bindings

  constructor(node, bindings) {
    this.#node = node
    this.#bindings = bindings
  }

  matches(name) {
    return this.#node.type === "MemberExpression"
      ? resolvedPublicMemberNameOf(this.#node, this.#bindings) === name && this.#hasTurboMember(name)
      : importedNameFrom(this.#node, { source: TURBO, bindings: this.#bindings }) === name
  }

  #hasTurboMember(name) {
    const definition = importBindingOf(this.#node.object, this.#bindings)
    return definition ? importsTurbo(definition) : this.#hasGlobalTurboMember(name)
  }

  #hasGlobalTurboMember(name) {
    const globals = new GlobalValueIdentity(this.#bindings)
    return globals.matchesBrowserGlobal(this.#receiver, "Turbo")
      && globals.isIntrinsicUnmodifiedAt(this.#node, "Turbo", [ name ])
      && [ "window", "self" ].every((root) => globals.isIntrinsicUnmodifiedAt(this.#node, root, [ "Turbo", name ]))
  }

  get #receiver() {
    return stableExpressionFor(this.#node.object, this.#bindings)
  }
}

function importsTurbo(definition) {
  const { node, parent } = definition
  const source = parent.source.value
  return (source === TURBO || source === TURBO_RAILS)
    && (node.type === "ImportNamespaceSpecifier" || node.imported?.name === "Turbo")
}
