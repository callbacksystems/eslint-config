// Parameters that only belong to an action can be declared on its submitter and read on event.params.

import { memberWriteOperationOf } from "#helpers/classes/member_write_targets"
import { actionMemberAround, isCalledOutsideStimulus } from "#helpers/classes/stimulus_action"
import { DatasetCallTargets } from "#helpers/classes/dataset_call_targets"
import { DatasetInvocation } from "#helpers/classes/dataset_invocation"
import { ExecutionDominance } from "#helpers/flow/execution_dominance"
import { FunctionSuspensions } from "#helpers/flow/function_suspensions"
import { contains } from "#helpers/syntax/ranges"
import { domAttributeWriteOf } from "#helpers/objects/dom_attribute_write"
import { enclosingFunction } from "#helpers/syntax/functions"
import { LocalCallSites } from "#helpers/functions/local_call_sites"
import { NativePromiseContinuations } from "#helpers/flow/native_promise_continuations"
import { repeatedAncestorsOf } from "#helpers/flow/repeated_ancestors"
import { reportProblem } from "#helpers/eslint/report"
import { StimulusActionValues } from "#helpers/classes/stimulus_action_values"
import { stimulusBindingsFor } from "#helpers/classes/stimulus"
import { resolvedPublicMemberNameOf } from "#helpers/classes/resolved_member_key"
import { StandardPropertyWrites } from "#helpers/objects/standard_property_writes"

export default {
  meta: {
    type: "suggestion",
    docs: { description: "Prefer Stimulus action params for data read from the action's current target" },
    schema: [],
    messages: {
      params: "Pass this argument as a Stimulus action parameter and capture it from event.params at action entry. "
        + "Encode the attribute value as a JSON string when the JavaScript needs the original string."
    }
  },
  create(context) {
    const bindings = stimulusBindingsFor(context)
    return { MemberExpression: (node) => reportProblem(context, new ActionDataset(node, bindings)) }
  }
}

class ActionDataset {
  #node
  #bindings
  #cachedAction
  #cachedReadKey
  #cachedValues

  constructor(node, bindings) {
    this.#node = node
    this.#bindings = bindings
  }

  get problem() {
    return this.#isPresent ? { node: this.#node, messageId: "params" } : null
  }

  get #isPresent() {
    return this.#isDataset && this.#readsParameter && this.#readsCurrentTarget && !this.#hasPrecedingWrite
  }

  get #isDataset() {
    return resolvedPublicMemberNameOf(this.#node, this.#bindings) === "dataset"
  }

  get #readsParameter() {
    const { parent } = this.#node
    return parent.type === "MemberExpression" && parent.object === this.#node
      && this.#readKey !== null && !memberWriteOperationOf(parent)
  }

  get #readKey() {
    return this.#cachedReadKey ??= resolvedPublicMemberNameOf(this.#node.parent, this.#bindings)
  }

  get #readsCurrentTarget() {
    return this.#event?.type === "Identifier" && this.#values.isDefinitely(this.#node.object, "target")
      && !isCalledOutsideStimulus(this.#action, this.#bindings)
  }

  get #event() {
    return this.#action?.params[0]
  }

  get #action() {
    return this.#cachedAction ??= actionMemberAround(this.#node, this.#bindings)?.value
  }

  get #values() {
    return this.#cachedValues ??= StimulusActionValues.forEvent(this.#event, this.#bindings)
  }

  get #hasPrecedingWrite() {
    return new DatasetWrites(this.#node, { bindings: this.#bindings, readKey: this.#readKey })
      .hasWriteIn(this.#action, this.#values)
  }
}

class DatasetWrites {
  #bindings
  #targets
  #execution
  #continuations
  #pending = []
  #read
  #readKey
  #visited = new WeakMap()

  constructor(read, { bindings, readKey }) {
    this.#bindings = bindings
    this.#targets = new DatasetCallTargets(bindings)
    this.#execution = new ExecutionDominance(bindings.sourceCode.ast)
    this.#continuations = NativePromiseContinuations.for(bindings)
    this.#read = read
    this.#readKey = readKey
  }

