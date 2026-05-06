import { StandardPropertyWrites } from "#helpers/objects/standard_property_writes"
import { directMemberOf } from "#helpers/syntax/classes"
import { FreshMemberValue } from "#helpers/flow/fresh_member_value"
import { GlobalValueIdentity } from "#helpers/scope/global_value_identity"
import { memberWriteOperationOf } from "#helpers/classes/member_write_targets"
import { MutationPositions } from "#helpers/flow/mutation_positions"
import { ObjectValueConfinement } from "#helpers/objects/object_value_confinement"
import { resolvedPublicMemberNameOf } from "#helpers/classes/resolved_member_key"
import { stableExpressionFor } from "#helpers/flow/stable_expression"
import { WrittenPropertyValues } from "#helpers/objects/written_property_values"
import { StableAliasGroups } from "#helpers/scope/stable_alias_groups"

const membersByBindings = new WeakMap()

export class LocalObjectMembers {
  #bindings
  #confinementByName = new Map()
  #indexedWrites = new WeakSet()
  #trackedReferences = new WeakMap()
  #written

  static for(bindings) {
    if (!membersByBindings.has(bindings)) membersByBindings.set(bindings, new LocalObjectMembers(bindings))
    return membersByBindings.get(bindings)
  }

  constructor(bindings) {
    this.#bindings = bindings
    this.#written = new LocalMemberWrites(bindings.sourceCode)
  }

  valueAt(node, { access, at = node?.parent ?? node }) {
    const object = stableExpressionFor(node, this.#bindings)
    if (object) {
      return this.#canReadAt(node, { object, at, name: access.name }) ? this.#valueIn(object, { access, at }) : null
    } else {
      return null
    }
  }

  namesOf(node) {
    const object = stableExpressionFor(node, this.#bindings)
    if (node !== object && object?.type === "ObjectExpression") this.#indexWritesOf(object)
    return new Set([
      ...new FreshMemberValue(object, { bindings: this.#bindings }).names,
      ...this.#written.namesOf(object)
    ])
  }

  #canReadAt(node, { object, name, at }) {
    return object === node || this.#confinementFor(name).isSafeAt(node, at)
  }

  #confinementFor(name) {
    if (!this.#confinementByName.has(name)) {
      this.#confinementByName.set(name, new ObjectValueConfinement(this.#bindings, {
        isTrackedReference: (identifier) => this.#hasTrackedWrite(identifier)
          || new LocalDestructuringRead(identifier, this.#bindings).isIndependentOf(name)
      }))
    }
    return this.#confinementByName.get(name)
  }

  #hasTrackedWrite(identifier) {
    if (!this.#trackedReferences.has(identifier)) this.#trackWrite(identifier)
    return this.#trackedReferences.get(identifier)
  }

  #trackWrite(identifier) {
    const writes = new LocalObjectWrite(identifier, this.#bindings).entries
    this.#trackedReferences.set(identifier, writes.length > 0)
    writes.forEach((write) => this.#written.add(write))
  }

  #valueIn(object, { access, at }) {
    const written = this.#written.valueBefore(object, { name: access.name, at })
    if (this.#written.isNoWrite(written)) {
      const { value } = new FreshMemberValue(object, { access, bindings: this.#bindings })
      return typeof value === "object" ? value : null
    } else {
      return written
    }
  }

  #indexWritesOf(object) {
    if (this.#indexedWrites.has(object)) return

    this.#indexedWrites.add(object)
    this.#aliases.groupForValue(object)?.variables.forEach((variable) => {
      variable.references.forEach(({ identifier }) => this.#hasTrackedWrite(identifier))
    })
  }

  get #aliases() {
    return StableAliasGroups.for(this.#bindings.sourceCode, this.#bindings)
  }
}

class LocalMemberWrites {
  #possible = new WeakMap()
  #sourceCode
  #values

  constructor(sourceCode) {
    this.#sourceCode = sourceCode
    this.#values = new WrittenPropertyValues(sourceCode.ast)
  }

  add({ object, name, operation, value }) {
    this.#values.add(object, { name, operation, value })
    const scope = this.#scopeOf(operation)
    this.#positionsOf(object, { name, scope }).add(operation, scope)
  }

  valueBefore(object, { name, at }) {
    const value = this.#values.valueBefore(object, name, at)
    return this.isNoWrite(value) && this.#hasPossibleWrite(object, { name, at }) ? null : value
  }

  isNoWrite(value) {
    return this.#values.isNoWrite(value)
  }

