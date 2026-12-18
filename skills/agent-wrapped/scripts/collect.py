"""Read local activity metadata. Never serialize an input record, command or path."""

import io
import json
import os
import re
import subprocess
from collections import Counter, defaultdict
from contextlib import contextmanager
from dataclasses import dataclass, field
from datetime import datetime, timezone
from functools import lru_cache
from pathlib import Path


@dataclass
class Session:
    provider: int
    key: str
    cwd: Path
    start: datetime
    days: set = field(default_factory=set)
    branch: str = ""
    model: str = ""
    skills: set = field(default_factory=set)
    files: set = field(default_factory=set)
    turns: int = 0
    tools: int = 0
    birds: int = 0
    added: int = 0
    span: float = 0.02
    parent: str = ""
    child: bool = False


def instant(value, zone):
    if not isinstance(value, str):
        return None
    try:
        t = datetime.fromisoformat(value.replace("Z", "+00:00"))
        return t.replace(tzinfo=t.tzinfo or timezone.utc).astimezone(zone)
    except (ValueError, OverflowError, OSError):
        return None


def inside(path, roots):
    return any(path.is_relative_to(root) for root in roots)


@contextmanager
def open_records(path):
    """Stream concatenated Zstandard frames. Never unpack private logs to disk."""
    with path.open("rb") as raw:
        if path.suffix != ".zst":
            yield raw
            return
        import zstandard

        try:
            reader = zstandard.ZstdDecompressor(max_window_size=64 * 1024 * 1024).stream_reader(
                raw, read_across_frames=True
            )
            with io.BufferedReader(reader) as stream:
                yield stream
        except zstandard.ZstdError as exc:
            raise OSError("Cannot decode compressed transcript") from exc


def records(path, audit):
    # Bound memory even if a transcript contains a large base64 attachment.
    with open_records(path) as f:
        while line := f.readline(8_388_608):
            if not line.endswith(b"\n") and len(line) == 8_388_608:
                while line and not line.endswith(b"\n"):
                    line = f.readline(8_388_608)
                audit["oversize"] += 1
                continue
            try:
                row = json.loads(line)
                if isinstance(row, dict):
                    yield row
            except (ValueError, UnicodeError, RecursionError):
                audit["malformed"] += 1


def obj(value):
    return value if isinstance(value, dict) else {}


def label(value):
    return value.strip() if isinstance(value, str) else ""


def tool(s, name, inputs):
    s.tools += 1
    if name in ("Task", "Agent", "spawn_agent", "collaboration.spawn_agent"):
        s.birds += 1
    if isinstance(inputs, str):
        try:
            inputs = json.loads(inputs)
        except (ValueError, RecursionError):
            inputs = {}
    args = obj(inputs)
    if name == "Skill" and label(args.get("skill")):
        s.skills.add(label(args["skill"]))
    if name in ("exec_command", "shell", "shell_command", "functions.exec_command", "Read", "Bash"):
        cmd = args.get("cmd", args.get("command", args.get("file_path")))
        if isinstance(cmd, list):
            cmd = " ".join(v for v in cmd if isinstance(v, str))
        if isinstance(cmd, str):
            # A skill instruction read is evidence of use, not proof of completion.
            s.skills.update(re.findall(r"(?:^|[/\\])([A-Za-z0-9._-]+)/SKILL\.md\b", cmd))
    if name in ("Write", "Edit", "MultiEdit", "NotebookEdit"):
        name_in = label(args.get("file_path") or args.get("notebook_path"))
        if name_in:
            s.files.add(os.path.normpath(s.cwd / name_in))


