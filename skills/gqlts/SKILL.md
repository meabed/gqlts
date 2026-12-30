---
name: gqlts
description: Generate and use typed GraphQL clients with gqlts (@gqlts/cli and @gqlts/runtime). Use when a project depends on @gqlts packages, when code imports createClient, generateQueryOp or everything from a generated folder, or when asked to query a GraphQL API with types from TypeScript.
---

# gqlts

`@gqlts/cli` turns a GraphQL schema into a TypeScript client. Requests are plain objects, and the response type follows the fields selected.

## Generate

```sh
npx @gqlts/cli --schema ./schema.graphql --output ./generated --strict-selection
npx @gqlts/cli --endpoint https://countries.trevorblades.com --output ./generated --strict-selection
```

- The package is `@gqlts/cli`; the installed command is `gqlts`. There is no `gqlts` package.
- Install `@gqlts/cli` as a dev dependency, and `@gqlts/runtime` with `graphql` as dependencies. Keep both `@gqlts` packages on the same version.
- Add `--esm` for a project that uses ES modules, and `-S DateTime:string` for each custom scalar; an unmapped scalar is `any`.
- Never edit files in the output folder. Look for an existing script first (often `gen` or `generate`) and run that.
- `generated/schema.graphql` is the schema to read before writing a query.

## Write requests

```ts
import { createClient, everything } from './generated';

const client = createClient({ url: 'https://countries.trevorblades.com' });

const { data, errors } = await client.query({
  __name: 'EuropeanCountries',
  countries: [{ filter: { continent: { eq: 'EU' } } }, { name: true, capital: true, languages: { ...everything } }],
  __alias: {
    home: { country: [{ code: 'CA' }, { name: true }] },
  },
});
```

| Need                      | Write                                                                  |
| ------------------------- | ---------------------------------------------------------------------- |
| Select a field            | `name: true`                                                           |
| Field with arguments      | `country: [{ code: 'CA' }, { name: true }]`, always a pair             |
| Arguments, scalar result  | `hello: [{ name: 'Ada' }]`                                             |
| All scalar fields         | `...everything` or `__scalar: true`; objects still need their own pick |
| Same field twice          | `__alias: { a: { country: [...] }, b: { country: [...] } }`            |
| Union or interface member | `__typename: true, on_User: { name: true }`, then `isUser(value)`      |

- Do not write GraphQL strings or response interfaces by hand; both come from the request object.
- Keep a reusable request exact with `satisfies QueryRequest`. Annotating it as `: QueryRequest` loses the response type.
- `QueryResult<typeof request>` is the whole response. Its fields are under `['data']`.

## Handle results

- A request resolves with `{ data, errors }`, also when the network fails. Check `errors`, or create the client with `throwOnErrors: true` to get a rejected `ClientError` (exported from `@gqlts/runtime`).
- With `batch: true`, requests close together share one HTTP call and a response with errors rejects.
- For another data library, `generateQueryOp(request)` returns `{ query, variables }` and sends nothing.
- `client.subscription(request).subscribe({ next, error })` returns a subscription; call `subscription.unsubscribe()`, do not destructure it.

## Check your work

1. Regenerate if the schema changed.
2. Run the project's type check. With `--strict-selection`, a field the schema does not have fails as `Type 'true' is not assignable to type 'never'`: fix the field name, do not cast.

Full documentation: https://gqlts.vercel.app/llms.txt
