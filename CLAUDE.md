# Displacement maps

Browser tool that makes displacement maps and material sets. Vite, TypeScript, three.js. No backend.

## Commands

- `npm run dev` serves the app on port 5174.
- `npm run build` runs `tsc --noEmit`, then writes `dist/`.
- Run `npm run build` before you call a change done. If it fails, show me the errors.

## Code

- Keep the app client-only. No backend and no external API calls.
- Vercel Analytics is the only tracking. Add no other.
- Ask before you add a runtime dependency. Allowed: `three`, `@vercel/analytics`.
- Every procedural pattern must tile. Check the opposite edges after you change a pattern.
- Give blur and radius values as a percentage of map width, never in pixels.
- Put per-pixel work in the worker path (`src/worker.ts`), not on the main thread.
- A new setting needs a default in `src/state.ts` and must survive presets and share links.
- A new slider gets a keyframe diamond like the others.

## Docs

- When you add or change a control, update its row in README.md.
- README is plain English, sentence case, no em dashes.

## Working with me

- Reply in Polish. Keep replies short.
- Commit only when I ask. Never commit `dist/` or `node_modules/`.
