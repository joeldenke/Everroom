# Everroom – instructions for Claude

Everroom is a community where people meet: they visit cafés and hubs, hang out with others in rooms and play board
games and other things that bring people together (formerly Orkide, ADR 0001). First comes the website, on Cloudflare
Workers. The owner develops only from a phone, so everything must build, run and be checked in a cloud session, and
localhost never reaches the phone.

**Language:** talk to the owner in Swedish. Instruction files (`CLAUDE.md`, `.claude/**`), code, comments, commits,
branches and PRs are in English. User-facing text lives in text files, never hardcoded, in English and Swedish.

## Structure
What Everroom believes in: `docs/beliefs.md` (decides close calls). What gets built next: `docs/roadmap/order.md`,
and only there (read only the item it points to). What each feature does: `docs/specs/<area>.md`. Terms:
`GLOSSARY.md`; use its words in code, comments and texts. Decisions and why: `docs/adr/`. Name and domain:
`docs/domain.md`. Brand (voice, palette, type): `docs/brand.md`.
Stack (ADR 0002): SvelteKit (Svelte 5, TypeScript) on Cloudflare Workers (`adapter-cloudflare`, pages prerendered as
static assets, deployed by Workers Builds on every push to `main`), Paraglide for Swedish (`/`) and English (`/en/`),
Vitest and Playwright. Live: https://everroom.se (`docs/domain.md`). Rules: `.claude/rules/web.md`; the walkable
world, town, café and games hall (`src/lib/world/`, three.js, ADR 0004/0007/0009): `.claude/rules/world.md`; guests
together (`src/lib/rooms/`, `src/rooms/`, Durable Objects, ADR 0005) and their games (`src/lib/games/`, ADR
0011/0012): `.claude/rules/rooms.md`.
- Security headers for every asset are in `_headers`; the CSP is `csp` in `vite.config.ts`.

## Area rules
`.claude/rules/<area>.md` holds each area's rules and pitfalls, loaded for files matching its `paths`
(`.claude/rules/README.md`). Read the rule file before planning a change in an area. A rule goes into the file that
owns the area, short: an invariant or a pitfall the code doesn't show. Descriptions of behaviour go into the spec.

## Tokens
Every line read stays for the rest of the session, and this file is in every call.
- Grep/Glob before reading, then read only the lines you need (`python3 scripts/outline.py <file> [--match <text>]`).
  Hooks deny whole reads, `cat` and wide `sed`/`head`/`tail` over 400 lines or 16 KB.
- Don't read build output or screenshots. Don't open images: send them to the owner (`SendUserFile`); if asked to
  look, use `python3 scripts/ai_image.py`.
- Delegate: Explore (Haiku) for broad searches, `digest` (Haiku) for more than about 300 lines (file, log, diff, PR),
  with a self-contained brief (goal, files, ruled out, answer format). Other subagents default to Sonnet
  (`CLAUDE_CODE_SUBAGENT_MODEL`); pass `model` only when a task needs more.
- Answer briefly: no recap of what you just did, no restated plan, no list of options you won't take.
- Never switch model mid-session (the prompt cache is lost).
- **One task per session.** When the task is done or merged, say so and suggest a new session. What must live on goes
  in the PR, `docs/roadmap/`, a spec or a rule file.

## Workflow
- **One repository per session:** start a session with Everroom alone. With more repositories its hooks (sync,
  read and bash guards, the Stop check) and permission rules don't load, and nothing stops a slip.
- **Latest main first:** the SessionStart hook `.claude/hooks/sync-main.sh` puts the session branch on the latest
  `origin/main`. If it warns, sync by hand before any work.
- **Auriga** (the owner's overview of every agent; MCP connector `Auriga`, when the session has it): `report` when a
  task starts, changes course or ends, with the branch name as `task`; `ask_owner` when only the owner can decide,
  then `get_answer`. Without the connector, work as usual and ask in the chat.
- **Design before code:** a new feature or open question starts with `/grill-with-docs`; logic is written with
  `/tdd`, test first. Ship with skill `ship`.
- Never push to `main`: branch and PR. The PR title becomes a line in the release notes. GitHub: REST only
  (`gh api repos/.../pulls`); GraphQL and `gh pr create` don't work here.
- **Guards** (`.claude/settings.json`): deny rules for what can't be undone (lost work, force pushes, pushes to
  `main`, `.env` files); editing the hooks, settings, `scripts/check-q.sh`, `scripts/verify.mjs`, `scripts/receipt.mjs`
  or a workflow asks the owner first, because they decide what passes. The Stop hook runs `scripts/check-q.sh quick` in
  cloud sessions and sends Claude back while it fails (three tries). Reviews follow `REVIEW.md`.