  hasWriteIn(action, values) {
    for (const scope of this.#readScopesWithin(action)) {
      if (this.#hasWriteIn(new DatasetInvocation(scope.functionNode, values, scope))) return true
    }
    return this.#hasWriteAmongCalls
  }

  *#readScopesWithin(action) {
    let sites = [ new DatasetReadPosition(this.#read) ]
    for (let current = enclosingFunction(this.#read);; current = enclosingFunction(current)) {
      const scope = new DatasetReadScope(current, { sites, bindings: this.#bindings, execution: this.#execution })
      yield scope

      if (current === action) return

      sites = scope.parentSites
    }
  }

  #hasWriteIn(invocation) {
    return invocation.writes.some((node) => this.#execution.isReachable(node)
      && this.#writesAt(node, invocation))
  }

  #writesAt(node, invocation) {
    const target = this.#targets.targetOf(node, invocation)
    this.#enqueueCall(node, { target, caller: invocation })
    switch (node.type) {
      case "CallExpression":
        return this.#callMayWrite(node, {
          values: invocation.values, isUnresolved: !target || target.hasUnresolvedEffects
        })
      case "NewExpression": return !target && hasUncertainCallEffect(node, invocation.values)
      case "MemberExpression":
        return invocation.values.canBe(node.object, "dataset")
          && this.#matchesReadKey(resolvedPublicMemberNameOf(node, this.#bindings))
      default: return false
    }
  }

  #enqueueCall(call, { target, caller }) {
    if (target?.functionNode) {
      const { functionNode: callee, args } = target
      this.#enqueueFunction(callee, {
        values: caller.values.forCall(callee, {
          args, isRecursive: this.#targets.isRecursiveCall({ caller: caller.functionNode, callee })
        }),
        generatorAdvance: target.generatorAdvance,
        closesIterator: target.closesIterator,
        mayResume: target.mayResume || caller.canResumeAfter(call)
      })
    } else if (call.type === "CallExpression" && caller.canResumeAfter(call)) {
      this.#enqueueContinuations(call, caller)
    }
  }

  #enqueueFunction(functionNode, options) {
    this.#enqueue(DatasetInvocation.forCall(functionNode, { ...options, execution: this.#execution }))
  }

  #enqueue(invocation) {
    const { functionNode } = invocation
    if (!this.#visited.has(functionNode)) this.#visited.set(functionNode, new Set())
    const visited = this.#visited.get(functionNode)
    const { signature } = invocation
    if (!visited.has(signature)) {
      visited.add(signature)
      this.#pending.push(invocation)
    }
  }

  #enqueueContinuations(call, caller) {
    for (const handler of this.#continuations.handlersAt(call)) {
      const { functionNode: callee } = handler
      this.#enqueueFunction(callee, {
        mayResume: true,
        values: caller.values.forContinuation(handler, {
          isRecursive: this.#targets.isRecursiveCall({ caller: caller.functionNode, callee })
        })
      })
    }
  }

  #callMayWrite(call, { values, isUnresolved }) {
    const attribute = domAttributeWriteOf(call, this.#bindings)
    if (attribute) return values.canBe(attribute.target, "target") && this.#matchesDatasetAttribute(attribute.name)

    const writes = new StandardPropertyWrites(call, this.#bindings)
    return writes.isRecognized
      ? writes.receiverWrites.some(({ name, target }) => values.canBe(target, "dataset") && this.#matchesReadKey(name))
      : isUnresolved && hasUncertainCallEffect(call, values)
  }

  #matchesDatasetAttribute(name) {
    return name === null || (name.startsWith("data-") && this.#matchesReadKey(datasetKeyOf(name)))
  }

  #matchesReadKey(name) {
    return name === null || name === this.#readKey
  }

  get #hasWriteAmongCalls() {
    while (this.#pending.length > 0) {
      if (this.#hasWriteIn(this.#pending.pop())) return true
    }
    return false
  }
}

