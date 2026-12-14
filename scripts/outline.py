#!/usr/bin/env python3
"""Prints the outline of one long file with line numbers, so an agent reads only the range it needs.

A long file costs thousands of tokens to read and a few hundred to outline. For each kind of file:

    .kt, .kts   declarations (class, object, interface, fun, val, var, typealias), nested ones too, with the lines
                each one spans, so `Read` with offset and limit fetches exactly that declaration
    .py         classes and functions
    .md         headings
    .xml        resource names grouped by prefix (strings.xml and the like), other files by top-level elements

    python3 scripts/outline.py src/app/Room.kt
    python3 scripts/outline.py docs/roadmap/order.md --match room  # only entries containing "room"
    python3 scripts/outline.py src/model/Room.kt --depth 0  # top-level declarations only
"""

import argparse
import re
import sys
from collections import OrderedDict
from pathlib import Path

KOTLIN = re.compile(
    r"^(\s*)(?:@\w+(?:\([^)]*\))?\s+)*(?:(?:public|private|internal|protected|data|sealed|enum|value|abstract|open|"
    r"inline|override|suspend|const|lateinit|operator|infix|tailrec|expect|actual|annotation|companion|inner|fun)\s+)*"
    r"(class|object|interface|fun|val|var|typealias)\b\s*(?:<[^>]*>\s*)?((?:[\w.<>?, ]+\.)?(?:`[^`]+`|\w+))?"
)
PYTHON = re.compile(r"^(\s*)(?:async\s+)?(class|def)\s+(\w+)")
HEADING = re.compile(r"^(#{1,6})\s+(.*)")
RESOURCE = re.compile(r"<(string|plurals|string-array|color|dimen|style|integer|bool|item)\s[^>]*name=\"([^\"]+)\"")
ELEMENT = re.compile(r"^(\s{0,8})<([\w.:-]+)")


def code_entries(lines: list[str], pattern: re.Pattern, max_depth: int, indent: int) -> list[tuple[int, int, str]]:
    """(first line, depth, text) for each declaration no deeper than max_depth. Locals in function bodies are
    skipped by depth: a declaration counts only when it is indented as a member, not inside a body."""
    found = []
    in_function_at = None  # indentation of the function whose body we are in
    for number, line in enumerate(lines, 1):
        match = pattern.match(line)
        if not match:
            continue
        width = len(match.group(1).expandtabs(4))
        if in_function_at is not None and width > in_function_at:
            continue
        in_function_at = width if match.group(2) in ("fun", "def") else None
        depth = width // indent
        if depth > max_depth:
            continue
        name = match.group(3) or ""
        if match.group(2) == "object" and not name:
            name = "(companion)"
        if match.group(2) in ("val", "var") and depth > 0 and "by " not in line and "get()" not in line:
            continue  # plain member properties are noise; top-level ones and delegates stay
        found.append((number, depth, f"{match.group(2)} {name}".strip()))
    return found


def with_spans(entries: list[tuple[int, int, str]], total: int) -> list[str]:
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


def xml_entries(lines: list[str]) -> list[str]:
    names = [(n, m.group(1), m.group(2)) for n, line in enumerate(lines, 1) if (m := RESOURCE.search(line))]
    resources = [entry for entry in names if entry[1] != "item"]
    if len(resources) < 5:
        tops = [(n, m.group(2)) for n, line in enumerate(lines, 1) if (m := ELEMENT.match(line))]
        return [f"{n}".ljust(11) + tag for n, tag in tops[:80]]
    groups: "OrderedDict[str, list[int]]" = OrderedDict()
    for number, _, name in resources:
        groups.setdefault(name.split("_")[0], []).append(number)
    return [
        f"{numbers[0]}-{numbers[-1]}".ljust(11) + f"{prefix}_* ({len(numbers)})"
        for prefix, numbers in groups.items()
    ]


def outline(path: Path, max_depth: int = 2) -> list[str]:
    lines = path.read_text(encoding="utf-8", errors="replace").splitlines()
    suffix = path.suffix.lower()
    if suffix in (".kt", ".kts"):
        return with_spans(code_entries(lines, KOTLIN, max_depth, 4), len(lines))
    if suffix == ".py":
        return with_spans(code_entries(lines, PYTHON, max_depth, 4), len(lines))
    if suffix == ".md":
        entries, fenced = [], False
        for number, line in enumerate(lines, 1):
            if line.startswith("```"):
                fenced = not fenced
            match = None if fenced else HEADING.match(line)
            if match and len(match.group(1)) - 1 <= max_depth + 1:
                entries.append((number, len(match.group(1)) - 1, match.group(2)))
        return with_spans(entries, len(lines))
    if suffix == ".xml":
        return xml_entries(lines)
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
