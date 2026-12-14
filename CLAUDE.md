# Everroom – instructions for Claude

Everroom is new: what it is gets written here once the owner has decided (`docs/beliefs.md`). The owner develops
only from a phone, so everything must build, run and be checked in a cloud session, and localhost never reaches the
phone.

**Language:** talk to the owner in Swedish. Instruction files (`CLAUDE.md`, `.claude/**`), code, comments, commits,
branches and PRs are in English. User-facing text lives in text files, never hardcoded, in English and Swedish.

## Structure
What Everroom believes in: `docs/beliefs.md` (decides close calls). What gets built next: `docs/roadmap/order.md`,
and only there (read only the item it points to). What each feature does: `docs/specs/<area>.md`.
Stack: not chosen yet; the first roadmap item decides it with an ADR in `docs/adr/`. Until then, write no app code.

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
- Never push to `main`: branch and PR. The PR title becomes a line in the release notes. GitHub: REST only
  (`gh api repos/.../pulls`); GraphQL and `gh pr create` don't work here.
- **Done** means a green check for the PR's latest commit. Never say something works without one; say what was not
  tested (a real phone, until the owner has tried it).
- **Merge** only when the owner asks.

## Quality
- Every compiler warning fails the build. No deprecated APIs in new code, no disabled lint rules or suppressions
  without the owner's ok.
- `.editorconfig`: no wildcard imports, trailing commas, 120 characters.
- **The ladder:** a new kind of mistake is fixed and made impossible in the same PR, first step that works: 1) an API
  or type, 2) a lint rule, 3) an architecture test, 4) a hook; prose under the area's *Known pitfalls* only as a last
  resort, shortened to a reference once a rule guards it.

## Skills and MCP
MCP: PubMed for the research behind any advice; Context7 for current library docs before writing code against a
library. All vendored skills are pinned in `.claude/skills/VENDORED.md` (with their limits); Everroom's rules win.
- Design before code: `grill-with-docs` (with `grilling`, `domain-modeling`) for a new feature or open question;
  logic with `tdd`, test first; hard bugs with `diagnosing-bugs`.
- Web quality: `web-design-guidelines` (UI review against Vercel's Web Interface Guidelines), `web-quality-audit`
  (the umbrella), `accessibility` (WCAG 2.2, AA is the floor), `performance`, `core-web-vitals`, `seo`,
  `best-practices`. Run `web-quality-audit` before a page ships.
- UI critique and polish: `impeccable` (no scripts). E2E: `playwright-best-practices`.
- Finding new skills: `find-skills` (vercel-labs/skills; vendor what it finds, never `npx skills add`).
- Swift: `swiftui-pro`, `swift-concurrency-pro`, `swift-testing-pro`, `swiftui-liquid-glass`.

## Tests
- Logic: plain unit tests, test first. Logic testable without a UI lives in pure modules with unit tests.
- Every UI preview is screenshot-tested once the stack has them. Record only for intentional UI changes, review the
  diff and say in the PR where.

## Rules
- **No hardcoded text:** all shown or spoken text from text files; no emojis in the UI, vector icons instead, with an
  accessible label (none when decorative).
- **No medical claims:** general advice only, never a diagnosis; advice on when to seek care stays.
- **No AI:** the product has no language model, on device or in the cloud, without the owner's ok.
- **Privacy first:** no analytics, trackers or ad SDKs; what is stored about a person is the least it needs.
- **No secrets in the repo:** keys and passwords live in GitHub secrets or the host's secret store.
- Change a storage format only with a new version and a migration.
- New dependencies: pinned, justified in the PR description.