def read_session(path, provider, roots, year, zone, audit):
    current = None
    seen_calls = set()
    end = None
    for row in records(path, audit):
        kind = row.get("type")
        meta = obj(row.get("payload")) if not provider else row
        when = instant(
            (meta.get("timestamp") if kind == "session_meta" else None) or row.get("timestamp"),
            zone,
        )
        if current is None:
            if (not provider and kind != "session_meta") or not when:
                continue
            key = label(meta.get("sessionId" if provider else "id"))
            cwd = label(meta.get("cwd"))
            if not key or not cwd or not os.path.isabs(cwd):
                continue
            if when.year != year:
                return None
            cwd = Path(cwd).resolve()
            if not inside(cwd, roots):
                return None
            s = current = Session(provider, key, cwd, when)
            if provider:
                s.child = bool(
                    meta.get("isSidechain")
                    or meta.get("agentId")
                    or "subagents" in path.parts
                    or path.name.startswith("agent-")
                )
            else:
                source = obj(meta.get("source"))
                sub = obj(source.get("subagent"))
                s.parent = label(
                    obj(sub.get("thread_spawn")).get("parent_thread_id")
                    or meta.get("parent_thread_id")
                )
                s.child = bool(s.parent or "subagent" in source or meta.get("agent_role"))
                s.branch = label(obj(meta.get("git")).get("branch"))
            end = when
        s = current
        if when and (when.year != year or when < s.start):
            continue
        if provider and row.get("sessionId") not in (None, s.key):
            continue
        if not provider and kind == "session_meta" and meta.get("id") != s.key:
            continue
        if when and kind in (
            "user",
            "assistant",
            "session_meta",
            "turn_context",
            "response_item",
            "event_msg",
        ):
            s.days.add(when.date().isoformat())
            end = max(end, when)
        calls = []
        if provider:
            s.branch = s.branch or label(row.get("gitBranch"))
            message = obj(row.get("message"))
            parts = message.get("content")
            parts = [v for v in parts if isinstance(v, dict)] if isinstance(parts, list) else []
            if kind == "user" and not any(v.get("type") == "tool_result" for v in parts):
                s.turns += 1
            if kind == "assistant":
                s.model = s.model or label(message.get("model"))
                calls = [v for v in parts if v.get("type") == "tool_use"]
        elif kind == "turn_context":
            s.model = s.model or label(meta.get("model"))
        elif kind == "event_msg":
            event = meta.get("type")
            if event == "user_message":
                s.turns += 1
            if event == "patch_apply_end" and meta.get("success") is not False:
                for filename, change in obj(meta.get("changes")).items():
                    s.files.add(os.path.normpath(s.cwd / filename))
                    s.added += int(obj(change).get("type") == "add")
        elif kind == "response_item" and meta.get("type") in ("function_call", "custom_tool_call"):
            calls = [meta]
        for call in calls:
            id_ = label(call.get("id") or call.get("call_id"))
            if id_ and id_ in seen_calls:
                continue
            seen_calls.add(id_)
            tool(s, label(call.get("name")), call.get("input", call.get("arguments")))
    if current:
        current.span = max(0.02, (end - current.start).total_seconds() / 3600)
        current.days.add(current.start.date().isoformat())
        if current.start.year != year:
            return None
        if current.branch.lower() in ("head", "(head detached)", "(no branch)", "unknown"):
            current.branch = ""
    return current


def scan(roots, year, zone, codex, claude):
    by_id = {}
    children = defaultdict(set)
    audit = Counter()
    for provider, folder in (
        (0, codex / "sessions"),
        (0, codex / "archived_sessions"),
        (1, claude / "projects"),
    ):
        if not folder.is_dir():
            continue
        for f in sorted(folder.rglob("*.jsonl*")):
            if not (
                f.name.endswith((".jsonl", ".jsonl.zst"))
                or (provider and ".jsonl.superseded-" in f.name)
            ):
                continue
            if (
                f.is_symlink()
                or not f.is_file()
                or not f.resolve().is_relative_to(folder.resolve())
            ):
                continue
            try:
                s = read_session(f, provider, roots, year, zone, audit)
            except (OSError, ValueError, RuntimeError):
                audit["unreadable"] += 1
                continue
            if not s:
                continue
            if s.child:
                if s.parent:
                    children[(provider, s.parent)].add(s.key)
                continue
            key = (provider, s.key)
            if key in by_id:
                audit["duplicates"] += 1
                prior = by_id[key]
                # Prefer the richer copy, retaining dates from both versions.
                if s.turns + s.tools <= prior.turns + prior.tools:
                    s, prior = prior, s
                s.days.update(prior.days)
                s.start = min(s.start, prior.start)
            by_id[key] = s
    for key, s in by_id.items():
        s.birds = max(s.birds, len(children[key]))
    return sorted(by_id.values(), key=lambda s: s.start), dict(audit)


