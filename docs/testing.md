# Testing

Use the smallest test set that covers the behavior you changed, then run `git diff --check`.

## Default Commands

```sh
bun run format:check
bun run lint
bun run typecheck
bun run test
bun run --cwd website build
```

`bun run check` runs formatting, linting, typechecking, and package tests. It is the normal local gate for code changes.

## Test Flow

```mermaid
flowchart TD
  change["Change type"] --> docs{"Docs only?"}
  docs -->|yes| docsBuild["bun run format:check + website build"]
  docs -->|no| packageCheck["bun run check"]
  packageCheck --> generated{"Generator/runtime output affected?"}
  generated -->|yes| demo["./demo-apps/build-and-test.sh"]
  generated -->|no| focused["Focused package or app command"]
  demo --> diff["git diff --check"]
  focused --> diff
  docsBuild --> diff
```

## Coverage Map

- `cli/src/helpers/parse.test.ts`: CLI flag parsing helpers.
- `cli/src/helpers/printHelp.test.ts`: package-manager install guidance for npm, pnpm, Yarn, and Bun.
- `cli/src/render/client/renderClientDefinition.test.ts`: generated client declaration portability, including exported inferred clients when runtime dependencies are nested under a generated SDK.
- `cli/src/render/common/__tests__/**`: render context, comments, and basic typing renderer behavior.
- `cli/src/render/requestTypes/index.test.ts`: request-object type rendering.
- `cli/src/render/schema/renderSchema.test.ts`: printed schema output.
- `cli/src/render/typeMap/index.test.ts`: compressed type map output.
- `runtime/src/client/__tests__/typeSelection.test.ts`: compile-time response selection behavior.
- `runtime/src/client/__tests__/createClient.test.ts`: subscription clients, explicit WebSocket implementations, and `throwOnErrors`.
- `runtime/src/client/__tests__/batcher.test.ts`: batch splitting, and settling every request when a batch fails.
- `runtime/src/extract-files/__tests__/extract-files.test.ts`: upload paths and circular references.
- `runtime/scripts/check-build.mjs`: the published entry points load, and import only declared dependencies.
- `runtime/src/client/__tests__/generateGraphqlOperation.test.ts`: generated GraphQL operation strings.
- `demo-apps/integration-tests/tests/simple.ts`: generated operation strings and snapshots.
- `demo-apps/integration-tests/tests/execution.ts`: query, mutation, batching, headers, and subscription execution against an in-process server.
- `demo-apps/backend/__tests__/0001-say-hello.test.ts`: backend SDK flow, headers, and upload behavior.
- `demo-apps/html/puppeteer-test.js`: standalone browser bundle behavior and file uploads.
- `demo-apps/next/ui-test/puppeteer-test.js`: Next.js CSR, SSR, and API route behavior.
- `demo-apps/try-clients/tests/**`: larger schemas, custom fetchers, batching, and token-gated GitHub examples.

## Change Checklist

- CLI renderer changes: run `bun run --cwd cli test`, `bun run buildall`, and `bun run --cwd demo-apps/integration-tests gen`.
- Generated declaration changes: run `bun test cli/src/render/client/renderClientDefinition.test.ts`, regenerate affected checked-in `index.d.ts` demo artifacts, and run at least one generated-client typecheck.
- Runtime fetcher or query changes: run `bun run --cwd runtime test`, `bun run --cwd demo-apps/integration-tests test`, and `./demo-apps/build-and-test.sh`.
- Subscription changes: run runtime tests, integration tests, and a Bun or Node smoke check when changing `webSocketImpl`.
- Upload changes: run `./demo-apps/build-and-test.sh`; the HTML bundle covers browser uploads.
- Next.js or SSR changes: run `bun run --cwd demo-apps/next build` and `./demo-apps/build-and-test.sh`.
- Docs changes: run `bun run format:check` and `bun run --cwd website build`.
- Dependency updates: run `bun run buildall`, `bun run test`, `bun run typecheck`, `./demo-apps/build-and-test.sh`, and package-specific builds for changed demo apps.

## Full Demo Procedure

Run this before pushing changes that touch generator output, runtime behavior, uploads, subscriptions, SDK generation, or Next.js behavior:

