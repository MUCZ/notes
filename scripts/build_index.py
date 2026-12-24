#!/usr/bin/env python3
"""Scan posts/ for HTML notes and generate root index.html."""

from __future__ import annotations

import html
from dataclasses import dataclass
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parent.parent
POSTS_DIR = ROOT / "posts"
OUTPUT_FILE = ROOT / "index.html"

SITE_TITLE = "Research Notes"
SITE_SUBTITLE = "Working notes, checkpoints, and deep dives."
GITHUB_URL = "https://github.com/MUCZ/notes"

STATUS_LABELS = {
    "deep-dive": "Deep Dive",
    "checkpoint": "Checkpoint",
    "parked": "Parked",
}


@dataclass
class PostMeta:
    title: str
    href: str
    date: str
    status_key: str
    status_label: str
    description: str
    tags: list[str]
    slug: str


class HeadMetaParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self._in_title = False
        self.title_parts: list[str] = []
        self.meta: dict[str, str] = {}

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        tag_lower = tag.lower()
        if tag_lower == "title":
            self._in_title = True
        elif tag_lower == "meta":
            attr_map = {k.lower(): (v or "") for k, v in attrs}
            name = attr_map.get("name", "").strip().lower()
            content = attr_map.get("content", "").strip()
            if name and content and name not in self.meta:
                self.meta[name] = content

    def handle_endtag(self, tag: str) -> None:
        if tag.lower() == "title":
            self._in_title = False

    def handle_data(self, data: str) -> None:
        if self._in_title:
            self.title_parts.append(data)

    @property
    def title(self) -> str:
        return " ".join("".join(self.title_parts).split())


def normalize_status(raw: str) -> tuple[str, str]:
    cleaned = " ".join(raw.strip().split())
    if not cleaned:
        return "", ""
    key = cleaned.lower().replace(" ", "-")
    label = STATUS_LABELS.get(key, cleaned)
    return key, label


def parse_post(html_path: Path, href: str, slug: str) -> PostMeta:
    parser = HeadMetaParser()
    parser.feed(html_path.read_text(encoding="utf-8", errors="replace"))

    title = parser.title or slug.replace("-", " ").replace("_", " ").title()
    date = parser.meta.get("date", "")
    status_key, status_label = normalize_status(parser.meta.get("status", ""))
    description = parser.meta.get("description", "")
    raw_tags = parser.meta.get("tags", "")
    tags = [t.strip() for t in raw_tags.split(",") if t.strip()]

    return PostMeta(
        title=title,
        href=href,
        date=date,
        status_key=status_key,
        status_label=status_label,
        description=description,
        tags=tags,
        slug=slug,
    )


def discover_posts() -> list[PostMeta]:
    if not POSTS_DIR.exists():
        return []

    posts: list[PostMeta] = []
    for entry in sorted(POSTS_DIR.iterdir(), key=lambda p: p.name.lower()):
        if entry.name.startswith(("_", ".")):
            continue

        if entry.is_file() and entry.suffix.lower() == ".html":
            href = f"posts/{quote(entry.name)}"
            posts.append(parse_post(entry, href, entry.stem))
        elif entry.is_dir():
            index_file = entry / "index.html"
            if index_file.is_file():
                href = f"posts/{quote(entry.name)}/"
                posts.append(parse_post(index_file, href, entry.name))

    posts.sort(key=lambda p: (p.date != "", p.date, p.slug.lower()), reverse=True)
    return posts


def render_post_item(post: PostMeta) -> str:
    esc = lambda s: html.escape(s, quote=True)

    meta_bits: list[str] = []
    if post.date:
        meta_bits.append(f'<time class="date">{esc(post.date)}</time>')
    if post.status_label:
        status_cls = f"badge badge-{esc(post.status_key)}"
        meta_bits.append(f'<span class="{status_cls}">{esc(post.status_label)}</span>')

    meta_html = f'<div class="item-meta">{" ".join(meta_bits)}</div>' if meta_bits else ""
    desc_html = f'<p class="item-desc">{esc(post.description)}</p>' if post.description else ""

    tags_html = ""
    if post.tags:
        tag_spans = "".join(f'<span class="tag">{esc(tag)}</span>' for tag in post.tags)
        tags_html = f'<div class="tags">{tag_spans}</div>'

    return (
        f'      <li class="note-item" data-status="{esc(post.status_key)}">\n'
        f'        <a class="note-link" href="{esc(post.href)}">\n'
        f'          {meta_html}\n'
        f'          <h2 class="item-title">{esc(post.title)}</h2>\n'
        f'          {desc_html}\n'
        f'          {tags_html}\n'
        f'        </a>\n'
        f'      </li>'
    )


def render_filters(posts: list[PostMeta]) -> str:
    seen: dict[str, str] = {}
    for key in ("deep-dive", "checkpoint", "parked"):
        if any(p.status_key == key for p in posts):
            seen[key] = STATUS_LABELS[key]
    for p in posts:
        if p.status_key and p.status_key not in seen:
            seen[p.status_key] = p.status_label

    if not seen:
        return ""

    buttons = ['<button class="filter-btn active" data-filter="all" type="button">All</button>']
    for key, label in seen.items():
        buttons.append(
            f'<button class="filter-btn" data-filter="{html.escape(key, quote=True)}" type="button">'
            f'{html.escape(label, quote=True)}</button>'
        )
    return f'    <div class="filters" role="group" aria-label="Filter by status">\n      {" ".join(buttons)}\n    </div>'


