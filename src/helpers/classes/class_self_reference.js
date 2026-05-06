export class ClassSelfReference {
  #classNode
  #node

  constructor(node, classNode) {
    this.#node = node
    this.#classNode = classNode
  }

  get isAfterInitialization() {
    let element = this.#node
    let branch = element
    while (element.parent && element.parent !== this.#classNode.body) {
      branch = element
      element = element.parent
    }

    return element.parent === this.#classNode.body
      && (element.type === "StaticBlock" || branch === element.value)
  }
}