```sh
./demo-apps/build-and-test.sh
```

The script runs:

1. Workspace install.
2. Backend schema printing from the Pothos builder (`src/schema.graphql`, committed; CI fails when it is stale).
3. Backend SDK generation.
4. Backend typecheck, build, and Bun tests.
5. Standalone HTML bundle tests against the backend.
6. Next.js app tests in dev mode.
7. Next.js production build and tests against `next start`.
8. Integration generation and tests.

## graphql 16 compatibility

The repo develops on graphql 17, while `@gqlts/cli` and `@gqlts/runtime` accept any `graphql` version. The CI `graphql-16` job sets the root `graphql` resolution to `^16`, then runs the CLI and runtime tests, backend SDK generation and tests, try-clients and integration generation, and fails if any generated `.ts` or `.js` file differs from the committed graphql 17 output. Printed `schema.graphql` files may differ: graphql 17 prints SDL default values as written. The integration `execution.ts` suite is not part of that job because `@apollo/server` 6 requires graphql 17.

## Troubleshooting

- If `tsgo` reports `TS5011`, add an explicit `rootDir` to the `tsconfig.json` used by that package.
- If `tsgo` reports `TS2883` for an exported inferred generated client, inspect `cli/src/render/client/renderClientDefinition.ts`. Generated SDK declarations should expose local public aliases/interfaces instead of making consumers name nested dependency paths.
- If `describe`, `it`, `fs`, `path`, `process`, or `__dirname` are missing during typecheck, import test helpers from `bun:test`, install `@types/bun` and `@types/node` in that package, and add `"types": ["bun", "node"]` to its `tsconfig.json`.
- If Next.js warns about multiple lockfiles, verify there is no stray package-manager lockfile under a demo app. The repo should keep `bun.lock` at the root only.
- Vercel runs `npm run export` in `website`; keep that script.
- The website build writes `llms.txt`, `llms-full.txt`, a Markdown copy of each page, and the skill index with `website/scripts/write-agent-files.mjs`. Every page needs a `description`, or the build fails.
- The playground runs `@gqlts/cli/render` and the real runtime in Web Workers (`website/components/playground/worker.ts`), with a mock server that answers for any schema (`mock-server.ts`, covered by `playground.test.ts`). After changing the generator or the runtime, open `/playground`, run the first query, open each example, and edit `schema.graphql`.
- The playground's editor gets its types from `website/public/playground/types.json`, written by `website/scripts/copy-playground-assets.mjs`. When a generated client starts to import types from another package, add that package there.
- `website/vercel.json` publishes the exported `website/out`. Without it Vercel publishes only what `next build` wrote, and the search index, `llms.txt`, Markdown pages and `sitemap.xml` are missing. Its `ignoreCommand` compares with the last deployed commit, not the previous one, so a website change is deployed also when a later commit in the same push does not touch the site.
- `website/generated` is the client for the home page demo; the website build regenerates it from `website/lib/countries.graphql`.
- `website/public/editor.mp4`, its poster and `banner.jpg` are recorded, not drawn. Run `npm install && npm run record` in `website/recordings` when the generated types change; the recording fails when an expected completion or type error is missing. It needs `ffmpeg`.
- `patches/nextra-theme-docs@4.6.1.patch` makes `children` optional in the layout schema, because the theme removes it before validating and Zod 4.6 rejects that.
- `website` builds on TypeScript 7 through `patches/nextra@4.6.1.patch` (`patchedDependencies` in the root `package.json`). Nextra 4.6.1 creates its twoslash transformer when its loader loads, and twoslash 0.3 crashes on TypeScript 7, so the patch creates it only for pages with a `twoslash` code block. When Nextra is updated, re-create the patch with `bun patch nextra@<version>`; delete it once [shuding/nextra#5046](https://github.com/shuding/nextra/issues/5046) is fixed or Nextra uses a twoslash release with TypeScript 7 support ([twoslashes/twoslash#93](https://github.com/twoslashes/twoslash/issues/93)).
- If subscription tests fail in Node, verify that a WebSocket implementation is available. Node and Bun may expose global `WebSocket`; otherwise pass `webSocketImpl` explicitly.
