import { CalleeResolver } from "#helpers/scope/callee_resolver"
import { GlobalValueIdentity } from "#helpers/scope/global_value_identity"
import { isFixedPrimitive } from "#helpers/syntax/literals"
import { isFunction } from "#helpers/syntax/functions"
import { NativeEvaluationInput } from "#helpers/flow/native_evaluation_input"
import { ObjectValueConfinement } from "#helpers/objects/object_value_confinement"
import { resolvedPublicMemberNameOf } from "#helpers/classes/resolved_member_key"
import { stableExpressionFor } from "#helpers/flow/stable_expression"

const THEN_PATHS = [ [ "prototype", "then" ], [ "prototype", "constructor" ], [ Symbol.species ] ]
const PHASES = [ "fulfilled", "rejected" ]
const UNDEFINED_INPUT = { args: [] }
const continuationsByBindings = new WeakMap()

export class NativePromiseContinuations {
  #bindings
  #cachedConfinement
  #globals
  #plans = new WeakMap()

  static for(bindings) {
    if (!continuationsByBindings.has(bindings)) {
      continuationsByBindings.set(bindings, new NativePromiseContinuations(bindings))
    }
    return continuationsByBindings.get(bindings)
  }

  constructor(bindings) {
    this.#bindings = bindings
    this.#globals = new GlobalValueIdentity(bindings)
  }

  handlersAt(call) {
    const operation = this.#operationAt(call)
    return operation.continuation ? this.#planFor(operation)?.handlers ?? [] : []
  }

  #operationAt(call) {
    return new NativePromiseCall(call, {
      bindings: this.#bindings,
      globals: this.#globals,
      isConfinedAt: (object, at) => this.#confinement.isSafeAt(object, at)
    })
  }

  get #confinement() {
    return this.#cachedConfinement ??= new ObjectValueConfinement(this.#bindings, {
      isTrackedReference: (identifier) => this.#isContinuationReceiver(identifier)
    })
  }

  #isContinuationReceiver(identifier) {
    const { parent } = identifier
    return parent.type === "MemberExpression" && parent.object === identifier && this.#isContinuationCallee(parent)
  }

  #isContinuationCallee(member) {
    const { parent } = member
    return parent.type === "CallExpression" && parent.callee === member
      && Boolean(this.#operationAt(parent).continuation)
  }

  #planFor(operation) {
    if (!this.#plans.has(operation.node)) {
      this.#unplannedFrom(operation).toReversed().forEach((step) => this.#planStep(step))
    }
    return this.#plans.get(operation.node)
  }

  #unplannedFrom(operation) {
    const pending = new Map()
    for (let step = operation; this.#isUnplanned(step, pending); step = this.#predecessorOf(step)) {
      pending.set(step.node, step)
    }
    return Array.from(pending.values())
  }

  #isUnplanned(step, pending) {
    return Boolean(step) && !this.#plans.has(step.node) && !pending.has(step.node)
  }

  #predecessorOf(step) {
    const { receiver } = step
    return receiver?.type === "CallExpression" ? this.#operationAt(receiver) : null
  }

  #planStep(step) {
    this.#plans.set(step.node, step.continuation ? this.#continuationPlanOf(step) : step.factoryPlan)
  }

  #continuationPlanOf(step) {
    const previous = this.#plans.get(step.receiver)
    return previous
      ? new PromiseContinuation(step.node, {
        method: step.continuation, bindings: this.#bindings, settled: previous.settled
      }).value
      : null
  }
}

class NativePromiseCall {
  #bindings
  #cachedContinuation
  #globals
  #isConfinedAt

  constructor(node, { bindings, globals, isConfinedAt }) {
    this.node = node
    this.#bindings = bindings
    this.#globals = globals
    this.#isConfinedAt = isConfinedAt
  }

