import { ActionValueExpressions } from "#helpers/classes/action_value_expressions"
import { alphabetically, byPosition } from "#helpers/syntax/sorting"
import { ActionArgumentMembers } from "#helpers/classes/action_argument_members"
import { DestructuredBindingPath } from "#helpers/scope/destructured_binding_path"
import { destructuredArgumentsOf } from "#helpers/functions/destructured_arguments"
import { enclosingFunction, isParameterCapturedIn, parameterIdentifier } from "#helpers/syntax/functions"
import { NativeEvaluationInput } from "#helpers/flow/native_evaluation_input"
import { OriginalParameterValues } from "#helpers/functions/original_parameter_values"
import { resolvedPublicMemberNameOf } from "#helpers/classes/resolved_member_key"
import { usesDefaultArgument } from "#helpers/functions/default_argument"
import { valueLeavesFrom } from "#helpers/flow/value_leaves"

const UNKNOWN_KINDS = [ null ]

export class StimulusActionValues {
  #bindings
  #continuations = new Map()
  #exposedParameters
  #expressions
  #functionNode
  #initializers = new Set()
  #kinds = new WeakMap()
  #members
  #parameters
  #resolved = new WeakSet()

  static forEvent(event, bindings) {
    const values = new StimulusActionValues(bindings, { parameters: new Map([ [ event, [ "event" ] ] ]) })
    return values.#withArguments(enclosingFunction(event), { args: [ event ], caller: values })
  }

  constructor(bindings, { parameters, exposedParameters = new Set(), members = new ActionArgumentMembers(bindings) }) {
    this.#bindings = bindings
    this.#exposedParameters = exposedParameters
    this.#expressions = new ActionValueExpressions(bindings)
    this.#members = members
    this.#parameters = parameters
  }

  forCall(functionNode, { args, isRecursive }) {
    return this.#capturedIn(functionNode, { isRecursive }).#withArguments(functionNode, { args, caller: this })
  }

  forContinuation(handler, { isRecursive }) {
    if (!this.#continuations.has(isRecursive)) {
      this.#continuations.set(isRecursive, new ContinuationValues(this, (functionNode, options) =>
        this.#capturedIn(functionNode, { isRecursive }).#withArguments(functionNode, options)))
    }
    return this.#continuations.get(isRecursive).valuesFor(handler)
  }

