import { LocalObjectMembers } from "#helpers/objects/local_object_members"
import { NativeEvaluationInput } from "#helpers/flow/native_evaluation_input"
import { resolvedPublicMemberNameOf } from "#helpers/classes/resolved_member_key"
import { usesDefaultArgument } from "#helpers/functions/default_argument"

export function destructuredArgumentsOf(pattern, { argument, bindings, isDefault = false }) {
  return new DestructuredArguments(new DestructuredArgument(pattern, { argument, bindings, isDefault })).entries()
}

class DestructuredArguments {
  #pending
  #seen = new WeakMap()

  constructor(root) {
    this.#pending = [ root ]
  }

  *entries() {
    while (this.#pending.length > 0) {
      const current = this.#pending.pop()
      yield current
      current.nested.toReversed().forEach((entry) => this.#add(entry))
    }
  }

  #add(entry) {
    const { pattern, argument } = entry
    if (!this.#seen.has(pattern)) this.#seen.set(pattern, new Set())
    const seen = this.#seen.get(pattern)
    if (!seen.has(argument)) {
      seen.add(argument)
      this.#pending.push(entry)
    }
  }
}

class DestructuredArgument {
  #at
  #bindings
  #initializer

  constructor(pattern, { argument, bindings, at = argument?.parent, isDefault = false }) {
    this.pattern = pattern
    this.argument = argument
    this.isDefault = isDefault
    this.#at = at
    this.#bindings = bindings
    this.#initializer = pattern.type === "AssignmentPattern" && !new NativeEvaluationInput(argument, bindings).isDefined
      ? pattern.right
      : null
  }

  get initializers() {
    if (this.#initializer) return [ this.#initializer ]
    return this.pattern.type === "ObjectPattern" ? this.#computedKeys : []
  }

  get nested() {
    switch (this.pattern.type) {
      case "AssignmentPattern": return this.#assignments
      case "ObjectPattern": return this.pattern.properties.map((property) => this.#nestedProperty(property))
      case "ArrayPattern": return this.#arrayElements
      case "RestElement": return [ this.#nested(this.pattern.argument, null) ]
      default: return []
    }
  }

  get #computedKeys() {
    return this.pattern.properties.filter((property) => property.computed).map((property) => property.key)
  }

  get #assignments() {
    const { left } = this.pattern
    if (this.#initializer) {
      const fallback = this.#nested(left, this.#initializer, { at: this.#initializer.parent, isDefault: true })
      return this.argument !== null && usesDefaultArgument(this.pattern, this.argument, this.#bindings)
        ? [ fallback ]
        : [ this.#nested(left, this.argument), fallback ]
    } else {
      return [ this.#nested(left, this.argument) ]
    }
  }

  #nested(pattern, argument, { at = this.#at, isDefault = this.isDefault } = {}) {
    return new DestructuredArgument(pattern, { argument, at, isDefault, bindings: this.#bindings })
  }

  #nestedProperty(property) {
    return property.type === "Property"
      ? this.#nested(property.value, this.#memberOf({
        name: resolvedPublicMemberNameOf(property, this.#bindings), arrayIndex: null
      }))
      : this.#nested(property, null)
  }

  #memberOf(access) {
    return this.argument
      ? LocalObjectMembers.for(this.#bindings).valueAt(this.argument, { access, at: this.#at })
      : null
  }

  get #arrayElements() {
    return this.pattern.elements.flatMap((element, arrayIndex) =>
      element ? [ this.#nested(element, this.#memberOf({ name: null, arrayIndex })) ] : [])
  }
}
