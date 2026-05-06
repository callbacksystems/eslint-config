import { resolvedPublicMemberNameOf } from "#helpers/classes/resolved_member_key"

export class CallInvocation {
  #bindings
  #call
  #cachedReflectForwarding
  #isReflectApply

  constructor(call, bindings, { isReflectApply }) {
    this.#call = call
    this.#bindings = bindings
    this.#isReflectApply = isReflectApply
  }

  get arguments() {
    if (this.isReflectForwarded) return this.#call.arguments[2].elements
    if (this.#isCallForwarded) return this.#call.arguments.slice(1)
    if (this.#isApplyForwarded) return this.#call.arguments[1].elements
    return this.#call.arguments
  }

  get isReflectForwarded() {
    return this.#cachedReflectForwarding ??= this.#hasReflectArguments && this.#isReflectApply(this.#call.callee)
  }

  get callee() {
    if (this.isReflectForwarded) return this.#call.arguments[0]
    if (this.#isCallForwarded || this.#isApplyForwarded) return this.#call.callee.object
    return this.#call.callee
  }

  get forwardedCallee() {
    if (this.#isReflectApply(this.#call.callee)) {
      return isPlainArgument(this.#call.arguments[0]) ? this.#call.arguments[0] ?? null : null
    }
    if (this.#memberName === "call" || this.#memberName === "apply") return this.#call.callee.object

    return null
  }

  isExactFor(globals, contract) {
    if (this.isReflectForwarded) return globals.isUnmodifiedAt(this.#call.callee, "Reflect", [ "apply" ])
    if (this.#isCallForwarded) return this.#hasExactFunctionForwarder(globals, contract, "call")
    if (this.#isApplyForwarded) return this.#hasExactFunctionForwarder(globals, contract, "apply")
    return true
  }

  get #isCallForwarded() {
    return this.#memberName === "call" && isPlainArgument(this.#call.arguments[0])
  }

  get #memberName() {
    const { callee } = this.#call
    return callee.type === "MemberExpression" ? resolvedPublicMemberNameOf(callee, this.#bindings) : null
  }

  get #isApplyForwarded() {
    return this.#memberName === "apply"
      && this.#call.arguments[1]?.type === "ArrayExpression"
      && this.#call.arguments.slice(0, 2).every(isPlainArgument)
      && this.#call.arguments[1].elements.every(isPlainArgument)
  }

  get #hasReflectArguments() {
    return this.#call.arguments[2]?.type === "ArrayExpression"
      && this.#call.arguments.slice(0, 3).every(isPlainArgument)
  }

  #hasExactFunctionForwarder(globals, { globalName, memberName }, forwarder) {
    return globals.isUnmodifiedAt(this.#call.callee, globalName, [ memberName, forwarder ])
      && globals.isIntrinsicUnmodifiedAt(this.#call.callee, "Function", [ "prototype", forwarder ])
  }
}

function isPlainArgument(argument) {
  return !isSpreadElement(argument)
}

function isSpreadElement(argument) {
  return argument?.type === "SpreadElement"
}
