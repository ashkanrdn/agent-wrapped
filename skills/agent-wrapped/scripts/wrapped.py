# /// script
# requires-python = ">=3.11"
# dependencies = ["playwright==1.58.0", "python-pptx==1.0.2", "imageio-ffmpeg==0.6.0", "tzdata>=2024.1"]
# ///
"""Generate a local Agent Wrapped edition. Run with uv run wrapped.py --help."""

import argparse
import base64
import json
import os
import shutil
import subprocess
import sys
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from report import build

ASSETS = Path(__file__).resolve().parents[1] / "assets"


def args():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument(
        "--root",
        type=Path,
        action="append",
        help="Include sessions rooted here or below. Repeat for multiple folders. Default is the current directory.",
    )
    ap.add_argument("--year", type=int, help="Calendar year in --tz. Defaults to this year.")
    ap.add_argument("--tz", default="UTC", help="IANA timezone")
    ap.add_argument(
        "--codex-home", type=Path, default=Path(os.environ.get("CODEX_HOME", "~/.codex"))
    )
    ap.add_argument(
        "--claude-home", type=Path, default=Path(os.environ.get("CLAUDE_CONFIG_DIR", "~/.claude"))
    )
    ap.add_argument(
        "--out",
        type=Path,
        help="Fresh output directory. Defaults to artifacts/agent-wrapped-YEAR/year.",
    )
    ap.add_argument(
        "--names",
        action="store_true",
        help="Reveal folder names and skill/model labels in local exports",
    )
    ap.add_argument(
        "--aliases",
        type=Path,
        help="Local JSON object mapping folder names or absolute folders to display labels",
    )
    ap.add_argument("--no-git", action="store_true", help="Skip repository inspection")
    ap.add_argument("--email", help="Override Git author email for all included repositories")
    prs = ap.add_mutually_exclusive_group()
    prs.add_argument("--prs", type=Path, help="Local JSON array with createdAt and mergedAt")
    prs.add_argument(
        "--github", action="append", help="Opt in to gh pr list for OWNER/REPO, repeatable"
    )
    ap.add_argument("--demo", action="store_true", help="Generate an entirely synthetic edition")
    ap.add_argument(
        "--preview",
        action="store_true",
        help="Render all stills, player, deck and guide. Skip the MP4.",
    )
    ap.add_argument(
        "--install-browser",
        action="store_true",
        help="Download Playwright Chromium when no browser is installed",
    )
    ap.add_argument(
        "--width",
        type=int,
        choices=[640, 1280, 1920],
        default=1920,
        help="Video width. Slides remain 1920 by 1080.",
    )
    ap.add_argument("--fps", type=int, choices=[12, 24, 30], default=30)
    a = ap.parse_args()
    if a.demo and (a.root or a.github or a.prs or a.aliases or a.email):
        ap.error("Use --demo by itself, without any private sources.")
    return a


def player(data):
    encoded = json.dumps(data, separators=(",", ":"), allow_nan=False).replace("<", r"\u003c")
    font = base64.b64encode((ASSETS / "dm-sans.woff2").read_bytes()).decode()
    src = "\n".join(
        (ASSETS / f).read_text(encoding="utf8") for f in ["garden.js", "landscape.js", "story.js"]
    )
    html = (ASSETS / "player.html").read_text(encoding="utf8")
    return html.replace("@@FONT@@", font).replace("@@SOURCE@@", src).replace("@@DATA@@", encoded)


def browser_for(pw, setup):
    from playwright.sync_api import Error

    for options in ({"channel": "chrome"}, {}, {"channel": "msedge"}):
        try:
            return pw.chromium.launch(
                **options, args=["--disable-background-networking", "--disable-gpu"]
            )
        except Error:
            continue
    if not setup:
        raise ValueError(
            "No supported browser. Install Chrome or add --install-browser to download Chromium."
        )
    subprocess.run([sys.executable, "-m", "playwright", "install", "chromium"], check=True)
    return pw.chromium.launch()


