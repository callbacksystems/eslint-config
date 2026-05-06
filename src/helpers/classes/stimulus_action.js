import { enclosingStimulusController, isControllerInstanceContext } from "#helpers/classes/stimulus"
import { boundThisMemberKeyOf, classElementHolding, isRegularMethod } from "#helpers/syntax/classes"
import { CallInvocation } from "#helpers/objects/call_invocation"
import { CalleeResolver } from "#helpers/scope/callee_resolver"
import { GlobalValueIdentity } from "#helpers/scope/global_value_identity"
import { nodesIn } from "#helpers/syntax/ast"
import { resolvedPublicMemberNameOf } from "#helpers/classes/resolved_member_key"
import { isFunction } from "#helpers/syntax/functions"

const LIFECYCLE = /^(?:initialize|connect|disconnect)$|(?:Target|Outlet)(?:Connected|Disconnected)$|ValueChanged$/u
const programmaticActionsBySource = new WeakMap()

export function actionMemberAround(node, bindings) {
  const controller = enclosingStimulusController(node, bindings)
  return isControllerInstanceContext(node, controller)
    ? new ActionMember(classElementHolding(node, controller)).actionFor(bindings)
    : null
}

export function isPublicAction(member) {
  return new ActionMember(member).isPublic
}

export function isCalledOutsideStimulus(method, bindings) {
  const { sourceCode } = bindings
  if (!programmaticActionsBySource.has(sourceCode)) {
    programmaticActionsBySource.set(sourceCode, new ProgrammaticActions(bindings))
  }
  return programmaticActionsBySource.get(sourceCode).includes(method)
}

class ActionMember {
  #node

  constructor(node) {
    this.#node = node
  }

  actionFor(bindings) {
    const name = this.isPublic && !this.#node.value.generator ? resolvedPublicMemberNameOf(this.#node, bindings) : null
    return name && !LIFECYCLE.test(name) ? this.#node : null
  }

  get isPublic() {
    return Boolean(this.#node) && !this.#node.static && this.#node.accessibility !== "private"
      && this.#node.key?.type !== "PrivateIdentifier" && this.#isCallable
  }

  get #isCallable() {
    return isRegularMethod(this.#node) || (this.#node.type === "PropertyDefinition" && isFunction(this.#node.value))
  }
}

class ProgrammaticActions {
  #bindings
  #callees
  #functions = new Set()

  constructor(bindings) {
    this.#bindings = bindings
    this.#callees = new CalleeResolver(bindings.sourceCode)
    this.#index()
  }

  includes(method) {
    return this.#functions.has(method)
  }

  #index() {
    for (const node of nodesIn(this.#bindings.sourceCode)) {
      if (node.type === "CallExpression") this.#addCall(node)
      if (isEventHandlerAssignment(node, this.#bindings)) this.#add(this.#functionOf(node.right))
    }
  }

  #addCall(node) {
    this.#add(this.#functionOf(node.callee) ?? this.#forwardedFunctionOf(node))

    if (node.callee.type === "MemberExpression"
      && resolvedPublicMemberNameOf(node.callee, this.#bindings) === "addEventListener") {
      this.#add(this.#functionOf(node.arguments[1]))
    }
  }

  #add(functionNode) {
    if (functionNode) this.#functions.add(functionNode)
  }

  #functionOf(node) {
    return node ? this.#resolvedFunctionOf(this.#valueOf(node)) : null
  }

  #resolvedFunctionOf(value) {
    return isFunction(value) ? value : this.#callees.functionFor(unboundCalleeOf(value))
  }

  #valueOf(node) {
    return node.type === "Identifier" ? this.#bindings.stableValueFor(node) ?? node : node
  }

  #forwardedFunctionOf(call) {
    const { forwardedCallee } = new CallInvocation(call, this.#bindings, {
      isReflectApply: (callee) => new GlobalValueIdentity(this.#bindings).matches(callee, "Reflect", [ "apply" ])
    })
    return this.#functionOf(forwardedCallee)
  }
}

function isEventHandlerAssignment(node, bindings) {
  return node.type === "AssignmentExpression" && node.operator === "=" && node.left.type === "MemberExpression"
    && /^on[a-z]+$/u.test(resolvedPublicMemberNameOf(node.left, bindings) ?? "")
}

function unboundCalleeOf(node) {
  return boundThisMemberKeyOf(node) ? node.callee.object : node
}
