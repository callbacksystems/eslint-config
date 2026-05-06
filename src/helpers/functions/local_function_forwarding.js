import { CallInvocation } from "#helpers/objects/call_invocation"
import { ClassMemberResolver } from "#helpers/classes/class_member_resolver"
import { enclosingClass, isRegularMethod, isThisMember } from "#helpers/syntax/classes"
import { ClassThisBindings } from "#helpers/classes/class_this_bindings"
import { GlobalValueIdentity } from "#helpers/scope/global_value_identity"
import { hasDirectEvalIn } from "#helpers/scope/dynamic_scope"
import { isFunction } from "#helpers/syntax/functions"
import { MemberReads } from "#helpers/classes/member_reads"
import { resolvedMemberKeyOf, resolvedPublicMemberNameOf } from "#helpers/classes/resolved_member_key"
import { StableAliasGroups } from "#helpers/scope/stable_alias_groups"

const forwarding = {}
const FORWARDERS = new Set([ "call", "apply" ])
const forwardersByBindings = new WeakMap()

export class LocalFunctionForwarding {
  #bindings
  #cachedThisBindings
  #globals
  #cachedMemberReads
  #methods = new WeakMap()

  static for(bindings) {
    if (!forwardersByBindings.has(bindings)) forwardersByBindings.set(bindings, new LocalFunctionForwarding(bindings))
    return forwardersByBindings.get(bindings)
  }

  constructor(bindings) {
    this.#bindings = bindings
    this.#globals = new GlobalValueIdentity(bindings)
  }

  callFor(receiver) {
    const call = memberCallOf(receiver) ?? callTakingTarget(receiver)
    return call && this.invocationFor(call)?.callee === receiver ? call : null
  }

  invocationFor(call) {
    const invocation = new CallInvocation(call, this.#bindings, {
      isReflectApply: (callee) => this.#isReflectApply(callee)
    })
    const { callee } = invocation
    return invocation.isReflectForwarded || this.#forwardsTo(callee, call) ? invocation : null
  }

  #isReflectApply(callee) {
    return this.#globals.matches(callee, "Reflect", [ "apply" ])
  }

  #forwardsTo(receiver, call) {
    return receiver !== call.callee && this.#usesNativeForwarder(call.callee, { receiver })
  }

  #usesNativeForwarder(member, { receiver }) {
    return this.#owns(receiver, { at: member })
      && this.#globals.isIntrinsicUnmodifiedAt(member, "Function", [
        "prototype", resolvedPublicMemberNameOf(member, this.#bindings)
      ])
  }

  #owns(node, { at }) {
    if (isFunction(node)) return true
    return node.type === "Identifier" ? this.#ownsBinding(node, { at }) : this.#ownsMethod(node)
  }

  #ownsBinding(identifier, { at }) {
    const group = this.#aliases.groupFor(identifier)
    if (!group || !isFunction(group.root)) return false

    const reference = this.#aliases.referenceFor(identifier)
    return group.isConfinedAt({
      reference, ignoredReference: reference, target: at, policy: forwarding,
      isSafeReference: ({ identifier: node }) => this.#isSafeUse(node)
    })
  }

  get #aliases() {
    return StableAliasGroups.for(this.#bindings.sourceCode, this.#bindings)
  }

  #isSafeUse(node) {
    if (isCallTarget(node)) return true

    const call = memberCallOf(node)
    return call ? FORWARDERS.has(resolvedPublicMemberNameOf(call.callee, this.#bindings)) : this.#isReflectTarget(node)
  }

  #isReflectTarget(node) {
    const call = callTakingTarget(node)
    return Boolean(call) && this.#isReflectApply(call.callee)
  }

  #ownsMethod(node) {
    if (isThisMember(node)) {
      const method = this.#methodOf(node)
      if (isRegularMethod(method) && !this.#methods.has(method)) {
        this.#methods.set(method, this.#hasSafeMethodUses(method, enclosingClass(method)))
      }
      return this.#methods.get(method) === true
    } else {
      return false
    }
  }

  #methodOf(node) {
    const classNode = this.#thisBindings.classOf(node.object)
    if (classNode) {
      return ClassMemberResolver.for(this.#bindings)
        .resolutionInHierarchy(classNode, resolvedMemberKeyOf(node, this.#bindings), {
          access: node, isStatic: !this.#thisBindings.isInstanceOf(node.object, classNode), kind: "function"
        }).functionNode?.parent
    } else {
      return null
    }
  }

  get #thisBindings() {
    return this.#cachedThisBindings ??= new ClassThisBindings(this.#bindings.sourceCode.ast)
  }

  #hasSafeMethodUses(method, owner) {
    return !hasDirectEvalIn(this.#bindings.sourceCode, owner)
      && this.#memberReads.valuesFor(method, { owner, isStatic: method.static }).every((node) => this.#isSafeUse(node))
  }

  get #memberReads() {
    return this.#cachedMemberReads ??= new MemberReads(this.#bindings.sourceCode, this.#thisBindings)
  }
}

function memberCallOf(receiver) {
  const member = receiver.parent
  if (member?.type === "MemberExpression" && member.object === receiver) {
    return isCallTarget(member) ? member.parent : null
  } else {
    return null
  }
}

function isCallTarget(node) {
  return node.parent?.type === "CallExpression" && node.parent.callee === node
}

function callTakingTarget(node) {
  const { parent } = node
  return parent?.type === "CallExpression" && parent.arguments[0] === node ? parent : null
}
