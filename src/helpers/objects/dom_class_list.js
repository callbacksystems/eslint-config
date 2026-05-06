import { resolvedPublicMemberNameOf } from "#helpers/classes/resolved_member_key"
import { stableExpressionFor } from "#helpers/flow/stable_expression"

const CLASS_LIST_WRITES = new Map([ [ "add", Infinity ], [ "remove", Infinity ], [ "replace", 2 ], [ "toggle", 1 ] ])

export function possibleClassListWriteOf(call, bindings) {
  const { callee } = call
  if (callee.type === "MemberExpression") {
    const limit = tokenLimitOf(resolvedPublicMemberNameOf(callee, bindings), callee)
    return limit ? { receiver: callee.object, tokens: call.arguments.slice(0, limit) } : null
  } else {
    return null
  }
}

export function classListElementOf(node, bindings) {
  const member = stableExpressionFor(node, bindings)
  return member?.type === "MemberExpression" && resolvedPublicMemberNameOf(member, bindings) === "classList"
    ? member.object
    : null
}

function tokenLimitOf(name, { computed }) {
  return name === null && computed ? Infinity : CLASS_LIST_WRITES.get(name)
}
