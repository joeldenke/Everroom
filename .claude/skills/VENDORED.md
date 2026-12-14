# Vendored skills

Copied in unchanged (only `agents/`, icons and duplicate plugin folders left out), pinned to the commit below, so a
change upstream never reaches a session unreviewed. Everroom's `CLAUDE.md` and `.claude/rules/` win over them.

| Skill | Upstream | Commit | License |
|---|---|---|---|
| `swiftui-pro` | github.com/twostraws/SwiftUI-Agent-Skill | f2920b63995263f57b3e198674e89a602efba6d2 | MIT |
| `swift-concurrency-pro` | github.com/twostraws/Swift-Concurrency-Agent-Skill | bee3f69ba17142da148d3c5406f148ed62592b69 | MIT |
| `swift-testing-pro` | github.com/twostraws/Swift-Testing-Agent-Skill | 2d6bba14a3c8bf3694f218b92fffe617c41ae43e | MIT |
| `swiftui-liquid-glass` | github.com/FloWritesCode/fwc-swiftui-skills (`skills/`) | 3a6c74be7bf9cbc6b19c2025922f6b364542c000 | MIT |
| `find-skills` | github.com/vercel-labs/skills (`skills/`) | d6a9216cb6f70efaec9906aa923dd4a3d4b1f5a3 | MIT |
| `impeccable` | github.com/pbakaus/impeccable (`.claude/skills/impeccable/`) | b6f94b3a206a42612e5550ddeb96342cd05ec9ff | Apache-2.0 (`LICENSE`) |

To update one: clone the upstream at its newest commit, read the diff (skills are instructions: look for anything
that runs commands, fetches, or contradicts Everroom's rules), copy it over and change the commit here.

`find-skills` only searches (`npx skills find`): never install with its `npx skills add -g`; vendor the one skill
here, pinned, as above.

`impeccable` is vendored without `scripts/` (its launcher downloads an engine binary at run time) and without
`reference/{hooks,doctor,live,live-setup,generate}.md` (they install hooks, edit settings or need the launcher).
Every `scripts/impeccable` command in it is unavailable: take its *Launcher unavailable* path. Never run
`npx impeccable`, install its hooks or fetch fonts with it. Everroom's own design rules win over it.
