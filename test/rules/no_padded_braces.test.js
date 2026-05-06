import rule from "#rules/no_padded_braces"
import { dedent, tester } from "#support"

tester.run("no-padded-braces", rule, {
  valid: [
    "import { a, b } from 'mod'",
    "const obj = { a: 1, b: 2 }",
    "const { a, b } = { a: 1, b: 2 }",
    "export { a, b } from 'mod'",
    dedent`
      import {
        a,
        b
      } from 'mod'
    `,
    dedent`
      import data from "mod" with {

        type: "json"

      }
    `,
    dedent`
      const obj = {
        a: 1,
        b: 2
      }
    `,
    dedent`
      const obj = {
        a: 1,

        b: 2
      }
    `,
    dedent`
      import {
        a,

        b
      } from 'mod'
    `,
    "const obj = {}",
    dedent`
      const obj = {
        // header
        a: 1
      }
    `
  ],
  invalid: [
    {
      code: "const value = 1\nexport {\n\n  value\n}",
      output: "const value = 1\nexport {\n  value\n}",
      errors: [ { messageId: "afterOpen" } ]
    },
    {
      code: dedent`
        import {

          foo
        } from 'mod'
      `,
      output: dedent`
        import {
          foo
        } from 'mod'
      `,
      errors: [ { messageId: "afterOpen" } ]
    },
    {
      code: dedent`
        import {
          foo

        } from 'mod'
      `,
      output: dedent`
        import {
          foo
        } from 'mod'
      `,
      errors: [ { messageId: "beforeClose" } ]
    },
    {
      code: dedent`
        const obj = {

          a: 1

        }
      `,
      output: dedent`
        const obj = {
          a: 1
        }
      `,
      errors: [ { messageId: "afterOpen" }, { messageId: "beforeClose" } ]
    },
    {
      code: dedent`
        export const obj = {

          a: 1

        }
      `,
      output: dedent`
        export const obj = {
          a: 1
        }
      `,
      errors: [ { messageId: "afterOpen" }, { messageId: "beforeClose" } ]
    },
    {
      code: dedent`
        const { a,
          b

        } = { a: 1, b: 2 }
      `,
      output: dedent`
        const { a,
          b
        } = { a: 1, b: 2 }
      `,
      errors: [ { messageId: "beforeClose" } ]
    },
    {
      code: dedent`
        export {

          foo
        } from 'mod'
      `,
      output: dedent`
        export {
          foo
        } from 'mod'
      `,
      errors: [ { messageId: "afterOpen" } ]
    }
  ]
})
