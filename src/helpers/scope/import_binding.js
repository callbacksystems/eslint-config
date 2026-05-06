import { resolvedPublicMemberNameOf } from "#helpers/classes/resolved_member_key"

export function importBindingOf(node, bindings) {
  if (node?.type !== "Identifier") return null

  const [ definition ] = bindings.variableFor(node)?.defs ?? []
  return definition?.type === "ImportBinding" ? definition : null
}

export function importedNameFrom(node, { source, bindings }) {
  if (node?.type === "MemberExpression") return nameOfNamespaceMember(node, { source, bindings })

  const definition = importBindingOf(node, bindings)
  return definition?.parent.source.value === source ? importedNameOf(definition.node) : null
}

export function importedNameOf(specifier) {
  const imported = specifier?.imported
  if (imported) return imported.type === "Identifier" ? imported.name : imported.value

  return specifier?.type === "ImportDefaultSpecifier" ? "default" : null
}

function nameOfNamespaceMember(node, { source, bindings }) {
  const definition = importBindingOf(node.object, bindings)
  return definition?.parent.source.value === source && definition.node.type === "ImportNamespaceSpecifier"
    ? resolvedPublicMemberNameOf(node, bindings)
    : null
}