  get receiver() {
    if (this.continuation) {
      const { object } = this.node.callee
      const value = stableExpressionFor(object, this.#bindings)
      return value !== object && !this.#isConfinedAt(object, this.node) ? object : value
    } else {
      return null
    }
  }

  get continuation() {
    if (this.#cachedContinuation === undefined) this.#cachedContinuation = this.#continuationName
    return this.#cachedContinuation
  }

  get factoryPlan() {
    const phase = this.#factoryPhase
    return phase ? { handlers: [], settled: { [phase]: inputFor(this.#factoryArgument) } } : null
  }

  get #continuationName() {
    const { callee } = this.node
    const name = callee.type === "MemberExpression" ? resolvedPublicMemberNameOf(callee, this.#bindings) : null
    if (name !== "then" && name !== "catch") return null

    return this.#hasNativeMethod(name) ? name : null
  }

  #hasNativeMethod(name) {
    const { callee } = this.node
    return THEN_PATHS.every((path) => this.#globals.isUnmodifiedAt(callee, "Promise", path))
      && (name === "then" || this.#globals.isUnmodifiedAt(callee, "Promise", [ "prototype", "catch" ]))
  }

  get #factoryPhase() {
    const { callee } = this.node
    if (callee.type !== "MemberExpression") return null
    if (this.#globals.matches(callee, "Promise", [ "reject" ])) return "rejected"

    return this.#resolvesPrimitive ? "fulfilled" : null
  }

  get #resolvesPrimitive() {
    const [ argument ] = this.node.arguments
    return this.#globals.matches(this.node.callee, "Promise", [ "resolve" ])
      && (!argument || new NativeEvaluationInput(argument, this.#bindings).isSafe)
  }

  get #factoryArgument() {
    const [ argument ] = this.node.arguments
    return argument?.type === "SpreadElement" ? this.node : argument
  }
}

function inputFor(argument, returnedBy = null) {
  return argument ? { args: [ argument ], returnedBy } : UNDEFINED_INPUT
}

class PromiseContinuation {
  #bindings
  #call
  #method
  #settled

  constructor(call, { method, bindings, settled }) {
    this.#bindings = bindings
    this.#call = call
    this.#method = method
    this.#settled = settled
  }

  get value() {
    return this.#branches.reduce((plan, branch) => this.#including(plan, branch), { handlers: [], settled: {} })
  }

  get #branches() {
    return PHASES.filter((phase) => this.#settled[phase]).map((phase) => new PromiseBranch({
      phase,
      callback: this.#callbackFor(phase),
      input: this.#settled[phase],
      bindings: this.#bindings,
      unknown: inputFor(this.#call)
    }))
  }

  #callbackFor(phase) {
    const [ first, second ] = this.#call.arguments
    if (this.#method === "catch") return phase === "rejected" ? first : null

    return phase === "fulfilled" || first?.type === "SpreadElement" ? first : second
  }

  #including(plan, branch) {
    const { handler, settled } = branch
    if (handler) plan.handlers.push(handler)
    for (const [ phase, input ] of Object.entries(settled)) {
      if (input) plan.settled[phase] = this.#mergeInputs(plan.settled[phase], input)
    }
    return plan
  }

  #mergeInputs(first, second) {
    return !first || first === second ? second : inputFor(this.#call)
  }
}

class PromiseBranch {
  #bindings
  #callback
  #input
  #phase
  #unknown

  constructor({ phase, callback, input, bindings, unknown }) {
    this.#phase = phase
    this.#callback = callback
    this.#input = input
    this.#bindings = bindings
    this.#unknown = unknown
    const functionNode = this.#functionFor(callback)
    this.handler = functionNode && !functionNode.generator ? { functionNode, input } : null
  }

  get settled() {
    if (this.#isPassThrough) return { [this.#phase]: this.#input }

    return this.handler
      ? new PromiseCallbackCompletion(this.handler, this.#unknown).settled
      : { fulfilled: this.#unknown, rejected: this.#unknown }
  }

  #functionFor(callback) {
    if (callback) {
      return isFunction(callback) ? callback : CalleeResolver.for(this.#bindings.sourceCode).functionFor(callback)
    } else {
      return null
    }
  }

  get #isPassThrough() {
    return !this.#callback || new NativeEvaluationInput(this.#callback, this.#bindings).isSafe
  }
}

class PromiseCallbackCompletion {
  #handler
  #unknown

  constructor(handler, unknown) {
    this.#handler = handler
    this.#unknown = unknown
  }

  get settled() {
    const { body } = this.#handler.functionNode
    if (body.type !== "BlockStatement") return this.#fulfilling(body)
    if (body.body.length === 0) return this.#fulfilling(null)

    return body.body.length === 1 ? this.#afterStatement(body.body[0]) : this.#uncertain
  }

  #fulfilling(result) {
    return { fulfilled: inputFor(result, this.#handler), rejected: this.#canReject(result) ? this.#unknown : null }
  }

  #canReject(result) {
    return this.#handler.functionNode.params.some((parameter) => parameter.type !== "Identifier")
      || (Boolean(result) && !isFixedPrimitive(result))
  }

  #afterStatement(statement) {
    if (statement.type === "ReturnStatement") return this.#fulfilling(statement.argument)
    return statement.type === "ThrowStatement"
      ? { rejected: inputFor(statement.argument, this.#handler) }
      : this.#uncertain
  }

  get #uncertain() {
    return { fulfilled: this.#unknown, rejected: this.#unknown }
  }
}
