import { stableExpressionFor } from "#helpers/flow/stable_expression"
import { staticStringValueOf } from "#helpers/syntax/literals"

const ROUTE_PREFIX = /^\/[^/\\\s?#]/u
const ROOT_SUFFIX_PREFIX = /^\/[?#]/u
const PREFIX_LENGTH = 2
const UNKNOWN_PREFIX = { text: "", isComplete: false }

export class RoutePrefix {
  #bindings
  #cachedPrefix
  #node

  static isConcatenation(node) {
    return node?.type === "BinaryExpression" && node.operator === "+"
  }

  constructor(node, bindings) {
    this.#node = node
    this.#bindings = bindings
  }

  get isRoute() {
    return this.isPath || this.#isRootRoute
  }

  get isPath() {
    return ROUTE_PREFIX.test(this.text)
  }

  get text() {
    return this.#prefix.text
  }

  get #isRootRoute() {
    return ROOT_SUFFIX_PREFIX.test(this.text) || (this.text === "/" && this.#prefix.isComplete)
  }

  get #prefix() {
    return this.#cachedPrefix ??= new PrefixWalk(this.#node, this.#bindings).prefix
  }
}

class PrefixWalk {
  #active = new WeakSet()
  #bindings
  #pending = []
  #prefixes = new WeakMap()
  #root

  constructor(node, bindings) {
    this.#bindings = bindings
    this.#root = stableExpressionFor(node, bindings)
    this.#enter(this.#root)
  }

  get prefix() {
    while (this.#pending.length > 0) this.#visit(this.#pending.at(-1))
    return this.#prefixes.get(this.#root)
  }

  #enter(node) {
    this.#active.add(node)
    this.#pending.push(new PrefixFrame(node))
  }

  #visit(frame) {
    const part = frame.nextPart
    if (part) this.#visitPart(stableExpressionFor(part, this.#bindings), frame)
    else this.#finish(frame)
  }

  #visitPart(node, frame) {
    const prefix = this.#knownPrefixOf(node)
    if (prefix) frame.append(prefix)
    else this.#enter(node)
  }

  #knownPrefixOf(node) {
    return this.#prefixes.get(node) ?? (this.#active.has(node) ? UNKNOWN_PREFIX : null)
  }

  #finish(frame) {
    this.#prefixes.set(frame.node, frame.prefix)
    this.#active.delete(frame.node)
    this.#pending.pop()
  }
}

class PrefixFrame {
  #isComplete = true
  #offset = 0
  #parts
  #text = ""

  constructor(node) {
    this.node = node
    this.#parts = partsOf(node)
    if (this.#parts.length === 0) {
      const literal = literalTextOf(node)
      this.#text = literal?.slice(0, PREFIX_LENGTH) ?? ""
      this.#isComplete = literal !== null && literal.length <= PREFIX_LENGTH
    }
  }

  get nextPart() {
    return this.#isComplete && this.#text.length < PREFIX_LENGTH ? this.#parts[this.#offset] : null
  }

  get prefix() {
    return { text: this.#text, isComplete: this.#isComplete && this.#offset === this.#parts.length }
  }

  append({ text, isComplete }) {
    const remaining = PREFIX_LENGTH - this.#text.length
    this.#text += text.slice(0, remaining)
    this.#isComplete = isComplete && text.length <= remaining
    this.#offset += 1
  }
}

function partsOf(node) {
  if (RoutePrefix.isConcatenation(node)) return [ node.left, node.right ]
  return node.type === "TemplateLiteral"
    ? node.quasis.flatMap((part, index) => [ part, node.expressions[index] ].filter(Boolean))
    : []
}

function literalTextOf(node) {
  return node.type === "TemplateElement" ? node.value.cooked : staticStringValueOf(node)
}
