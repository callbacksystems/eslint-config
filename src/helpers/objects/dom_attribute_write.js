import { resolvedPublicMemberNameOf } from "#helpers/classes/resolved_member_key"
import { asciiLowercaseOf } from "#helpers/strings/ascii"
import { NativeEvaluationInput } from "#helpers/flow/native_evaluation_input"
import { stableExpressionFor } from "#helpers/flow/stable_expression"
import { staticStringValueOf } from "#helpers/syntax/literals"

const REQUIRED_ARGUMENTS = new Map([
  [ "setAttribute", 2 ], [ "removeAttribute", 1 ], [ "toggleAttribute", 1 ],
  [ "setAttributeNS", 3 ], [ "removeAttributeNS", 2 ]
])
const NAMESPACED_METHODS = new Set([ "setAttributeNS", "removeAttributeNS" ])

export function domAttributeWriteOf(call, bindings) {
  const { callee, arguments: args } = call
  const method = callee.type === "MemberExpression" ? resolvedPublicMemberNameOf(callee, bindings) : null
  const required = REQUIRED_ARGUMENTS.get(method)
  return required && args.length >= required ? attributeWriteTo(callee.object, { method, args, bindings }) : null
}

function attributeWriteTo(target, { method, args, bindings }) {
  const namespaced = NAMESPACED_METHODS.has(method)
  const name = namespaced ? attributeWithoutNamespace(args, bindings) : args[0]
  if (!name || name.type === "SpreadElement") return null

  const text = staticStringValueOf(stableExpressionFor(name, bindings))
  return { target, name: namespaced ? text : asciiLowercaseOf(text) }
}

function attributeWithoutNamespace([ namespace, name ], bindings) {
  const value = stableExpressionFor(namespace, bindings)
  return value.type !== "SpreadElement" && canBeNoNamespace(value, bindings) ? name : null
}

function canBeNoNamespace(value, bindings) {
  const uri = staticStringValueOf(value)
  if (uri !== null) return uri === ""

  const input = new NativeEvaluationInput(value, bindings)
  return input.isNullish || !input.isSafe
}
