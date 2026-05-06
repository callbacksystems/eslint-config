import { CalleeResolver } from "#helpers/scope/callee_resolver"
import { ConstructionEffect } from "#helpers/flow/construction_effect"
import { enclosingFunction, isFunction } from "#helpers/syntax/functions"
import { GlobalValueIdentity } from "#helpers/scope/global_value_identity"
import { isThisMember } from "#helpers/syntax/classes"
import { LocalFunctionForwarding } from "#helpers/functions/local_function_forwarding"
import { resolvedPublicMemberNameOf } from "#helpers/classes/resolved_member_key"
import { sourceOfDestructuringPattern } from "#helpers/syntax/destructuring"
import { stableExpressionFor } from "#helpers/flow/stable_expression"
import { ThisDispatch } from "#helpers/flow/this_dispatch"

export class DatasetCallTargets {
  #bindings
  #cachedConstruction
  #cachedDispatch
  #calls = new WeakMap()
  #globals

  constructor(bindings) {
    this.#bindings = bindings
    this.#globals = new GlobalValueIdentity(bindings)
  }

  targetOf(node, caller) {
    switch (node.type) {
      case "CallExpression": return this.#callTargetOf(node)
      case "NewExpression": return this.#construction.constructorCallAt(node)
      default: return this.#iteratorTargetOf(node, caller)
    }
  }

  isRecursiveCall({ caller, callee }) {
    if (!this.#calls.has(caller)) this.#calls.set(caller, new Set())
    this.#calls.get(caller).add(callee)

    const reachable = new Set([ callee ])
    for (const target of reachable) {
      if (target === caller) return true

      this.#calls.get(target)?.forEach((next) => reachable.add(next))
    }
    return false
  }

  #callTargetOf(call) {
    return this.#directCallTargetOf(call) ?? this.#generatorAdvanceOf(call.callee) ?? this.#arrayFromIterationOf(call)
  }

  #directCallTargetOf(call) {
    const direct = this.#functionFor(call.callee)
    const invocation = direct ? call : LocalFunctionForwarding.for(this.#bindings).invocationFor(call)
    const functionNode = direct ?? (invocation && this.#functionFor(invocation.callee))
    return callTargetFor(functionNode, invocation?.arguments)
  }

  #functionFor(callee) {
    if (isFunction(callee)) return callee
    return isThisMember(callee) && !this.#dispatch.isExactFor(callee) ? null : this.#resolver.functionFor(callee)
  }

  get #dispatch() {
    return this.#cachedDispatch ??= new ThisDispatch(this.#bindings.sourceCode, {
      bindings: this.#bindings, resolver: this.#resolver
    })
  }

  get #resolver() {
    return CalleeResolver.for(this.#bindings.sourceCode)
  }

  #generatorAdvanceOf(callee) {
    if (this.#isNextMethod(callee)) {
      const target = this.#generatorTargetOf(callee.object)
      return target ? { ...target, generatorAdvance: target.iterator === callee.object ? "first" : "unknown" } : null
    } else {
      return null
    }
  }

  #isNextMethod(callee) {
    return callee.type === "MemberExpression" && resolvedPublicMemberNameOf(callee, this.#bindings) === "next"
  }

  #generatorTargetOf(receiver) {
    const iterator = stableExpressionFor(receiver, this.#bindings)
    const target = iterator?.type === "CallExpression" ? this.#directCallTargetOf(iterator) : null
    return target?.functionNode.generator ? { ...target, iterator } : null
  }

  #arrayFromIterationOf(call) {
    const iteration = this.#globals.matches(call.callee, "Array", [ "from" ]) && this.#iterationOf(call.arguments[0])
    return iteration ? { ...iteration, hasUnresolvedEffects: true } : null
  }

  #iterationOf(iterable, { isAsync = false, mayResume = false, advance = null, closesIterator = false } = {}) {
    const target = this.#generatorTargetOf(iterable)
    return canConsume(target, { isAsync })
      ? {
        ...target, mayResume, closesIterator,
        generatorAdvance: iterationModeOf(target.iterator, { iterable, advance })
      }
      : null
  }

  get #construction() {
    return this.#cachedConstruction ??= new ConstructionEffect(this.#bindings)
  }

  #iteratorTargetOf(node, caller) {
    switch (node.type) {
      case "ForOfStatement": return this.#iterationOf(node.right, { isAsync: node.await, mayResume: node.await })
      case "ArrayPattern": return this.#destructuringIterationOf(node, caller.advancesBeforeRead(node))
      case "SpreadElement": return this.#iterationOf(node.argument)
      case "YieldExpression": return this.#delegatedIterationOf(node, caller)
      default: return null
    }
  }

  #destructuringIterationOf(pattern, advancesBeforeRead) {
    return pattern.elements.length === 0
      ? null
      : this.#iterationOf(sourceOfDestructuringPattern(pattern), {
        advance: advancesBeforeRead ?? fixedLengthOf(pattern), closesIterator: advancesBeforeRead === null
      })
  }

  #delegatedIterationOf(node, { generatorAdvance, closesIterator }) {
    return this.#iterationOf(node.argument, { isAsync: enclosingFunction(node).async, advance: generatorAdvance,
      closesIterator })
  }
}

function callTargetFor(functionNode, args) {
  return functionNode ? { functionNode, args } : null
}

function canConsume(target, { isAsync }) {
  return Boolean(target) && (isAsync || !target.functionNode.async)
}

function iterationModeOf(iterator, { iterable, advance }) {
  return iterator === iterable ? advance ?? "iteration" : "iteration"
}

function fixedLengthOf(pattern) {
  return pattern.elements.at(-1)?.type === "RestElement" ? null : pattern.elements.length
}
