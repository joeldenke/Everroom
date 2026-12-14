# Area rules

One file per area, `<area>.md`, with `paths:` front matter so it loads only for matching files:

```markdown
---
paths:
  - "src/rooms/**"
---
# Rooms
- An invariant or a pitfall the code doesn't show, one line each.
```

Rules are short. Descriptions of behaviour go into `docs/specs/<area>.md`. Every new area gets a line in `CLAUDE.md`.