def render_index(posts: list[PostMeta]) -> str:
    esc = lambda s: html.escape(s, quote=True)
    filters_html = render_filters(posts)

    if posts:
        items_html = "\n".join(render_post_item(p) for p in posts)
        body_html = f'    <ul class="note-list">\n{items_html}\n    </ul>'
    else:
        body_html = (
            '    <div class="empty">\n'
            '      <p>No published notes yet.</p>\n'
            '      <p class="empty-hint">Drop an HTML file into <code>posts/</code>, run '
            '<code>python3 scripts/build_index.py</code>, and push to <code>main</code>.</p>\n'
            '    </div>'
        )

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{esc(SITE_TITLE)}</title>
  <meta name="description" content="{esc(SITE_SUBTITLE)}">
  <style>
    :root {{
      --bg: #fafaf8;
      --surface: #ffffff;
      --text: #18181b;
      --muted: #52525b;
      --subtle: #71717a;
      --border: #e4e4e7;
      --hover: #f4f4f2;
    }}

    * {{ box-sizing: border-box; }}

    body {{
      margin: 0;
      background: var(--bg);
      color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      line-height: 1.6;
      -webkit-font-smoothing: antialiased;
    }}

    main {{
      max-width: 780px;
      margin: 0 auto;
      padding: 56px 24px 96px;
    }}

    header {{
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 24px;
      padding-bottom: 24px;
      border-bottom: 1px solid var(--border);
    }}

    h1 {{
      margin: 0 0 6px;
      font-size: 28px;
      font-weight: 650;
      letter-spacing: -0.02em;
    }}

    .subtitle {{
      margin: 0;
      color: var(--muted);
      font-size: 15px;
    }}

    .repo-link {{
      font-size: 13px;
      color: var(--subtle);
      text-decoration: none;
      white-space: nowrap;
    }}

    .repo-link:hover {{
      color: var(--text);
    }}

    .filters {{
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 20px;
    }}

    .filter-btn {{
      appearance: none;
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--muted);
      border-radius: 999px;
      padding: 5px 12px;
      font-size: 13px;
      cursor: pointer;
    }}

    .filter-btn:hover {{
      color: var(--text);
      border-color: #a1a1aa;
    }}

    .filter-btn.active {{
      background: var(--text);
      color: #ffffff;
      border-color: var(--text);
    }}

    .note-list {{
      list-style: none;
      margin: 24px 0 0;
      padding: 0;
    }}

    .note-item {{
      border-bottom: 1px solid var(--border);
    }}

    .note-item[hidden] {{
      display: none;
    }}

    .note-link {{
      display: block;
      padding: 20px 12px;
      margin: 0 -12px;
      border-radius: 8px;
      text-decoration: none;
      color: inherit;
      transition: background 0.12s ease;
    }}

    .note-link:hover {{
      background: var(--hover);
    }}

    .item-meta {{
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 6px;
      font-size: 13px;
      color: var(--subtle);
    }}

    .date {{
      font-variant-numeric: tabular-nums;
    }}

    .badge {{
      display: inline-block;
      padding: 1px 8px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 500;
      background: #f4f4f5;
      color: #3f3f46;
    }}

    .badge-deep-dive {{
      background: #ecfdf5;
      color: #047857;
    }}

    .badge-checkpoint {{
      background: #eff6ff;
      color: #1d4ed8;
    }}

    .badge-parked {{
      background: #fef3c7;
      color: #b45309;
    }}

    .item-title {{
      margin: 0;
      font-size: 18px;
      font-weight: 600;
      line-height: 1.35;
      color: var(--text);
    }}

    .item-desc {{
      margin: 6px 0 0;
      font-size: 14px;
      color: var(--muted);
    }}

    .tags {{
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 10px;
    }}

    .tag {{
      font-size: 12px;
      color: var(--subtle);
      background: #f4f4f5;
      padding: 1px 7px;
      border-radius: 4px;
    }}

    .empty {{
      margin-top: 40px;
      padding: 32px;
      border: 1px dashed var(--border);
      border-radius: 10px;
      background: var(--surface);
      color: var(--muted);
    }}

    .empty p {{
      margin: 0 0 8px;
    }}

    .empty p:last-child {{
      margin-bottom: 0;
    }}

    .empty-hint {{
      font-size: 14px;
      color: var(--subtle);
    }}

    code {{
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 0.9em;
      background: #f4f4f5;
      padding: 2px 5px;
      border-radius: 4px;
    }}
  </style>
</head>
<body>
  <main>
    <header>
      <div>
        <h1>{esc(SITE_TITLE)}</h1>
        <p class="subtitle">{esc(SITE_SUBTITLE)}</p>
      </div>
      <a class="repo-link" href="{esc(GITHUB_URL)}" target="_blank" rel="noopener">GitHub &nearr;</a>
    </header>
{filters_html}
{body_html}
  </main>
  <script>
    const buttons = document.querySelectorAll(".filter-btn");
    const items = document.querySelectorAll(".note-item");
    buttons.forEach((btn) => {{
      btn.addEventListener("click", () => {{
        const target = btn.dataset.filter;
        buttons.forEach((b) => b.classList.toggle("active", b === btn));
        items.forEach((item) => {{
          item.hidden = target !== "all" && item.dataset.status !== target;
        }});
      }});
    }});
  </script>
</body>
</html>
"""


def main() -> None:
    posts = discover_posts()
    OUTPUT_FILE.write_text(render_index(posts), encoding="utf-8")
    print(f"Generated {OUTPUT_FILE.relative_to(ROOT)} with {len(posts)} note(s).")


if __name__ == "__main__":
    main()