def encode(page, out, seconds, width, fps):
    import imageio_ffmpeg

    exe = shutil.which("ffmpeg") or imageio_ffmpeg.get_ffmpeg_exe()
    path = out / "agent-wrapped.mp4"
    frames = round(seconds * fps)
    cmd = [
        exe,
        "-hide_banner",
        "-loglevel",
        "error",
        "-f",
        "image2pipe",
        "-framerate",
        str(fps),
        "-vcodec",
        "mjpeg",
        "-i",
        "pipe:0",
        "-an",
        "-c:v",
        "libx264",
        "-preset",
        "fast",
        "-crf",
        "17",
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
        "-threads",
        "4",
        str(path),
    ]
    with subprocess.Popen(cmd, stdin=subprocess.PIPE) as proc:
        try:
            for j in range(0, frames, 6):
                times = [i / fps for i in range(j, min(j + 6, frames))]
                batch = page.evaluate(
                    '([ts,w])=>ts.map(t=>still(t,w,"image/jpeg"))', [times, width]
                )
                for encoded in batch:
                    proc.stdin.write(base64.b64decode(encoded))
                if j % (fps * 6) == 0:
                    print(f"Film {j}/{frames}", flush=True)
        finally:
            proc.stdin.close()
        if proc.wait():
            raise ValueError("FFmpeg failed. Check H.264 support and available disk space.")
    actual, _ = imageio_ffmpeg.count_frames_and_secs(str(path))
    if actual != frames:
        raise ValueError(f"Exported {actual} of {frames} frames.")


def render(a, data, out):
    from guide import make_guide
    from playwright.sync_api import sync_playwright

    (out / "index.html").write_text(player(data), encoding="utf8")
    (out / "slides").mkdir()
    for name in ["DM-Sans-LICENSE.txt"]:
        shutil.copyfile(ASSETS / name, out / name)
    with sync_playwright() as pw:
        browser = browser_for(pw, a.install_browser)
        try:
            page = browser.new_page(
                offline=True, viewport={"width": 1920, "height": 1080}, reduced_motion="reduce"
            )
            page.goto((out / "index.html").as_uri() + "?t=0")
            plan = page.evaluate("window.ready")
            if not plan or not plan.get("pages"):
                raise ValueError("The player failed to load.")
            plan.update(year=data["year"], demo=data["demo"], video=not a.preview)
            for i, p in enumerate(plan["pages"], 1):
                p["image"] = f"slides/{i:02d}-{p['id']}.png"
                raw = page.evaluate('t=>still(t,1920,"image/png")', p["at"])
                (out / p["image"]).write_bytes(base64.b64decode(raw))
            make_guide(out, plan, data)
            print(
                f"Prepared {len(plan['pages'])} slides, {plan['duration']:g} seconds.", flush=True
            )
            if not a.preview:
                encode(page, out, plan["duration"], a.width, a.fps)
        finally:
            browser.close()


def main():
    a = args()
    zone = ZoneInfo(a.tz)
    a.year = a.year or datetime.now(zone).year
    if not 1970 <= a.year <= 9998:
        raise ValueError("Expected a four-digit calendar year after 1969")
    folder = (a.root[0] if a.root else Path.cwd()).expanduser().resolve()
    dest = (
        (a.out or folder / "artifacts" / f"agent-wrapped-{a.year}" / "year").expanduser().absolute()
    )
    if dest.exists() or dest.is_symlink():
        if a.out:
            raise ValueError("Choose a new --out folder to keep the existing edition.")
        i = 2
        while (dest.parent / f"year-{i}").exists():
            i += 1
        dest = dest.parent / f"year-{i}"
    os.umask(0o077)
    data, audit = build(a, zone)
    if audit:
        print("Input notes", json.dumps(audit), file=sys.stderr)
    dest.parent.mkdir(parents=True, exist_ok=True)
    partial = dest.parent / ("." + dest.name + "-render-" + str(os.getpid()))
    partial.mkdir(mode=0o700)
    try:
        (partial / ".gitignore").write_text("*\n")
        render(a, data, partial)
        if dest.exists():
            raise ValueError("Output folder was created during the render. Choose another --out.")
        partial.rename(dest)
    except BaseException:
        shutil.rmtree(partial, ignore_errors=True)
        raise
    print("Saved", dest)


if __name__ == "__main__":
    try:
        main()
    except (ValueError, ZoneInfoNotFoundError, OSError, subprocess.SubprocessError) as exc:
        raise SystemExit(str(exc)) from None