- **Nothing runs on GitHub** (owner's decision, ADR 0013): no workflows. A PR is checked in a cloud session, merged with
  the latest `main`, by the pool or by your own session: skill `pool-request`. The receipt lands in the PR's description.
- **Done** means a receipt that holds for the PR (`node scripts/verify.mjs check <pr>`: `scripts/check-q.sh` green, with
  lint, types, unit and component tests, build, end-to-end with axe), then merged and deployed to Cloudflare. Never say something
  works without one; say what was not tested (a real phone, until the owner has tried it).
- **Merge** only when the owner asks, and only with `node scripts/verify.mjs merge <pr>` (a hook stops other ways).

## Quality
- Every warning fails the check (`svelte-check --fail-on-warnings`, ESLint `strictTypeChecked`). No `any`, no
  non-null `!`, no deprecated APIs in new code, no disabled lint rules or suppressions without the owner's ok.
- Prettier formats (tabs, trailing commas, 120 characters): `npm run format`.
- **Accessible by default:** semantic HTML, keyboard reachable, touch targets of 44 px, contrast AA, a small phone
  first; axe finds no WCAG 2.2 AA violations on any page.
- **The ladder:** a new kind of mistake is fixed and made impossible in the same PR, first step that works: 1) an API
  or type, 2) a lint rule, 3) an architecture test, 4) a hook; prose under the area's *Known pitfalls* only as a last
  resort, shortened to a reference once a rule guards it.

## Skills and MCP
Plugins: `frontend-design` (pages, layout), Playwright MCP (look at and screenshot the site), Context7 MCP (library
docs), `cloudflare` (cloudflare/skills: Workers, Pages, Durable Objects, Wrangler skills and the Cloudflare MCP;
set up from developers.cloudflare.com/agent-setup). MCP: Svelte (`mcp.svelte.dev`; offline:
`npx @sveltejs/mcp get-documentation <section>`) for Svelte and SvelteKit docs before writing code against them,
PubMed for the research behind any advice. All vendored skills are pinned in `.claude/skills/VENDORED.md` (with
their limits); Everroom's rules win.
- Design before code: `grill-with-docs` (with `grilling`, `domain-modeling`) for a new feature or open question;
  logic with `tdd`, test first; hard bugs with `diagnosing-bugs`.
- Web quality: `web-design-guidelines` (UI review against Vercel's Web Interface Guidelines), `web-quality-audit`
  (the umbrella), `accessibility` (WCAG 2.2, AA is the floor), `performance`, `core-web-vitals`, `seo`,
  `best-practices`. Run `web-quality-audit` before a page ships.
- Svelte: `svelte-core-bestpractices`, `svelte-code-writer` (docs and autofixer; run the autofixer on every new or
  changed component).
- UI critique and polish: `impeccable` (no scripts); interaction and motion polish: `emil-design-eng`.
- Pictures of Everroom are the world in 3D, realistic (`docs/brand.md`, *Look*; `npm run render:town`,
  `render:clearing`); "rita" means that. Hand-written SVG only when the owner asks for it by name:
  `illustration-halftone-line`, `illustration-grainy-gouache`, `illustration-line-interior`,
  `illustration-vintage-emblem`, in `docs/brand.md`'s palette.
- 3D characters in code (three.js shapes, no model files): `character-3d` (Everroom's own; the fox host is its
  example).
- Physically based characters in code (SMPL-style rig, Filament materials, ARKit expressions, lip-sync):
  `pbr-character-lab` (ported from Caralune; worked example in its `examples/vela/`).
- E2E: `playwright-best-practices`.
- Finding new skills: `find-skills` (vercel-labs/skills; vendor what it finds, never `npx skills add`).
- Swift: `swiftui-pro`, `swift-concurrency-pro`, `swift-testing-pro`, `swiftui-liquid-glass`.

## Tests
- `scripts/check-q.sh` runs everything (one line per step, full log in `.cache/check.log`). While iterating:
  `npx vitest run <file>`, `npx playwright test <file>`.
- Logic: unit tests, test first; logic testable without a UI lives in pure modules in `src/lib/`.
- Components: Vitest browser tests with `vitest-browser-svelte`. Pages: Playwright on a small phone, with axe.

## Rules
- **No hardcoded text:** all shown or spoken text from text files; no emojis in the UI, vector icons instead, with an
  accessible label (none when decorative).
- **Safe rooms:** anything where people meet (rooms, chat, voice) ships with reporting, blocking and moderation from
  its first version, never later.
- **No AI:** the product has no language model, on device or in the cloud, without the owner's ok.
- **Privacy first:** no analytics, trackers or ad SDKs; what is stored about a person is the least it needs, said
  plainly in the privacy text.
- **Free first:** only free tiers until the owner says otherwise (`docs/roadmap/order.md`).
- **No secrets in the repo:** keys and passwords live in GitHub secrets or the host's secret store.
- Change a storage format only with a new version and a migration.
- Mechanics may be inspired by other products; names, art and texts are always our own.
- New dependencies: pinned, justified in the PR description.
