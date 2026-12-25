#!/usr/bin/env python3
"""Assemble standalone posts/top-50-from-5000.html from source parts and JSON results."""

import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "top-50-from-5000.html"


def main() -> None:
    css = (HERE / "post.css").read_text(encoding="utf-8").strip()
    body = (HERE / "body.html").read_text(encoding="utf-8").strip()
    js = (HERE / "post.js").read_text(encoding="utf-8").strip()

    data = json.loads((HERE / "results/post.json").read_text(encoding="utf-8"))
    data_js = json.dumps(data, separators=(",", ":"))

    html = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>How do I find my top 50 out of 5,000?</title>
<meta name="description" content="Suppose you have 5,000 items and want to find your 50 favorites with only your own feedback. Some of your answers are wrong. This note compares how much different methods find in a given time.">
<meta name="date" content="2026-12-25">
<meta name="status" content="checkpoint">
<meta name="tags" content="ranking, feedback, simulation">
<style>
{css}
</style>
</head>
<body>
<main>
<nav class="back"><a href="../">&larr; Notes</a></nav>
<header>
<div class="meta"><span>2026-12-25</span><span class="badge">Checkpoint</span></div>
<h1>How do I find my top 50 out of 5,000?</h1>
</header>
<article>
{body}
</article>
<footer>
<p>Methods: the numbers on this page come from simulations and formulas that I wrote for this note, except the times and the counts of the real run. Fig. 2 uses 800 runs per point with new random numbers, after 150 runs per setting chose the number of items to keep. Fig. 3 uses 150 runs per point, Fig. 4 uses 300, and Fig. 5 uses 4,000. The knockouts in Section 6 use 800. The times in the target tables are interpolated between the time budgets that I tested. The averages in Fig. 2 have a standard error of 0.1 to 0.3 percentage points.</p>
</footer>
</main>
<script>
const DATA = {data_js};
{js}
</script>
</body>
</html>
"""
    OUT.write_text(html, encoding="utf-8")
    print(f"Wrote {OUT} ({len(html):,} bytes)")


if __name__ == "__main__":
    main()
