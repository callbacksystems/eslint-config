import { memberWriteOperationOf } from "#helpers/classes/member_write_targets"
import { FunctionSuspensions } from "#helpers/flow/function_suspensions"
import { ownNodesIn } from "#helpers/syntax/functions"
import { contains } from "#helpers/syntax/ranges"

const IMMEDIATE_OPERATIONS = new Set([ "ArrayPattern", "CallExpression", "NewExpression", "ForOfStatement" ])

export class DatasetInvocation {
  #timing

  static forCall(functionNode, { values, mayResume, generatorAdvance, closesIterator, execution }) {
    const timing = new DatasetCallScope(functionNode, { mayResume, generatorAdvance, closesIterator, execution })
    return new DatasetInvocation(functionNode, values, timing)
  }

  constructor(functionNode, values, timing) {
    this.functionNode = functionNode
    this.values = values
    this.#timing = timing
  }

  get signature() {
    return `${this.values.signature}:${this.#timing.mayResume}:${this.generatorAdvance}:${this.closesIterator}`
  }

  get generatorAdvance() {
    return this.#timing.generatorAdvance
  }

  get closesIterator() {
    return this.#timing.closesIterator
  }

  advancesBeforeRead(pattern) {
    return this.#timing.advancesBeforeRead?.(pattern) ?? null
  }

  canResumeAfter(call) {
    return this.#timing.canResumeAfter(call)
  }

  get writes() {
    return ownNodesIn(this.functionNode, {
      initializers: this.#timing.generatorAdvance ? [] : this.values.initializersIn(this.functionNode),
      includesBody: !this.functionNode.generator || Boolean(this.#timing.generatorAdvance)
    }).filter((node) => this.#includes(node))
  }

  #includes(node) {
    const operation = writeOperationOf(node)
    return Boolean(operation) && this.#timing.precedesRead(operation)
  }
}

class DatasetCallScope {
  #advanceLimit
  #suspensions
  #yields

  constructor(functionNode, { mayResume, generatorAdvance, closesIterator, execution }) {
    this.generatorAdvance = generatorAdvance
    this.mayResume = mayResume
    this.closesIterator = closesIterator
    this.#advanceLimit = typeof generatorAdvance === "number" ? generatorAdvance : null
    this.#suspensions = FunctionSuspensions.for(functionNode, execution)
    this.#yields = generatorAdvance === "first" || this.#advanceLimit
      ? FunctionSuspensions.forYields(functionNode, execution)
      : null
  }

  canResumeAfter() {
    return this.mayResume
  }

  precedesRead(operation) {
    const boundary = operation.type === "ArrayPattern" ? operation.parent : operation
    return (this.mayResume || this.#suspensions.canRunBeforeSuspending(boundary))
      && this.#canRunDuringIteration(boundary)
  }

  #canRunDuringIteration(operation) {
    const times = this.#advanceLimit ?? 1
    return !this.#yields || this.#yields.canRunBeforeSuspending(operation, { times })
      || (this.#advanceLimit && this.closesIterator && this.#canRunWhileClosing(operation))
  }

  #canRunWhileClosing(operation) {
    return this.#yields.some((suspension) => {
      const finalizer = closingFinalizerOf(operation, suspension)
      return finalizer && this.#yields.canRunBeforeSuspending(suspension, { times: this.#advanceLimit })
        && this.#yields.canRunBeforeSuspending(operation, { within: finalizer })
    })
  }
}

function closingFinalizerOf(operation, suspension) {
  for (let section = operation; section.parent; section = section.parent) {
    if (isFinalizer(section) && suspensionIsProtectedBy(suspension, section)) return section
  }
  return null
}

function isFinalizer(node) {
  return node.parent.type === "TryStatement" && node.parent.finalizer === node
}

function suspensionIsProtectedBy(suspension, finalizer) {
  return contains(finalizer.parent, suspension) && !contains(finalizer, suspension)
}

function writeOperationOf(node) {
  if (IMMEDIATE_OPERATIONS.has(node.type) || consumesIterator(node)) return node

  return node.type === "MemberExpression" ? memberWriteOperationOf(node) : null
}

function consumesIterator(node) {
  return node.type === "YieldExpression"
    ? node.delegate
    : node.type === "SpreadElement" && node.parent.type !== "ObjectExpression"
}
