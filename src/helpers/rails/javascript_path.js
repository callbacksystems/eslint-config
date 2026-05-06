export function javascriptPathOf(filename) {
  return filename.replaceAll("\\", "/").match(/(?:^|\/)app\/javascript\/(.+)$/u)?.[1] ?? null
}
