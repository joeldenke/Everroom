#!/usr/bin/env python3
"""Prints the outline of one file with line numbers, so an agent reads only the range it needs.

A long file costs thousands of tokens to read and a few hundred to outline.

    .svelte                its <script>, <style> and <svelte:head> blocks, and the script's declarations
    .ts, .tsx, .js, .mjs   functions, classes, interfaces, types, consts and their members; describe/it in tests
    .py                    classes and functions
    .md                    headings

    python3 scripts/outline.py src/game/keeper/keeper.ts
    python3 scripts/outline.py src/game/keeper/keeper.test.ts --match ledge
    python3 scripts/outline.py docs/specs/game.md --depth 0
"""

import argparse
import re
import sys
from pathlib import Path

TS = re.compile(
    r"^(\s*)(?:export\s+)?(?:default\s+)?(?:declare\s+)?(?:abstract\s+)?(?:async\s+)?"
    r"(function|class|interface|type|enum|const|let)\s+(\w+)"
)
TS_MEMBER = re.compile(
    r"^(\s+)(?:(?:public|private|protected|readonly|static|async|override)\s+)*(get\s+|set\s+)?(\w+)\s*\([^;]*\)\s*"
    r"(?::\s*[^={]+)?\{\s*$"
)
TS_TEST = re.compile(r"^(\s*)(describe|it|test)\(\s*['\"`]([^'\"`]+)")
PYTHON = re.compile(r"^(\s*)(?:async\s+)?(class|def)\s+(\w+)")
HEADING = re.compile(r"^(#{1,6})\s+(.*)")
KEYWORDS = {"if", "for", "while", "switch", "catch", "function", "return", "constructor"}


def ts_entries(lines, max_depth):
    found = []
    body_at = None  # indentation of the function or test whose body we are in
    for number, line in enumerate(lines, 1):
        kind = name = None
        match = TS_TEST.match(line) or TS.match(line)
        if match:
            kind, name = match.group(2), match.group(3)
        else:
            member = TS_MEMBER.match(line)
            if member and member.group(3) not in KEYWORDS:
                match, kind, name = member, (member.group(2) or "").strip() or "method", member.group(3)
        if not match:
            continue
        width = len(match.group(1).expandtabs(2))
        if body_at is not None and width > body_at:
            continue
        body_at = width if kind in ("function", "method", "get", "set", "it", "test") else None
        depth = width // 2
        if depth > max_depth or (kind in ("const", "let") and depth > 0):
            continue
        found.append((number, depth, f"{kind} {name}"))
    return found


def py_entries(lines, max_depth):
    found = []
    body_at = None
    for number, line in enumerate(lines, 1):
        match = PYTHON.match(line)
        if not match:
            continue
        width = len(match.group(1).expandtabs(4))
        if body_at is not None and width > body_at:
            continue
        body_at = width if match.group(2) == "def" else None
        if width // 4 <= max_depth:
            found.append((number, width // 4, f"{match.group(2)} {match.group(3)}"))
    return found


def md_entries(lines, max_depth):
    found, fenced = [], False
    for number, line in enumerate(lines, 1):
        if line.startswith("```"):
            fenced = not fenced
        match = None if fenced else HEADING.match(line)
        if match and len(match.group(1)) - 1 <= max_depth + 1:
            found.append((number, len(match.group(1)) - 1, match.group(2)))
    return found


def with_spans(entries, total):
    """Each entry as 'first-last  text', where last is the line before the next entry at the same depth or above."""
    out = []
    for index, (first, depth, text) in enumerate(entries):
        last = total
        for later, later_depth, _ in entries[index + 1:]:
            if later_depth <= depth:
                last = later - 1
                break
        out.append(f"{first}-{last}".ljust(11) + "  " * depth + text)
    return out

SVELTE_BLOCK = re.compile(r"^<(script|style|svelte:head)\b")


def outline(path: Path, max_depth: int) -> list[str]:
    lines = path.read_text(encoding="utf-8", errors="replace").splitlines()
    suffix = path.suffix.lower()
    if suffix in (".ts", ".tsx", ".js", ".mjs", ".cjs"):
        return with_spans(ts_entries(lines, max_depth), len(lines))
    if suffix == ".svelte":
        blocks = [(n, 0, line.strip()) for n, line in enumerate(lines, 1) if SVELTE_BLOCK.match(line)]
        return with_spans(sorted(blocks + ts_entries(lines, max_depth)), len(lines))
    if suffix == ".py":
        return with_spans(py_entries(lines, max_depth), len(lines))
    if suffix == ".md":
        return with_spans(md_entries(lines, max_depth), len(lines))
    return []


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("file")
    parser.add_argument("--depth", type=int, default=2, help="deepest nesting shown (default 2, 0 is top level)")
    parser.add_argument("--match", help="show only entries containing this text (case-insensitive)")
    args = parser.parse_args()
    path = Path(args.file)
    if not path.is_file():
        sys.exit(f"no file at {path}")
    total = sum(1 for _ in path.open(encoding="utf-8", errors="replace"))
    entries = outline(path, args.depth)
    if args.match:
        entries = [entry for entry in entries if args.match.lower() in entry.lower()]
    print(f"{path} ({total} lines)")
    if not entries:
        print("  no outline for this file; search it with Grep (-n) and read the range")
        return
    print("\n".join(entries))


if __name__ == "__main__":
    try:
        main()
    except BrokenPipeError:
        sys.stderr.close()