  get signature() {
    return [ this.#parameterSignature, this.#exposureSignature, this.#members.signature, this.#initializerSignature ]
      .join("|")
  }

  initializersIn(functionNode) {
    return this.#functionNode === functionNode ? this.#initializers.values() : []
  }

  canBe(node, kind) {
    return this.#kindsOf(node).includes(kind)
  }

  exposesActionState(args) {
    return valueLeavesFrom(args.filter(Boolean), (node) =>
      this.#expressions.passedValuesOf(node, (spread) => this.isDefinitely(spread, "dataset")))
      .some((node) => this.#kindsOf(node).some(Boolean) || this.#hasExposedParameterAt(node)
        || this.#members.hasMembersAt(node))
  }

  isDefinitely(node, kind) {
    const kinds = this.#kindsOf(node)
    return kinds.length === 1 && kinds[0] === kind
  }

  #capturedIn(functionNode, { isRecursive }) {
    function isCaptured(parameter) {
      return isParameterCapturedIn(parameter, functionNode)
    }

    return new StimulusActionValues(this.#bindings, {
      parameters: new Map(this.#parameters.entries().filter(([ parameter ]) => isCaptured(parameter))),
      exposedParameters: new Set(this.#exposedParameters.values().filter(isCaptured)),
      members: this.#members.capturedWhere(isCaptured, { isRecursive })
    })
  }

  get #parameterSignature() {
    return Array.from(this.#parameters).sort(([ left ], [ right ]) => byPosition(left, right))
      .map(([ node, kinds ]) => `${node.range[0]}:${kindSignatureOf(kinds)}`)
      .join(",")
  }

  get #exposureSignature() {
    return Array.from(this.#exposedParameters).sort(byPosition).map((parameter) => parameter.range[0]).join(",")
  }

  get #initializerSignature() {
    return Array.from(this.#initializers, (node) => node.range[0]).join(",")
  }

  #kindsOf(node) {
    if (node && !this.#resolved.has(node)) {
      this.#resolved.add(node)
      const kinds = new Set(this.#expressionKindsOf(node))
      this.#kinds.set(node, [ ...kinds ])
    }
    return this.#kinds.get(node) ?? UNKNOWN_KINDS
  }

  #expressionKindsOf(node) {
    switch (node.type) {
      case "Identifier": return this.#identifierKindsOf(node)
      case "ConditionalExpression": return this.#kindsAmong(this.#expressions.conditionalValuesOf(node))
      case "LogicalExpression":
        return node.operator === "??" ? this.#kindsAmong(this.#expressions.coalescingValuesOf(node)) : UNKNOWN_KINDS
      case "MemberExpression":
        return [
          ...kindsAtMember(this.#kindsOf(node.object), resolvedPublicMemberNameOf(node, this.#bindings)),
          ...this.#members.kindsAt(node)
        ]
      default: return UNKNOWN_KINDS
    }
  }

  #identifierKindsOf(node) {
    const value = this.#expressions.bindingValueOf(node)
    return value ? this.#kindsOf(value) : this.#bindingKindsOf(node)
  }

  #bindingKindsOf(node) {
    const { possibleValue: path } = new DestructuredBindingPath(node, this.#bindings)
    return path
      ? this.#destructuredKindsOf(path, this.#kindsAtPath(path.root, path.members))
      : this.#parameterKindsOf(this.#bindings.definitionFor(node))
  }

  #destructuredKindsOf(path, kinds) {
    return kinds.includes(null)
      ? [ ...kinds, ...path.fallbacks.flatMap(({ root, members }) => this.#kindsAtPath(root, members)) ]
      : kinds
  }

  #kindsAtPath(node, path) {
    return [
      ...kindsAlong(path, this.#kindsOf(node)),
      ...path.flatMap((_name, index) => kindsAlong(
        path.slice(index + 1), this.#members.kindsAt(node, path.slice(0, index + 1))))
    ]
  }

  #parameterKindsOf(definition) {
    const projected = this.#kindsOfParameter(definition?.name)
    if (projected.some(Boolean)) return projected

    const path = DestructuredBindingPath.parameterOf(definition, this.#bindings)
    return path
      ? this.#destructuredKindsOf(path, kindsAlong(path.members, this.#kindsOfParameter(path.parameter)))
      : projected
  }

  #kindsOfParameter(parameter) {
    return this.#parameters.get(parameter) ?? UNKNOWN_KINDS
  }

  #kindsAmong(expressions) {
    return expressions.flatMap((expression) => this.#kindsOf(expression))
  }

  #hasExposedParameterAt(node) {
    return node.type === "Identifier" && this.#exposedParameters.size > 0
      && this.#exposedParameters.has(OriginalParameterValues.for(this.#bindings).parameterAt(node))
  }

  #withArguments(functionNode, { args, caller }) {
    this.#functionNode = functionNode
    const spread = args.findIndex((argument) => argument?.type === "SpreadElement")
    functionNode.params.forEach((pattern, index) => {
      const first = spread === -1 ? index : Math.min(spread, index)
      if (pattern.type === "RestElement") {
        this.#bindRest(pattern.argument, { exposesState: caller.exposesActionState(args.slice(first)) })
      } else {
        const argument = args[first]
        this.#bindArgument(new ActionArgument(pattern, {
          argument, caller, bindings: this.#bindings, kinds: caller.#kindsOf(argument)
        }))
      }
    })
    return this
  }

  #bindRest(binding, { exposesState }) {
    if (exposesState && binding.type === "Identifier") this.#exposedParameters.add(binding)
  }

  #bindArgument(argument) {
    const kinds = this.#boundKindsOf(argument)
    if (kinds.some(Boolean)) this.#parameters.set(argument.parameter, kinds)

    this.#bindExposure(argument.parameter, { value: argument.suppliedValue, owner: argument.caller })
    this.#bindExposure(argument.parameter, { value: argument.initializer, owner: this })

    for (const entry of argument.destructuring()) {
      entry.initializers.forEach((initializer) => this.#initializers.add(initializer))
      if (entry.pattern.type === "Identifier") this.#bindMember(entry, argument.caller)
    }
  }

  #boundKindsOf(argument) {
    const { initializer } = argument
    if (initializer) {
      this.#initializers.add(initializer)
      const defaults = this.#kindsOf(initializer)
      return argument.usesDefault ? defaults : [ ...new Set([ ...argument.kinds, ...defaults ]) ]
    } else {
      return argument.kinds
    }
  }

  #bindExposure(parameter, { value, owner }) {
    if (parameter.type === "Identifier" && owner.exposesActionState([ value ])) {
      this.#exposedParameters.add(parameter)
      if (owner.#kindsOf(value).includes(null)) {
        this.#members.bind(parameter, { value, source: owner.#members, kindsOf: (node) => owner.#kindsOf(node) })
      }
    }
  }

  #bindMember({ pattern, argument, isDefault }, caller) {
    const owner = isDefault ? this : caller
    const kinds = [ ...(this.#parameters.get(pattern) ?? []), ...owner.#kindsOf(argument) ]
    this.#parameters.set(pattern, Array.from(new Set(kinds)))
    this.#bindExposure(pattern, { value: argument, owner })
  }
}

