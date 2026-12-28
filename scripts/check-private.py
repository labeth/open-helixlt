#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""No private matter in a public file, in the forms that a program can find: the owner's words quoted, a mail address, a
path of somebody's computer, a business of somebody. The rest needs a reader. The repositories with code have the
same check as a test of their crate repo-policy."""

import re
import subprocess
import sys

FOREIGN = {"LICENSE"}  # a text of others, which stays as it is
MARKS = re.compile(r"(?<!\S)(#|//[/!]?|\*)(?!\S)|\s+")
RULES = {
    "the owner's words, quoted: write their sense": r'\b[Oo]wner\b[^.;]{0,75}([:,]|said) ["“]',
    "a mail address": r"[\w.+-]+(?<!noreply)(?<!\bgit)@(?!example\.|users\.noreply\.)[\w-]+(\.[\w-]+)*\.[A-Za-z]{2,}\b",
    "a path of somebody's computer": r"(/home/|/Users/|\\Users\\)\w",
    "a business of somebody": r"(?i)\bcomp" + r"an(y|ies)\b",
}


def private(text):
    """The names of the rules that the text breaks; a sentence may be wrapped, also in a comment."""
    text = re.sub(r" +", " ", MARKS.sub(" ", text))
    return [name for name, rule in RULES.items() if re.search(rule, text)]


def self_test():
    """Each rule finds its own case and leaves the harmless ones."""
    cases = [
        "# the ^ to the\n# coordinator, verbatim: ~make it so~",
        "somebody" + "@" + "mail.org",
        "cd /" + "home/somebody",
        "A comp" + "any is considered",
    ]
    found = [private(case.replace("~", '"').replace("^", "owner")) for case in cases]
    harmless = "npx tool@1.2.3, a@v1.7.7, git@github.com:a/b, 1+a@users.noreply.github.com, ls /home/. The owner decided to accompany."
    if found != [[name] for name in RULES] or private(harmless):
        sys.exit(f"the rules do not work: {found}, {private(harmless)}")


def main():
    self_test()
    files = subprocess.run(["git", "ls-files", "-z"], capture_output=True, text=True, check=True).stdout.split("\0")
    read, bad = 0, 0
    for file in filter(None, files):
        try:
            with open(file, encoding="utf-8") as f:
                text = f.read()
        except (UnicodeDecodeError, FileNotFoundError):
            continue  # not text, or removed in the working tree
        read += 1
        for name in private(text) if file not in FOREIGN else []:
            bad += 1
            print(f"{file}: {name}")
    if read < 20:
        print(f"only {read} files were read")
    return bad > 0 or read < 20


if __name__ == "__main__":
    sys.exit(main())
