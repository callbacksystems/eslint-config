import { LocalObjectMembers } from "#helpers/objects/local_object_members"
import { ActionValueExpressions } from "#helpers/classes/action_value_expressions"
import { DestructuredBindingPath } from "#helpers/scope/destructured_binding_path"
import { OriginalParameterValues } from "#helpers/functions/original_parameter_values"
import { resolvedPublicMemberNameOf } from "#helpers/classes/resolved_member_key"
import { stableExpressionFor } from "#helpers/flow/stable_expression"
import { alphabetically, byPosition } from "#helpers/syntax/sorting"
import { valueLeavesFrom } from "#helpers/flow/value_leaves"

export class ActionArgumentMembers {
  #bindings
  #isRecursive
  #parameters

  constructor(bindings, { parameters = new Map(), isRecursive = false } = {}) {
    this.#bindings = bindings
    this.#isRecursive = isRecursive
    this.#parameters = parameters
  }

  capturedWhere(predicate, { isRecursive }) {
    return new ActionArgumentMembers(this.#bindings, {
      isRecursive,
      parameters: new Map(this.#parameters.entries().filter(([ parameter ]) => predicate(parameter)))
    })
  }

  get signature() {
    return JSON.stringify(Array.from(this.#parameters).sort(([ left ], [ right ]) => byPosition(left, right))
      .map(([ parameter, members ]) => [ parameter.range[0], Array.from(members).sort(byPath) ]))
  }

  bind(parameter, { value, kindsOf, source }) {
    const members = this.#parameters.get(parameter) ?? new Map()
    const projection = new ArgumentMemberProjection(this.#bindings, {
      kindsOf, at: value.parent, inheritedAt: (node) => source.#projectionsAt(node), isRecursive: this.#isRecursive
    })
    for (const [ path, kinds ] of projection.entriesAt(value)) recordKinds(members, path, kinds)
    if (members.size > 0) this.#parameters.set(parameter, members)
  }

  kindsAt(node, suffix = []) {
    const { path, members } = this.#accessAt(node)
    return members ? kindsAtPath(members, [ ...path, ...suffix ]) : []
  }

  hasMembersAt(node) {
    return this.#projectionsAt(node).some(() => true)
  }

  #accessAt(node) {
    if (this.#parameters.size === 0) return { path: [], members: null }

    const { root, path } = new MemberAccess(node, this.#bindings)
    const parameter = root && OriginalParameterValues.for(this.#bindings).parameterAt(root)
    return { path, members: this.#parameters.get(parameter) }
  }

  #projectionsAt(node) {
    const { path, members } = this.#accessAt(node)
    return members?.values().filter((entry) => entry.path === null || hasPrefix(entry.path, path))
      .map((entry) => [ entry.path?.slice(path.length) ?? null, entry.kinds ]) ?? []
  }
}

function byPath([ first ], [ second ]) {
  return alphabetically(first ?? "", second ?? "")
}

class ArgumentMemberProjection {
  #ancestors = new Set()
  #at
  #bindings
  #expressions
  #inheritedAt
  #isRecursive
  #kindsOf
  #members

  constructor(bindings, { at, inheritedAt, kindsOf, isRecursive }) {
    this.#at = at
    this.#bindings = bindings
    this.#expressions = new ActionValueExpressions(bindings)
    this.#inheritedAt = inheritedAt
    this.#isRecursive = isRecursive
    this.#kindsOf = kindsOf
    this.#members = LocalObjectMembers.for(bindings)
  }

  *entriesAt(node, prefix = []) {
    for (const value of this.#valuesOf(node)) {
      yield* this.#entriesAtValue(value, prefix)
    }
  }

  #valuesOf(node) {
    return valueLeavesFrom([ node ], (candidate) => this.#alternativesOf(candidate))
  }

  #alternativesOf(node) {
    const value = stableExpressionFor(node, this.#bindings)
    return value.type === "ConditionalExpression" ? this.#expressions.conditionalValuesOf(value) : null
  }

  *#entriesAtValue(value, prefix) {
    yield* this.#inheritedEntriesAt(value, prefix)

    const object = stableExpressionFor(value, this.#bindings)
    if (!this.#ancestors.has(object)) {
      this.#ancestors.add(object)
      for (const name of this.#members.namesOf(value)) {
        yield* this.#entriesForMember(value, { name, prefix })
      }
      this.#ancestors.delete(object)
    }
  }

  *#inheritedEntriesAt(node, prefix) {
    for (const [ path, kinds ] of this.#inheritedAt(node)) {
      yield [ this.#wrappedPath(path, prefix), kinds ]
    }
  }

  #wrappedPath(path, prefix) {
    // A recursive wrapper can nest the same argument indefinitely. Retain the kinds anywhere below the parameter.
    if (path === null) return null
    return this.#isRecursive && prefix.length > 0 ? null : [ ...prefix, ...path ]
  }

  *#entriesForMember(node, { name, prefix }) {
    const member = this.#members.valueAt(node, { access: { name, arrayIndex: indexOf(name) }, at: this.#at })
    if (member) {
      const path = [ ...prefix, name ]
      yield [ path, this.#kindsOf(member) ]
      yield* this.entriesAt(member, path)
    }
  }
}

function indexOf(name) {
  const index = Number(name)
  return Number.isSafeInteger(index) && String(Math.abs(index)) === name ? index : null
}

function recordKinds(members, path, kinds) {
  const known = kinds.filter(Boolean)
  if (known.length > 0) {
    const key = path === null ? null : JSON.stringify(path)
    const merged = new Set([ ...(members.get(key)?.kinds ?? []), ...known ])
    members.set(key, { path, kinds: Array.from(merged).sort(alphabetically) })
  }
}

function kindsAtPath(members, path) {
  const exact = members.get(JSON.stringify(path))?.kinds ?? []
  return path.length === 0 ? exact : [ ...exact, ...(members.get(null)?.kinds ?? []) ]
}

class MemberAccess {
  #bindings

  constructor(node, bindings) {
    this.#bindings = bindings
    const path = []
    let current = stableExpressionFor(node, bindings)
    while (current) {
      const step = this.#stepAt(current)
      if (!step || step.root === current) break

      path.unshift(...step.members)
      current = stableExpressionFor(step.root, bindings)
    }
    this.path = path
    this.root = current?.type === "Identifier" ? current : null
  }

  #stepAt(node) {
    if (node.type === "Identifier") return new DestructuredBindingPath(node, this.#bindings).possibleValue
    if (node.type !== "MemberExpression") return null

    const name = resolvedPublicMemberNameOf(node, this.#bindings)
    return name === null ? null : { members: [ name ], root: node.object }
  }
}

function hasPrefix(path, prefix) {
  return prefix.length < path.length && prefix.every((name, index) => path[index] === name)
}
