import { ownNodesIn } from "#helpers/syntax/functions"
import { contains } from "#helpers/syntax/ranges"

const indexes = new WeakMap()
const yieldIndexes = new WeakMap()
const EVALUATION_WRAPPERS = new Set([
  "ExpressionStatement", "NewExpression", "ReturnStatement", "SequenceExpression", "ThrowStatement",
  "VariableDeclaration"
])

export class FunctionSuspensions {
  #cachedBoundaries
  #delayed = new WeakSet()
  #positions
  #suspensions
  #execution

  static for(functionNode, execution) {
    if (!indexes.has(functionNode)) {
      const isBoundary = functionNode.async ? isSuspension : null
      indexes.set(functionNode, new FunctionSuspensions(functionNode, execution, isBoundary))
    }
    return indexes.get(functionNode)
  }

  static forYields(functionNode, execution) {
    if (!yieldIndexes.has(functionNode)) {
      yieldIndexes.set(functionNode, new FunctionSuspensions(functionNode, execution, isYield))
    }
    return yieldIndexes.get(functionNode)
  }

  constructor(functionNode, execution, isBoundary) {
    this.#execution = execution
    this.#positions = execution.positions
    this.#suspensions = isBoundary
      ? ownNodesIn(functionNode).filter((node) => isBoundary(node) && execution.isReachable(node)).toArray()
      : []
    this.#suspensions.forEach((node) => this.#record(node))
  }

  some(predicate) {
    return this.#suspensions.some(predicate)
  }

  canRunBeforeSuspending(operation, { times = 1, within = null } = {}) {
    return times === 1 && !within
      ? this.#canRunBeforeFirstSuspension(operation)
      : this.#boundaries.filter((boundary) => boundary.precedes(operation, within)).length < times
  }

  #record(node) {
    this.#positions.add(node)
    for (const waiting of waitingOperationsAfter(node)) {
      this.#positions.add(waiting)
      this.#delayed.add(waiting)
    }
  }

  #canRunBeforeFirstSuspension(operation) {
    return !this.#delayed.has(operation) && !this.#positions.hasBefore(operation)
      && this.#suspensions.every((node) => !isAfterIterationStarts(operation, node))
  }

  get #boundaries() {
    return this.#cachedBoundaries ??= this.#suspensions.map((node) => new SuspensionBoundary(node, this.#execution))
  }
}

function isSuspension(node) {
  return node.type === "AwaitExpression" || (node.type === "ForOfStatement" && node.await)
}

function isYield(node) {
  return node.type === "YieldExpression" && !node.delegate
}

function* waitingOperationsAfter(node) {
  let boundary = node
  while (hasWaitingParent(boundary)) {
    boundary = boundary.parent
    yield boundary
  }
}

function hasWaitingParent(node) {
  const { parent } = node
  switch (parent.type) {
    case "AssignmentExpression": return parent.operator === "=" && parent.right === node
    case "VariableDeclarator": return parent.init === node
    case "CallExpression": return !parent.optional || parent.callee === node
    default: return EVALUATION_WRAPPERS.has(parent.type)
  }
}

function isAfterIterationStarts(operation, node) {
  return node.type === "ForOfStatement" && contains(node, operation) && !contains(node.right, operation)
}

class SuspensionBoundary {
  #node
  #positions
  #waiting

  constructor(node, execution) {
    this.#node = node
    this.#waiting = new Set(waitingOperationsAfter(node))
    this.#positions = execution.positions
    this.#positions.add(node)
    this.#waiting.forEach((operation) => this.#positions.add(operation))
  }

  precedes(operation, within) {
    return (!within || contains(within, this.#node))
      && (this.#waiting.has(operation) || this.#positions.hasBefore(operation))
  }
}
