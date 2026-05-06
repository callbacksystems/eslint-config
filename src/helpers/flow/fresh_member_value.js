import { resolvedRuntimePropertyKeyOf } from "#helpers/classes/resolved_member_key"
import { GlobalValueIdentity } from "#helpers/scope/global_value_identity"
import { ObjectSpreadEvaluation } from "#helpers/objects/object_spread_evaluation"
import { PropertySourceValue } from "#helpers/objects/property_source_value"
import { isPrototypeSetter } from "#helpers/syntax/ast"

const UNKNOWN = "unknown"
const arrayIndexes = new WeakMap()
const objectIndexes = new WeakMap()
const indexing = new WeakSet()

export class FreshMemberValue {
  #access
  #bindings
  #container

  constructor(container, { access, bindings }) {
    this.#container = container
    this.#access = access
    this.#bindings = bindings
  }

  get value() {
    if (this.#container.type === "ObjectExpression") return this.#objectValue
    if (this.#container.type === "ArrayExpression") return this.#arrayValue
    return UNKNOWN
  }

  get names() {
    if (this.#container.type === "ObjectExpression") return objectIndexFor(this.#container, this.#bindings).names
    if (this.#container.type === "ArrayExpression") return arrayIndexFor(this.#container).names
    return []
  }

  get #objectValue() {
    return objectIndexFor(this.#container, this.#bindings).valueAt(this.#access.name)
  }

  get #arrayValue() {
    return arrayIndexFor(this.#container).valueAt(this.#access.arrayIndex)
  }
}

function objectIndexFor(object, bindings) {
  if (!objectIndexes.has(object)) {
    indexing.add(object)
    objectIndexes.set(object, new ObjectMemberIndex(object, bindings))
    indexing.delete(object)
  }
  return objectIndexes.get(object)
}

class ObjectMemberIndex {
  #bindings
  #globals
  #hasUncertainSuffix = false
  #values = new Map()

  constructor(object, bindings) {
    this.#bindings = bindings
    this.#globals = new GlobalValueIdentity(bindings)
    object.properties.toReversed().forEach((property) => this.#add(property))
  }

  valueAt(name) {
    return name === null ? UNKNOWN : this.#values.get(name) ?? UNKNOWN
  }

  get names() {
    return this.#values.keys()
  }

  #add(property) {
    if (property.type === "SpreadElement") {
      this.#addSpread(property.argument)
    } else {
      const { name, value } = new ObjectPropertyValue(property, { bindings: this.#bindings, globals: this.#globals })
      if (name === null) this.#hasUncertainSuffix = true
      else if (!isPrototypeSetter(property, name)) this.#addValue(name, value)
    }
  }

  #addSpread(argument) {
    const source = new PropertySourceValue(argument, this.#bindings, { requiresUnexposedObject: true })
    if (source.hasNoEnumerableOwnProperties) return

    const index = this.#spreadIndexOf(source.node)
    if (index) {
      for (const [ name, value ] of index.#values) this.#addValue(name, value)
      if (index.#hasUncertainSuffix) this.#hasUncertainSuffix = true
    } else {
      this.#hasUncertainSuffix = true
    }
  }

  #spreadIndexOf(source) {
    if (source?.type !== "ObjectExpression" || indexing.has(source)) return null

    return new ObjectSpreadEvaluation(source).isSideEffectFree ? objectIndexFor(source, this.#bindings) : null
  }

  #addValue(name, value) {
    if (!this.#values.has(name)) this.#values.set(name, this.#hasUncertainSuffix ? UNKNOWN : value)
  }
}

class ObjectPropertyValue {
  #bindings
  #globals
  #property

  constructor(property, { bindings, globals }) {
    this.#property = property
    this.#bindings = bindings
    this.#globals = globals
  }

  get name() {
    return resolvedRuntimePropertyKeyOf(this.#property, { bindings: this.#bindings, globals: this.#globals })
  }

  get value() {
    return this.#property.kind === "init" ? this.#property.value : UNKNOWN
  }
}

function arrayIndexFor(array) {
  if (!arrayIndexes.has(array)) arrayIndexes.set(array, new ArrayMemberIndex(array))
  return arrayIndexes.get(array)
}

class ArrayMemberIndex {
  #elements
  #firstSpread

  constructor(array) {
    this.#elements = array.elements
    this.#firstSpread = array.elements.findIndex((element) => element?.type === "SpreadElement")
  }

  valueAt(index) {
    return this.#isKnown(index) ? this.#elements[index] ?? UNKNOWN : UNKNOWN
  }

  get names() {
    return this.#elements.keys().take(this.#firstSpread === -1 ? this.#elements.length : this.#firstSpread).map(String)
  }

  #isKnown(index) {
    return index !== null && (this.#firstSpread === -1 || index < this.#firstSpread)
  }
}
