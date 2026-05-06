export function* valueLeavesFrom(roots, valuesOf) {
  const candidates = new Set(roots)
  for (const node of candidates) {
    const values = valuesOf(node)
    if (values) values.forEach((value) => candidates.add(value))
    else yield node
  }
}
