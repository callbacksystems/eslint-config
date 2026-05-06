import { resolvedStringKeyOf } from "#helpers/syntax/resolved_string_key"

export class DestructuredBindingPath {
  #bindings
  #definition
  #identifier

  static parameterOf(definition, bindings) {
    if (definition?.type !== "Parameter") return null

    const parameter = definition.node.params[definition.index]
    const pattern = parameter.type === "AssignmentPattern" ? parameter.left : parameter
    const path = pattern.type === "ObjectPattern"
      ? new BindingPatternWalk(definition.name, { pattern, bindings, includeDefaults: true }).value
      : null
    return path ? { parameter, ...path } : null
  }

  constructor(identifier, bindings) {
    this.#identifier = identifier
    this.#bindings = bindings
    this.#definition = bindings.definitionFor(identifier)
  }

  get value() {
    return this.#variablePath({ includeDefaults: false })
  }

  get possibleValue() {
    return this.#variablePath({ includeDefaults: true })
  }

  #variablePath({ includeDefaults }) {
    if (this.#isDestructuredVariable) {
      const { value: path } = new BindingPatternWalk(this.#definition.name, {
        pattern: this.#definition.node.id, bindings: this.#bindings, includeDefaults
      })
      return path ? { ...path, root: this.#definition.node.init } : null
    } else {
      return null
    }
  }

  get #isDestructuredVariable() {
    return this.#definition?.type === "Variable"
      && this.#definition.name === this.#bindings.variableFor(this.#identifier)?.identifiers[0]
      && this.#definition.node.id.type === "ObjectPattern"
  }
}

class BindingPatternWalk {
  #bindings
  #current
  #fallbacks = []
  #includeDefaults
  #root
  #members = []

  constructor(identifier, { pattern, bindings, includeDefaults }) {
    this.#current = identifier
    this.#root = pattern
    this.#bindings = bindings
    this.#includeDefaults = includeDefaults
  }

  get value() {
    while (this.#current !== this.#root && this.#canAdvance) this.#advance()
    return this.#current === this.#root ? { members: this.#members, fallbacks: this.#fallbacks } : null
  }

  get #canAdvance() {
    return this.#property?.type === "Property" && this.#property.value === this.#binding
      && this.#property.kind === "init" && this.#name !== null
  }

  get #property() {
    return this.#binding.parent
  }

  get #binding() {
    if (this.#includeDefaults) {
      const { parent } = this.#current
      return parent?.type === "AssignmentPattern" && parent.left === this.#current ? parent : this.#current
    } else {
      return this.#current
    }
  }

  get #name() {
    return resolvedStringKeyOf(this.#property, this.#bindings)?.name ?? null
  }

  #advance() {
    const binding = this.#binding
    if (binding.type === "AssignmentPattern") {
      this.#fallbacks.push({ root: binding.right, members: [ ...this.#members ] })
    }
    this.#members.unshift(this.#name)
    this.#current = this.#property.parent
  }
}