  namesOf(object) {
    return this.#possible.get(object)?.keys() ?? []
  }

  #scopeOf(node) {
    return this.#sourceCode.getScope(node).variableScope
  }

  #positionsOf(object, { name, scope }) {
    if (!this.#possible.has(object)) this.#possible.set(object, new Map())
    const members = this.#possible.get(object)
    if (!members.has(name)) members.set(name, new MutationPositions(scope))
    return members.get(name)
  }

  #hasPossibleWrite(object, { name, at }) {
    return this.#possible.get(object)?.get(name)?.hasBefore(at, this.#scopeOf(at)) === true
  }
}

class LocalDestructuringRead {
  #bindings
  #identifier
  #receiver

  constructor(identifier, bindings) {
    this.#bindings = bindings
    this.#identifier = identifier
    this.#receiver = new OrdinaryObject(identifier, bindings)
  }

  isIndependentOf(name) {
    const { parent } = this.#identifier
    return parent.type === "VariableDeclarator" && parent.init === this.#identifier
      && parent.id.type === "ObjectPattern" && Boolean(this.#receiver.literal)
      && parent.id.properties.every((property) => this.#isIndependentProperty(property, name))
  }

  #isIndependentProperty(property, name) {
    if (isPlainBinding(property)) {
      const readName = resolvedPublicMemberNameOf(property, this.#bindings)
      return name !== readName && this.#receiver.hasDataProperty(readName, this.#identifier)
    } else {
      return false
    }
  }
}

class OrdinaryObject {
  #bindings
  #node

  constructor(identifier, bindings) {
    this.#bindings = bindings
    this.#node = stableExpressionFor(identifier, bindings)
  }

  get literal() {
    return this.#node.type === "ObjectExpression" ? this.#node : null
  }

  hasDataProperty(name, at) {
    return typeof name === "string" && name !== "__proto__" && this.#hasPlainProperties
      && this.#hasUnmodifiedPrototypeProperty(name, at)
  }

  get #hasPlainProperties() {
    return this.#node.properties.every((property) => property.type === "Property" && property.kind === "init"
      && resolvedPublicMemberNameOf(property, this.#bindings) !== "__proto__")
  }

  #hasUnmodifiedPrototypeProperty(name, at) {
    return new GlobalValueIdentity(this.#bindings).isAbsentAndUnmodifiedAt(at, "Object", [ "prototype", name ])
  }
}

function isPlainBinding(property) {
  return property.type === "Property" && !property.computed && property.value.type === "Identifier"
}

class LocalObjectWrite {
  #bindings
  #identifier
  #member
  #operation
  #receiver

  constructor(identifier, bindings) {
    this.#bindings = bindings
    this.#identifier = identifier
    this.#member = directMemberOf(identifier)
    this.#operation = this.#member ? memberWriteOperationOf(this.#member) : argumentCallOf(identifier)
    this.#receiver = new OrdinaryObject(identifier, bindings)
  }

  get entries() {
    if (this.#isInInitializerSequence) {
      const writes = this.#member ? this.#directWrites : this.#assignmentWrites
      return writes.every(({ name }) => this.#receiver.hasDataProperty(name, this.#operation))
        ? writes.map((entry) => ({ ...entry, object: this.#receiver.literal, operation: this.#operation }))
        : []
    } else {
      return []
    }
  }

  get #isInInitializerSequence() {
    const declarator = this.#receiver.literal?.parent
    const statement = this.#operation?.parent
    return declarator?.type === "VariableDeclarator" && statement?.type === "ExpressionStatement"
      && declarator.parent.parent === statement.parent
  }

  get #directWrites() {
    return this.#isDirectWrite
      ? [ { name: resolvedPublicMemberNameOf(this.#member, this.#bindings), value: this.#operation.right ?? null } ]
      : []
  }

  get #isDirectWrite() {
    const operation = this.#operation
    return operation.type === "UnaryExpression" || (operation.type === "AssignmentExpression"
      && operation.operator === "=" && operation.left === this.#member)
  }

  get #assignmentWrites() {
    const assignments = new StandardPropertyWrites(this.#operation, this.#bindings).dataAssignments
    return assignments[0]?.target === this.#identifier ? assignments : []
  }
}

function argumentCallOf(identifier) {
  const { parent } = identifier
  if (parent.type === "CallExpression") return parent
  return parent.type === "ArrayExpression" && parent.parent?.type === "CallExpression" ? parent.parent : null
}
