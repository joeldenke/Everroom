#!/usr/bin/env python3
"""PreToolUse hook for Bash: closes the shell side doors around read-guard.py, and the ways into main around the check.

Output from a Bash call stays in the context for the rest of the session, just like a Read. One habit costs the most:

- `cat`, or `sed -n`/`head`/`tail` over more lines than read-guard allows, on a long file. Denied when the file is over
  read-guard's MAX_LINES or MAX_BYTES and the output is not piped on (to grep, wc, head ...) or redirected.

And one way into main: `scripts/verify.mjs merge`, which requires a receipt that holds (ADR 0013). `gh pr merge` and
writes to GitHub's merge endpoints are denied. It catches slips, not someone who hides a command.

Anything it cannot parse passes, so a hook bug never blocks work.
"""

import json
import os
import re
import shlex
import sys

MAX_LINES = 400  # the same limits as read-guard.py
MAX_BYTES = 16_000
SEGMENT = re.compile(r"&&|\|\||;|\n")
MERGE_URL = re.compile(r"pulls/\d+/(merge|ccr/auto_merge)\b|repos/[^/\s]+/[^/\s]+/merges\b|git/refs/heads/main\b")
WRITES = re.compile(r"(-X|--method|--request)[ =]?(PUT|POST|PATCH)\b|\s(-[fFd]|--field|--raw-field|--input|--data)\b", re.I)


def deny(reason):
    json.dump(
        {
            "hookSpecificOutput": {
                "hookEventName": "PreToolUse",
                "permissionDecision": "deny",
                "permissionDecisionReason": reason,
            },
        },
        sys.stdout,
    )


def file_cost(path, cwd):
    """(lines, bytes) of a regular file, or None."""
    full = path if os.path.isabs(path) else os.path.join(cwd, path)
    if not os.path.isfile(full):
        return None
    with open(full, "rb") as file:
        lines = sum(1 for _ in file)
    return lines, os.path.getsize(full)


def too_big(cost):
    return cost is not None and (cost[0] > MAX_LINES or cost[1] > MAX_BYTES)


def sed_span(script):
    """Number of lines a `sed -n 'A,Bp'` prints (a huge number for `A,$p`), or None for any other script."""
    match = re.fullmatch(r"(\d+),(\d+|\$)p", script.strip())
    if not match:
        return None
    end = match.group(2)
    return sys.maxsize if end == "$" else int(end) - int(match.group(1)) + 1


def check_reader(words, cwd):
    """A reason to deny one unpiped command that prints a file, or None."""
    name = os.path.basename(words[0])
    args = [w for w in words[1:] if not w.startswith("-")]
    if name == "cat":
        for arg in args:
            cost = file_cost(arg, cwd)
            if too_big(cost):
                return arg, cost
    elif name == "sed" and "-n" in words and len(args) >= 2:
        span = sed_span(args[0])
        cost = file_cost(args[-1], cwd)
        if span is not None and span > MAX_LINES and too_big(cost):
            return args[-1], cost
    elif name in ("head", "tail"):
        count = None
        for i, word in enumerate(words):
            if word == "-n" and i + 1 < len(words):
                count = words[i + 1]
            elif re.fullmatch(r"-n?\d+", word):
                count = word.lstrip("-n")
        count = int(count.lstrip("+-")) if count and count.lstrip("+-").isdigit() else 10
        if count > MAX_LINES:
            for arg in [a for a in args if a != str(count)]:
                cost = file_cost(arg, cwd)
                if too_big(cost):
                    return arg, cost
    return None


def merges(segment):
    """Whether one command merges into main past scripts/verify.mjs."""
    words = segment.split()
    while words and re.fullmatch(r"\w+=.*", words[0]):
        words = words[1:]
    if not words or os.path.basename(words[0]) not in ("gh", "curl"):
        return False
    return words[1:3] == ["pr", "merge"] or bool(MERGE_URL.search(segment) and WRITES.search(segment))


def check(command, cwd):
    if "<<" in command:
        command = command.split("\n", 1)[0]  # a heredoc body is data, not commands
    for segment in SEGMENT.split(command):
        if merges(segment):
            return (
                "Merge with `node scripts/verify.mjs merge <pr> --owner-said-yes`, only once the owner has said yes: it "
                "requires a check receipt that holds. If it refuses, fix what it names; never go around it."
            )
        pipes = segment.split("|")
        first = pipes[0]
        if len(pipes) > 1 or ">" in re.sub(r"\d?>&\d", "", first):
            continue  # piped on or redirected: the output is filtered or goes to a file
        try:
            words = shlex.split(first)
        except ValueError:
            continue
        while words and re.fullmatch(r"\w+=.*", words[0]):
            words = words[1:]  # leading VAR=value assignments
        if words and words[0] == "cd" and len(words) > 1:
            cwd = words[1] if os.path.isabs(words[1]) else os.path.join(cwd, words[1])
            continue
        if not words:
            continue
        hit = check_reader(words, cwd)
        if hit:
            path, (lines, size) = hit
            return (
                f"{os.path.basename(path)} has {lines} lines and {size // 1000} KB (~{size // 4} tokens; limits "
                f"{MAX_LINES} lines, {MAX_BYTES // 1000} KB). Find the lines first with Grep or "
                f"`python3 scripts/outline.py {path}`, then print only that range (`sed -n 'A,Bp'`, at most "
                f"{MAX_LINES} lines). To understand the whole file, hand it to the `digest` subagent."
            )
    return None


def main() -> None:
    try:
        event = json.load(sys.stdin)
        command = (event.get("tool_input") or {}).get("command") or ""
        cwd = event.get("cwd") or os.getcwd()
        reason = check(command, cwd)
    except Exception:
        return
    if reason:
        deny(reason)


if __name__ == "__main__":
    main()
