import { ClassMemberMap } from "#helpers/classes/class_member_map"
import { ClassInitializationContext } from "#helpers/classes/class_initialization_context"
import { ContextualClassResolution } from "#helpers/classes/contextual_class_resolution"
import { enclosingClass } from "#helpers/syntax/classes"

const ABSENT_MEMBER = { functionNode: null, isAbsent: true, isUnknown: false }
const UNKNOWN_MEMBER = { functionNode: null, isAbsent: false, isUnknown: true }

export class ClassMemberHierarchy {
  #membersOf
  #resolutionsBySuperclass = new WeakMap()

  constructor(membersOf) {
    this.#membersOf = membersOf
  }

  resolutionFor(classNode, { access, key, kind, superclassOf }) {
    const lookup = { cache: this.#cacheFor(superclassOf), membersOf: this.#membersOf, key, kind, superclassOf }
    return new ContextualClassResolution(new HierarchyInitialization(access),
      (initialization) => new MemberHierarchy(classNode, { ...lookup, initialization }).resolution).value
  }

  #cacheFor(superclassOf) {
    if (!this.#resolutionsBySuperclass.has(superclassOf)) {
      this.#resolutionsBySuperclass.set(superclassOf, new HierarchyResolutionCache())
    }
    return this.#resolutionsBySuperclass.get(superclassOf)
  }
}

class HierarchyInitialization {
  isDeferred = false

  #contexts = new Map()

  constructor(access) {
    for (let owner = enclosingClass(access); owner; owner = enclosingClass(owner)) {
      const context = new ClassInitializationContext(access, owner)
      if (context.element) this.#contexts.set(owner, context)
    }
  }

  get isEmpty() {
    return this.#contexts.size === 0
  }

  beforeFor(classNode) {
    const context = this.#contexts.get(classNode)
    if (context?.isDeferred) this.isDeferred = true
    return context?.element ?? null
  }
}

class MemberHierarchy {
  #cache
  #cacheableClasses = []
  #current
  #initialization
  #isCacheable
  #key
  #kind
  #membersOf
  #superclassOf
  #visited = new WeakSet()

  constructor(classNode, { cache, initialization, key, kind, membersOf, superclassOf }) {
    this.#cache = cache
    this.#current = classNode
    this.#initialization = initialization
    this.#isCacheable = initialization?.isEmpty ?? true
    this.#key = key
    this.#kind = kind
    this.#membersOf = membersOf
    this.#superclassOf = superclassOf
  }

  get resolution() {
    while (this.#canAdvance) {
      const resolution = this.#currentResolution
      if (resolution) return this.#remember(resolution)

      this.#advance()
      if (this.#current?.isUnknown) return this.#remember(UNKNOWN_MEMBER)
    }
    return this.#remember(this.#current ? UNKNOWN_MEMBER : ABSENT_MEMBER)
  }

  get #canAdvance() {
    return Boolean(this.#current) && !this.#visited.has(this.#current)
  }

  get #currentResolution() {
    this.#visited.add(this.#current)
    return this.#cachedResolution ?? this.#ownResolution
  }

  get #cachedResolution() {
    return this.#isCacheable ? this.#resolutionRememberedForCurrent : null
  }

  get #resolutionRememberedForCurrent() {
    this.#cacheableClasses.push(this.#current)
    return this.#cache.get(this.#current, this.#key, this.#kind)
  }

  get #ownResolution() {
    const resolution = this.#membersOf(this.#current)
      .resolutionFor(this.#key, this.#kind, { before: this.#initialization?.beforeFor(this.#current) })
    return !resolution.isAbsent || this.#key.isPrivate ? resolution : null
  }

  #remember(resolution) {
    this.#cacheableClasses.forEach((classNode) =>
      this.#cache.set(classNode, this.#key, { kind: this.#kind, resolution }))
    return resolution
  }

  #advance() {
    this.#current = this.#superclassOf(this.#current)
  }
}

class HierarchyResolutionCache {
  #byClass = new WeakMap()

  get(classNode, key, kind) {
    return this.#byClass.get(classNode)?.get(key)?.get(kind) ?? null
  }

  set(classNode, key, { kind, resolution }) {
    if (!this.#byClass.has(classNode)) this.#byClass.set(classNode, new ClassMemberMap())
    const byKind = this.#byClass.get(classNode)
    if (!byKind.has(key)) byKind.set(key, new Map())
    byKind.get(key).set(kind, resolution)
  }
}
