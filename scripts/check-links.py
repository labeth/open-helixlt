#!/usr/bin/env python3
"""Checks every relative link in the repository's Markdown files: the target file exists and,
for a #fragment, the target has a heading with that GitHub anchor. External links (http, https,
mailto) are not fetched, so that the check needs no network. Exit 1 on any broken link."""
import pathlib
import re
import sys

root = pathlib.Path(__file__).resolve().parent.parent
link = re.compile(r"(?<!!)\[[^\]]*\]\(([^)\s]+)\)")
heading = re.compile(r"^#{1,6}\s+(.*?)\s*#*\s*$")

def slug(text):
    text = re.sub(r"`([^`]*)`", r"\1", text).strip().lower()
    text = re.sub(r"[^\w\- ]", "", text)
    return text.replace(" ", "-")

def anchors(path):
    seen, out, fence = {}, set(), False
    for line in path.read_text().splitlines():
        if line.startswith("```"):
            fence = not fence
        if fence:
            continue
        m = heading.match(line)
        if m:
            s = slug(m.group(1)); n = seen.get(s, 0); seen[s] = n + 1
            out.add(s if n == 0 else f"{s}-{n}")
    return out

bad = 0
for md in sorted(root.rglob("*.md")):
    if any(p in md.parts for p in (".git", "generated", "node_modules")):
        continue
    fence = False
    for no, line in enumerate(md.read_text().splitlines(), 1):
        if line.startswith("```"):
            fence = not fence
        if fence:
            continue
        for target in link.findall(line):
            if re.match(r"^(https?:|mailto:)", target):
                continue
            file, _, frag = target.partition("#")
            dest = (md.parent / file).resolve() if file else md
            where = f"{md.relative_to(root)}:{no}: {target}"
            if not dest.exists():
                print(f"{where}: no such file"); bad += 1
            elif frag and dest.is_file() and dest.suffix == ".md" and frag not in anchors(dest):
                print(f"{where}: no heading #{frag}"); bad += 1
sys.exit(1 if bad else 0)
