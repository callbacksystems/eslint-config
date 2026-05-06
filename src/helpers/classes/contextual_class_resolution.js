const UNKNOWN_MEMBER = { functionNode: null, isAbsent: false, isUnknown: true }

export class ContextualClassResolution {
  #initialization
  #lookup

  constructor(initialization, lookup) {
    this.#initialization = initialization
    this.#lookup = lookup
  }

  get value() {
    const partial = this.#lookup(this.#initialization)
    return this.#initialization.isDeferred && !isSameResolution(partial, this.#lookup(null)) ? UNKNOWN_MEMBER : partial
  }
}

function isSameResolution(first, second) {
  return first.functionNode === second.functionNode
    && first.isAbsent === second.isAbsent && first.isUnknown === second.isUnknown
}
