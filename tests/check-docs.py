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


# 1. Version alignment between plugin/plugin.json and docs/CHANGELOG.md
pj = json.loads((ROOT / "plugin/plugin.json").read_text(encoding="utf-8"))
plugin_ver = pj.get("version", "")
changelog = (ROOT / "docs/CHANGELOG.md").read_text(encoding="utf-8")
m_cl = re.search(r"^## \[([^\]]+)\]", changelog, re.M)
changelog_ver = m_cl.group(1) if m_cl else ""
check(
    bool(plugin_ver) and plugin_ver == changelog_ver,
    f"Version mismatch: plugin.json={plugin_ver!r} vs CHANGELOG.md top={changelog_ver!r}",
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

# 3. docs/index.html: copy buttons match displayed code, anchors exist, local assets exist
index_html = (ROOT / "docs/index.html").read_text(encoding="utf-8")
ids = set(re.findall(r'\bid="([^"]+)"', index_html))
for anchor in re.findall(r'<a[^>]+href="#([^"]+)"', index_html):
    check(anchor in ids, f"Missing anchor target #{anchor} in docs/index.html")

for asset in re.findall(r'(?:src|data-zh-src|data-en-src)="(\./[^"]+)"', index_html):
    resolved = (ROOT / "docs" / asset).resolve()
    check(resolved.exists(), f"Missing local asset in docs/index.html: {asset}")

copy_blocks = re.findall(
    r'<div class="code-wrap">\s*<button[^>]*data-copy=(?:"([^"]*)"|\'([^\']*)\')[^>]*>.*?</button>\s*<pre><code>([\s\S]*?)</code></pre>',
    index_html,
)
check(len(copy_blocks) >= 4, f"Expected >=4 copy blocks in docs/index.html, found {len(copy_blocks)}")
for dq, sq, code_raw in copy_blocks:
    copied = html.unescape(dq if dq else sq).strip()
    displayed = html.unescape(code_raw).strip()
    check(
        copied == displayed,
        f"Copy button mismatch in docs/index.html:\n  data-copy: {copied!r}\n  displayed: {displayed!r}",
    )

if errors:
    print("FAIL: Documentation consistency checks failed:")
    for e in errors:
        print("  -", e)
    sys.exit(1)

print(f"PASS: Docs consistency checks passed (version={plugin_ver}, copy_blocks={len(copy_blocks)}).")
