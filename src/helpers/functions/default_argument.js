import { NativeEvaluationInput } from "#helpers/flow/native_evaluation_input"

export function usesDefaultArgument(pattern, argument, bindings) {
  return pattern.type === "AssignmentPattern"
    && (!argument || new NativeEvaluationInput(argument, bindings).isUndefined)
}
