# ai-kit-a2ui - Project Guide for AI Assistants

## Critical Rules

1. **No AI attribution in commits.** Never include "Claude", "Anthropic", "Generated with", or similar in commit messages, PR descriptions, or issue text. See `.claude/git-rules.md`.
2. **Tests before claims.** Run `npx vitest run` (or `npm test`) and `npm run type-check` before saying something works. Don't claim coverage numbers without `npm run test:coverage` output.
3. **TDD.** Write a failing test first, then implement, then refactor. See existing tests in `tests/` for the established patterns (mock `WebSocket`, `@testing-library/react`).
4. **Don't change `ai-kit-a2ui-core`'s protocol types here.** This repo renders the A2UI protocol; the protocol itself (message shapes, `DataUpdate`, etc.) is defined in the separate `ai-kit-a2ui-core` repo. If a fix needs a core change, make it there first.

## Project Structure

```
ai-kit-a2ui/
├── src/
│   ├── components/
│   │   ├── A2UIRenderer.tsx   # Top-level renderer: owns the WebSocket
│   │   │                      # connection, surfaceId, components, dataModel
│   │   ├── ComponentMapper.tsx # Maps each A2UI component type to its
│   │   │                      # React/shadcn implementation; JSON Pointer
│   │   │                      # data binding (resolveValue/reportDataChange)
│   │   └── ui/                # shadcn/ui primitives (Radix UI underneath)
│   ├── hooks/                  # useA2UIAgent, A2UIAgentProvider,
│   │                           # useComponentState, useAgentAction,
│   │                           # useA2UIConnection
│   └── index.ts                # Package entry point (./  export)
├── tests/                       # Mirrors src/ - one test file per component/hook
├── examples/                    # Standalone runnable examples, each with
│                                 # its own Python agent + React client + README
└── dist/                        # Build output (tsup), not checked in
```

## Common Tasks

### Adding a new A2UI component adapter
1. Add a `component.type === 'yourType'` branch in `ComponentMapper.tsx`.
2. If it binds to the data model, resolve via `resolveValue()` and, for anything interactive, call `reportDataChange()` on change so typed/toggled input reaches the shared `dataModel` (see the checkbox/textfield/slider branches for the pattern).
3. If its bound value can change from an agent-pushed `updateDataModel` (not just local interaction), add a `useEffect` that re-syncs local state when the resolved value changes.
4. Write the test first in `tests/components/ComponentMapper.test.tsx` or its own file.

### Running tests
```bash
npx vitest run              # full suite
npx vitest run -t "pattern" # one test by name
npm run test:coverage       # with coverage report
```

### Publishing a new version
1. Bump `version` in `package.json` AND the `VERSION` export in `src/index.ts` (both must match).
2. `npm install && npx vitest run && npm run type-check && npm run build` — all must pass clean.
3. `npm publish --dry-run --access public` first, review the tarball contents.
4. `npm publish --access public`.
5. Verify independently: `npm pack <pkg>@<version>` into a scratch dir and inspect `dist/` directly — don't just trust the publish command's exit code.

### Working with the examples
Each `examples/*/` directory is a standalone Python `websockets` agent + React client. They install the real published `@ainative/ai-kit-a2ui` from npm. To test an unreleased local change against an example, use `npm link` in the package root and in the example's `client/` directory, and clear Vite's dependency cache (`rm -rf node_modules/.vite`) after relinking — Vite pre-bundles linked deps once and won't notice source changes otherwise.

## Related Repos

- `ai-kit-a2ui-core` — the framework-agnostic protocol implementation this package depends on (types, transport, JSON Pointer, registry). Published separately on npm.
- `ai-kit-nextjs-a2ui`, `ai-kit-vue-a2ui`, `ai-kit-svelte-a2ui` — renderers for other frameworks, same protocol.
