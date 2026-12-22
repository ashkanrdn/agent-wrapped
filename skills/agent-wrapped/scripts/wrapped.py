# /// script
# requires-python = ">=3.11"
# dependencies = ["playwright==1.58.0", "imageio-ffmpeg==0.6.0", "tzdata>=2024.1", "zstandard==0.25.0"]
# ///
"""Render one local Agent Wrapped MP4. Run with uv run wrapped.py --help."""

import argparse
import base64
import json
import os
import shutil
import subprocess
import sys
from datetime import datetime
from pathlib import Path
from tempfile import TemporaryDirectory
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
        "--codex-archive",
        type=Path,
        action="append",
        default=[],
        help="Extra Codex home from a backup. Repeatable.",
    )
    ap.add_argument(
        "--claude-archive",
        type=Path,
        action="append",
        default=[],
        help="Extra Claude Code home from a backup. Repeatable.",
    )
    ap.add_argument(
        "--claude-desktop",
        type=Path,
        help="Explicit Claude Desktop data directory with session metadata and Cowork audits.",
    )
    ap.add_argument(
        "--out",
        type=Path,
        help="New .mp4 file or a directory for agent-wrapped.mp4.",
    )
    ap.add_argument(
        "--names",
        action="store_true",
        help="Reveal folder names and skill/model labels in the video",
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
        "--install-browser",
        action="store_true",
        help="Download Playwright Chromium when no browser is installed",
    )
    ap.add_argument(
        "--width",
        type=int,
        choices=[640, 1280, 1920],
        default=1920,
        help="Video width in pixels.",
    )
    ap.add_argument("--fps", type=int, choices=[12, 24, 30], default=30)
    a = ap.parse_args()
    if a.demo and (
        a.root
        or a.github
        or a.prs
        or a.aliases
        or a.email
        or a.codex_archive
        or a.claude_archive
        or a.claude_desktop
    ):
        ap.error("Use --demo by itself, without any private sources.")
    return a


def player(data):
    encoded = json.dumps(data, separators=(",", ":"), allow_nan=False).replace("<", r"\u003c")
    font = base64.b64encode((ASSETS / "dm-sans.woff2").read_bytes()).decode()
    src = "\n".join(
        (ASSETS / f).read_text(encoding="utf8") for f in ["garden.js", "landscape.js", "thread.js", "story.js"]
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
                batch = page.evaluate("([ts,w,fps])=>ts.map(t=>frame(t,w,fps))", [times, width, fps])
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
    from playwright.sync_api import sync_playwright

    with sync_playwright() as pw:
        browser = browser_for(pw, a.install_browser)
        try:
            page = browser.new_page(offline=True, viewport={"width": 1920, "height": 1080})
            # Keep the scene data and the canvas entirely in memory.
            page.set_content(player(data))
            duration = page.evaluate("window.ready")
            if not duration:
                raise ValueError("The film failed to load.")
            print(f"Rendering {duration:g} seconds.", flush=True)
            encode(page, out, duration, a.width, a.fps)
        finally:
            browser.close()


def destination(a):
    root = (a.root[0] if a.root else Path.cwd()).expanduser().resolve()
    out = (a.out or root / "artifacts" / f"agent-wrapped-{a.year}").expanduser().absolute()
    if out.suffix.lower() == ".mp4" and not out.is_dir():
        if out.exists() or out.is_symlink():
            raise ValueError("Choose a new .mp4 file to keep the previous video.")
        return out
    dest = out / "agent-wrapped.mp4"
    i = 1
    while dest.exists() or dest.is_symlink():
        i += 1
        dest = out / f"agent-wrapped-{i}.mp4"
    return dest


def main():
    a = args()
    zone = ZoneInfo(a.tz)
    a.year = a.year or datetime.now(zone).year
    if not 1970 <= a.year <= 9998:
        raise ValueError("Expected a four-digit calendar year after 1969")
    dest = destination(a)
    os.umask(0o077)
    data, audit = build(a, zone)
    if audit:
        print("Input notes", json.dumps(audit), file=sys.stderr)
    dest.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(prefix=".wrapped-", dir=dest.parent) as tmp:
        render(a, data, Path(tmp))
        # Publish only the verified movie. Never overwrite another run.
        movie = Path(tmp) / "agent-wrapped.mp4"
        try:
            os.link(movie, dest)
        except FileExistsError:
            raise ValueError("That video already exists. Choose another --out.") from None
        except OSError:
            # Some external drives do not support hard links.
            with movie.open("rb") as source, dest.open("xb") as target:
                try:
                    shutil.copyfileobj(source, target)
                except BaseException:
                    dest.unlink(missing_ok=True)
                    raise
    print("Saved", dest)


if __name__ == "__main__":
    try:
        main()
    except (ValueError, ZoneInfoNotFoundError, OSError, subprocess.SubprocessError) as exc:
        raise SystemExit(str(exc)) from None
