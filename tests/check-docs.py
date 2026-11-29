#!/usr/bin/env python3
"""Lightweight repository documentation & landing-page consistency checks."""
import html
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
errors = []


def check(cond, msg):
    if not cond:
        errors.append(msg)


# 1. Version alignment between plugin/plugin.json, package.json, and docs/CHANGELOG.md
pj = json.loads((ROOT / "plugin/plugin.json").read_text(encoding="utf-8"))
plugin_ver = pj.get("version", "")
pkg = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
pkg_ver = pkg.get("version", "")
changelog = (ROOT / "docs/CHANGELOG.md").read_text(encoding="utf-8")
m_cl = re.search(r"^## \[([^\]]+)\]", changelog, re.M)
changelog_ver = m_cl.group(1) if m_cl else ""
check(
    bool(plugin_ver) and plugin_ver == changelog_ver == pkg_ver,
    f"Version mismatch: plugin.json={plugin_ver!r}, package.json={pkg_ver!r}, CHANGELOG.md={changelog_ver!r}",
)

# 2. Local relative links & images in README.md and docs/README.en.md
for md_rel in ("README.md", "docs/README.en.md"):
    md_path = ROOT / md_rel
    text = md_path.read_text(encoding="utf-8")
    # Strip fenced code blocks before scanning links
    clean = re.sub(r"```[\s\S]*?```", "", text)
    targets = re.findall(r'(?:href|src)="(\.\.?/[^"#?]+)"', clean)
    targets += re.findall(r"\]\((\.\.?/[^)#?]+)\)", clean)
    for t in targets:
        resolved = (md_path.parent / t).resolve()
        check(resolved.exists(), f"Broken relative link in {md_rel}: {t}")

if errors:
    print("FAIL: Documentation consistency checks failed:")
    for e in errors:
        print("  -", e)
    sys.exit(1)

print(f"PASS: Docs consistency checks passed (version={plugin_ver}).")
