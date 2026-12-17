"""Package the same frames in a contact sheet, an offline index and a PowerPoint."""

import calendar
import json
from html import escape

from PIL import Image
from pptx import Presentation
from pptx.util import Inches


def make_guide(out, plan, data):
    pages = plan["pages"]
    deck = Presentation()
    deck.slide_width = Inches(13 + 1 / 3)
    deck.slide_height = Inches(7.5)
    deck.core_properties.title = "Agent Wrapped " + str(data["year"])
    deck.core_properties.author = ""
    deck.core_properties.last_modified_by = ""
    deck.core_properties.comments = ""
    cards = []
    script = [f"# Agent Wrapped · {data['year']}", ""]
    columns = 3 if len(pages) % 3 == 0 else 4
    sheet = Image.new(
        "RGB", (columns * 516 - 4, ((len(pages) + columns - 1) // columns) * 292 - 4), "#302c2b"
    )
    for i, p in enumerate(pages):
        im = out / p["image"]
        title = p["title"]
        summary = f"{p['value']} {p['label']}"
        caption = f"{title} · {summary}"
        slide = deck.slides.add_slide(deck.slide_layouts[6])
        slide.shapes.add_picture(str(im), 0, 0, deck.slide_width, deck.slide_height)
        slide.notes_slide.notes_text_frame.text = f"{caption}\n{p['sub']}\n{p['visual']}"
        with Image.open(im) as image:
            if image.size != (1920, 1080):
                raise ValueError("Unexpected slide dimensions")
            thumb = image.convert("RGB").resize((512, 288), Image.Resampling.LANCZOS)
        sheet.paste(thumb, (i % columns * 516, i // columns * 292))
        stamp = f"{int(p['start']) // 60}:{int(p['start']) % 60:02d}"
        cards.append(f"""<article id="{p["id"]}"><a href="index.html?t={p["at"]}"><img src="{p["image"]}" alt="{escape(caption)}"></a>
          <small>{i + 1:02d} &nbsp; / &nbsp; {escape(title)} &nbsp; · &nbsp; {stamp}</small>
          <h2>{escape(summary)}</h2><p>{escape(p["visual"])}</p>
          <a href="{p["image"]}" download>Save frame</a></article>""")
        script += [
            f"## {i + 1:02d} · {title} · {p['start']:g} s",
            f"{summary} · {p['sub']}",
            "",
            p["visual"],
            "",
        ]
    sheet.save(out / "preview.jpg", quality=93)
    deck.save(str(out / "slides.pptx"))
    (out / "SCRIPT.md").write_text("\n".join(script), encoding="utf8")
    (out / "timeline.json").write_text(json.dumps(plan, indent=2) + "\n", encoding="utf8")
    facts = {k: v for k, v in data.items() if k not in ("field", "pairs")}
    facts["sharedPaths"] = len(data["pairs"])
    (out / "summary.json").write_text(json.dumps(facts, indent=2) + "\n", encoding="utf8")
    table = ""
    for i, (codex, claude) in enumerate(data["monthly"], 1):
        key = f"{data['year']}-{i:02}"
        days = sum(v.startswith(key) for v in data["daily"])
        commits = sum(n for d, n in data["commits"].items() if d.startswith(key))
        table += f"<tr><th>{calendar.month_abbr[i]}</th><td>{codex:,}</td><td>{claude:,}</td><td>{days}</td><td>{commits:,}</td></tr>"
    video = '<a href="agent-wrapped.mp4">MP4</a>' if plan["video"] else ""
    sample = " · Synthetic demo" if data["demo"] else ""
    html = f"""<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Agent Wrapped · {data["year"]}</title>
<style>
*{{box-sizing:border-box}}body{{background:#faefdf;color:#302c2b;margin:0;font:17px/1.45 system-ui,sans-serif}}
main{{margin:auto;padding:34px 4.5vw 80px;max-width:1510px}}header,nav{{display:flex;align-items:center;gap:9px 24px;flex-wrap:wrap}}header{{justify-content:space-between}}
a{{color:inherit;text-underline-offset:4px}}a:hover{{color:#93402c}}h1,h2{{letter-spacing:-.06em;line-height:1.03;margin:0}}h1{{font-size:clamp(50px,7vw,105px);margin:50px 0 15px}}
h2{{font-size:clamp(26px,3vw,47px)}}p{{margin:12px 0;max-width:66ch}}section{{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:46px 26px;margin:42px 0 56px}}
img{{width:100%;display:block;aspect-ratio:16/9}}small{{display:block;font-size:14px;font-weight:650;letter-spacing:.06em;text-transform:uppercase;margin:18px 0 6px;color:#923e2a}}
summary{{cursor:pointer;font-weight:670}}table{{font-variant-numeric:tabular-nums;border-collapse:collapse;width:100%;max-width:840px}}
td,th{{text-align:right;padding:7px 8px;border-bottom:1px solid #baa992}}th:first-child{{text-align:left}}details{{margin-top:28px}}.table{{overflow:auto;margin-top:28px}}
@media(max-width:760px){{section{{grid-template-columns:1fr}}nav{{font-size:15px}}}}
</style><main><header><b>Agent Wrapped &nbsp; / &nbsp; {data["year"]}{sample}</b><nav><a href="index.html">Play</a>{video}
<a href="slides.pptx">PowerPoint</a><a href="preview.jpg">All frames</a><a href="#months">By month</a></nav></header>
<h1>Your year with agents.</h1><p>{len(pages)} slides &nbsp; / &nbsp; {plan["duration"]:g} seconds &nbsp; / &nbsp; Select any image to pause there.</p>
<section>{"".join(cards)}</section>
<h2 id="months">By month</h2><div class="table"><table><thead><tr><th>Month</th><th>Codex</th><th>Claude</th><th>Active days</th><th>Commits</th></tr></thead><tbody>{table}</tbody></table></div>
<details><summary>How the counts work</summary>
<p>Session starts use {escape(data["zone"])}. A session can stay active on several days. Only records in the selected folders count. Zero can mean no recorded activity.</p>
<p>Git totals use the selected author email. They measure project work, regardless of agent involvement. Branch tips show recorded names. Forks illustrate growth and do not claim Git ancestry.</p>
<p>Dense charts group or sample marks. Headline totals use the full selection. Species summarize activity patterns. Project and skill labels can be aliases.</p>
<nav><a href="summary.json">Aggregates</a><a href="SCRIPT.md">Script</a><a href="timeline.json">Timeline</a></nav></details></main></html>"""
    (out / "review.html").write_text(html, encoding="utf8")