class ContinuationValues {
  #capture
  #initial
  #values = new WeakMap()

  constructor(initial, capture) {
    this.#initial = initial
    this.#capture = capture
  }

  valuesFor(handler) {
    if (!this.#values.has(handler)) this.#bind(handler)
    return this.#values.get(handler)
  }

  #bind(handler) {
    const pending = []
    let current = handler
    while (current && !this.#values.has(current)) {
      pending.push(current)
      current = current.input.returnedBy
    }

    this.#bindPending(pending, this.#values.get(current) ?? this.#initial)
  }

  #bindPending(pending, initial) {
    let caller = initial
    for (const continuation of pending.toReversed()) {
      caller = this.#capture(continuation.functionNode, { args: continuation.input.args, caller })
      this.#values.set(continuation, caller)
    }
  }
}

function kindSignatureOf(kinds) {
  return kinds.map((kind) => kind ?? "").toSorted(alphabetically).join("/")
}

function kindsAtMember(kinds, name) {
  return kinds.map((kind) => memberKindOf(kind, name))
}

function memberKindOf(kind, name) {
  if (kind === "event" && name === "currentTarget") return "target"
  return kind === "target" && name === "dataset" ? "dataset" : null
}

function kindsAlong(members, rootKinds) {
  return members.reduce(kindsAtMember, rootKinds)
}

class ActionArgument {
  #argument
  #bindings
  #pattern

  constructor(pattern, { argument, bindings, caller, kinds }) {
    this.#pattern = pattern
    this.#argument = argument
    this.#bindings = bindings
    this.caller = caller
    this.kinds = kinds
  }

  *destructuring() {
    if (this.parameter.type !== "Identifier") {
      const { left = this.#pattern } = this.#pattern
      if (!this.usesDefault) yield* this.#membersOf(left, { argument: this.#argument, isDefault: false })
      if (this.initializer) yield* this.#membersOf(left, { argument: this.initializer, isDefault: true })
    }
  }

  get parameter() {
    return parameterIdentifier(this.#pattern) ?? this.#pattern
  }

  get usesDefault() {
    return usesDefaultArgument(this.#pattern, this.#argument, this.#bindings)
  }

  get initializer() {
    if (this.#pattern.type !== "AssignmentPattern") return null

    return this.usesDefault || this.#mayBeUndefined ? this.#pattern.right : null
  }

  get suppliedValue() {
    return this.usesDefault ? null : this.#argument
  }

  #membersOf(pattern, { argument, isDefault }) {
    return destructuredArgumentsOf(pattern, { argument, isDefault, bindings: this.#bindings })
  }

  get #mayBeUndefined() {
    return this.kinds.includes(null) && !new NativeEvaluationInput(this.#argument, this.#bindings).isDefined
  }
}