class DatasetReadPosition {
  #site

  constructor(site, { canSuspendAfterEntry = false } = {}) {
    this.#site = site
    this.canSuspendAfterEntry = canSuspendAfterEntry
  }

  isAfter(operation) {
    if (operation.type === "ArrayPattern") {
      return this.destructuringElementOf(operation) !== -1 || this.isAfter(operation.parent)
    }

    return this.#startsAfter(operation) || this.#isInLoopWithTarget(operation)
      || sharesRepeatedAncestor(operation, this.#site)
  }

  destructuringElementOf(pattern) {
    return pattern.elements.findIndex((element) => contains(element, this.#site))
  }

  #startsAfter(operation) {
    const end = operation.range[1]
    return this.#site.type === "CallExpression" ? end < this.#site.range[1] : end <= this.#site.range[0]
  }

  #isInLoopWithTarget(operation) {
    return (operation.type === "ForOfStatement" || operation.type === "ForInStatement")
      && contains(operation.body, this.#site)
  }
}

function sharesRepeatedAncestor(first, second) {
  const loops = repeatedAncestorsOf(second)
  return repeatedAncestorsOf(first).some((loop) => loops.includes(loop))
}

class DatasetReadScope {
  #bindings
  #execution
  #sites

  constructor(functionNode, { bindings, execution, sites }) {
    this.functionNode = functionNode
    this.#bindings = bindings
    this.#execution = execution
    this.#sites = sites
  }

  precedesRead = (operation) => precedesReadAtAny(operation, this.#sites)

  advancesBeforeRead(pattern) {
    const sites = this.#sites?.filter((site) => site.isAfter(pattern)) ?? []
    const elements = sites.map((site) => site.destructuringElementOf(pattern))
    return elements.length > 0 && elements.every((index) => index >= 0)
      ? advancesThrough(pattern, Math.max(...elements))
      : null
  }

  canResumeAfter(call) {
    return this.#hasDeferredReadAfter(call) || this.#suspensions.some((node) => this.#canSuspendBetween(call, node))
  }

  get parentSites() {
    return this.#sites?.length ? this.#callerSites : this.#sites
  }

  #hasDeferredReadAfter(call) {
    return this.#sites === null || this.#sites.some((site) => site.canSuspendAfterEntry && site.isAfter(call))
  }

  get #suspensions() {
    return FunctionSuspensions.for(this.functionNode, this.#execution)
  }

  #canSuspendBetween(call, suspension) {
    return this.precedesRead(suspension) && canResumeAfterCall(call, suspension)
  }

  get #callerSites() {
    const calls = LocalCallSites.for(this.#bindings).withinParentOf(this.functionNode)
    const canSuspend = this.#canSuspendBeforeRead
    return canSuspend && calls?.some((call) => call.parent?.type !== "AwaitExpression")
      ? null
      : calls?.map((call) => new DatasetReadPosition(call, { canSuspendAfterEntry: canSuspend })) ?? null
  }

  get #canSuspendBeforeRead() {
    return this.#sites.some((site) => site.canSuspendAfterEntry) || this.#suspensions.some(this.precedesRead)
  }
}

function precedesReadAtAny(operation, sites) {
  return sites === null || sites.some((site) => site.isAfter(operation))
}

function advancesThrough(pattern, index) {
  return pattern.elements[index]?.type === "RestElement" ? null : index + 1
}

function canResumeAfterCall(call, suspension) {
  return suspension.range[1] >= call.range[1] || sharesRepeatedAncestor(call, suspension)
}

function hasUncertainCallEffect(call, values) {
  return values.exposesActionState(call.arguments) || hasMutableReceiver(call.callee, values)
}

function hasMutableReceiver(callee, values) {
  return callee.type === "MemberExpression" && (values.canBe(callee.object, "target")
    || values.canBe(callee.object, "dataset"))
}

function datasetKeyOf(attribute) {
  return attribute.slice("data-".length).replaceAll(/-([a-z])/gu, (_match, letter) => letter.toUpperCase())
}
