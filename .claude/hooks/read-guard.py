#!/usr/bin/env python3
"""PreToolUse hook for Read: stops whole-file reads of long text files and reads of large images.

A file over MAX_LINES or MAX_BYTES (long lines: 400 lines of 120 characters is ~12k tokens) read without `offset` or
`limit` costs thousands of tokens that stay in the context for the
rest of the session, usually to find a few lines. The hook denies such a read and tells Claude to search with Grep
or read the lines it needs. A read with `offset` or `limit` always passes, so reading a whole file stays possible
when it is really needed. PDFs and notebooks always pass. Any error lets the read through.

An image costs about width x height / 750 tokens. One larger than MAX_SIDE px on a side or MAX_PIXELS in all (a
full-resolution preview, screenshot or diff) is denied with a pointer to scripts/ai_image.py, which halves it and
cuts tall images into readable tiles. Its tiles always pass, so does `ai_image.py --scale 1` for full detail.
Generated files (build/, .svelte-kit/, src/lib/paraglide/, node_modules/, package-lock.json) are always denied.
"""

import json
import os
import struct
import sys

MAX_LINES = 400
MAX_BYTES = 16_000  # ~4k tokens; also used by bash-guard.py
MAX_SIDE = 1300  # the same limits as scripts/ai_image.py, so its tiles pass
MAX_PIXELS = 1_300_000
IMAGES = (".png", ".jpg", ".jpeg", ".gif", ".webp")
ALWAYS_ALLOWED = (".pdf", ".ipynb")
GENERATED_DIRS = {"build", ".svelte-kit", "paraglide", "node_modules"}


def image_size(path):
    """(width, height), or None when it cannot be read cheaply."""
    with open(path, "rb") as file:
        head = file.read(24)
    if head[:8] == b"\x89PNG\r\n\x1a\n":
        return struct.unpack(">II", head[16:24])
    try:
        from PIL import Image

        with Image.open(path) as image:
            return image.size
    except Exception:
        return None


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


def check_image(path):
    size = image_size(path)
    if not size:
        return
    width, height = size
    if max(width, height) <= MAX_SIDE and width * height <= MAX_PIXELS:
        return
    deny(
        f"{os.path.basename(path)} is {width}x{height} px (~{width * height // 750} tokens, and the model scales "
        f"it down anyway). Shrink it first: `python3 scripts/ai_image.py {path}` halves it, cuts tall images into "
        f"tiles and prints their paths; Read those. Use --scale 1 for full detail."
    )


def main() -> None:
    try:
        tool_input = json.load(sys.stdin).get("tool_input") or {}
        path = tool_input.get("file_path") or ""
        if not path or not os.path.isfile(path):
            return
        if path.lower().endswith(IMAGES):
            check_image(path)
            return
        parts = os.path.normpath(path).split(os.sep)
        if GENERATED_DIRS.intersection(parts) or os.path.basename(path) == "package-lock.json":
            deny(
                f"{os.path.basename(path)} is generated (build output, SvelteKit or Paraglide output, or the "
                f"lockfile). Read the source in src/, messages/ or package.json instead."
            )
            return
        if tool_input.get("offset") is not None or tool_input.get("limit") is not None:
            return
        if path.lower().endswith(ALWAYS_ALLOWED):
            return
        size = os.path.getsize(path)
        with open(path, "rb") as file:
            lines = sum(1 for _ in file)
    except Exception:
        return
    if lines <= MAX_LINES and size <= MAX_BYTES:
        return
    reason = (
        f"{os.path.basename(path)} has {lines} lines and {size // 1000} KB (limits {MAX_LINES} lines, "
        f"{MAX_BYTES // 1000} KB, ~{size // 4} tokens). Get its outline with line ranges: "
        f"`python3 scripts/outline.py {path}` (or Grep with -n and -C), then Read only that range with offset "
        f"and limit. To understand the whole file, hand it to the `digest` subagent with your question. If you "
        f"really need every line in this context, Read it again with limit={lines}."
    )
    deny(reason)


if __name__ == "__main__":
    main()