@lru_cache(maxsize=8192)
def project(cwd, roots):
    for folder in (cwd, *cwd.parents):
        if not inside(folder, roots):
            break
        if (folder / ".git").exists():
            return folder
    return cwd


def git(root, *args):
    # Ignore inherited repository overrides. No external diff, textconv, network or writes.
    env = {k: v for k, v in os.environ.items() if not k.startswith("GIT_")}
    env.update(GIT_TERMINAL_PROMPT="0", GIT_OPTIONAL_LOCKS="0", GIT_NO_LAZY_FETCH="1")
    return subprocess.run(
        [
            "git",
            "--no-pager",
            "-C",
            str(root),
            "-c",
            "core.fsmonitor=false",
            "-c",
            "log.showSignature=false",
            *args,
        ],
        capture_output=True,
        env=env,
        timeout=90,
        check=True,
    ).stdout


LANG = {
    k: v
    for v, keys in {
        "Python": "py pyw",
        "TypeScript": "ts tsx mts",
        "JavaScript": "js jsx mjs cjs",
        "Web": "html css scss vue svelte",
        "Rust": "rs",
        "Go": "go",
        "Kotlin": "kt kts",
        "Swift": "swift",
        "Java": "java",
        "C#": "cs",
        "C/C++": "c cpp cc h hpp",
        "Ruby": "rb",
        "SQL": "sql",
        "Shell": "sh zsh bash",
        "PHP": "php",
        "Dart": "dart",
        "R": "r",
        "Scala": "scala",
        "Lua": "lua",
    }.items()
    for k in keys.split()
}


def git_facts(projects, year, zone, override=None):
    # NUL-delimited numstat keeps untrusted file names out of the header parser.
    days, langs, files, seen = defaultdict(Counter), defaultdict(Counter), Counter(), set()
    skipped = 0
    start = datetime(year, 1, 1, tzinfo=zone)
    stop = datetime(year + 1, 1, 1, tzinfo=zone)
    for root in sorted(projects):
        if not (root / ".git").exists():
            continue
        try:
            email = override or git(root, "config", "--get", "user.email").decode().strip()
            if not email:
                skipped += 1
                continue
            raw = git(
                root,
                "log",
                "--all",
                "--no-notes",
                "--no-ext-diff",
                "--no-textconv",
                "--no-renames",
                "--numstat",
                "-z",
                "--format=RECORD%H%x09%ct%x09%ae",
                "--since-as-filter=" + start.isoformat(),
                "--before=" + stop.isoformat(),
            )
        except (OSError, subprocess.SubprocessError, UnicodeError):
            skipped += 1
            continue
        owned = False
        for chunk in raw.split(b"\0"):
            row = chunk.lstrip(b"\n")
            if not row:
                continue
            fields = row.split(b"\t", 2)
            if len(fields) != 3:
                continue
            left, right, value = fields
            if re.fullmatch(b"RECORD[0-9a-f]{40,64}", left):
                date = datetime.fromtimestamp(int(right), zone)
                owned = (
                    value.decode(errors="replace").casefold() == email.casefold()
                    and start <= date < stop
                    and left not in seen
                )
                if owned:
                    days[root][date.date().isoformat()] += 1
                    seen.add(left)
            elif owned and left.isdigit() and right.isdigit():
                suffix = value.rsplit(b".", 1)[-1].decode(errors="ignore").lower()
                if suffix in LANG:
                    lang = LANG[suffix]
                    langs[lang]["added"] += int(left)
                    langs[lang]["removed"] += int(right)
                    files[root] += 1
    return days, langs, files, skipped
