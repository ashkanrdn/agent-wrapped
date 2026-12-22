"""Fixtures are generated in the project. Never use the test runner's own transcripts."""

import json
import os
import shutil
import subprocess
import sys
import unittest
from datetime import timezone
from pathlib import Path
from tempfile import TemporaryDirectory
from zoneinfo import ZoneInfo

PROJECT = Path(__file__).resolve().parents[1]
SCRIPTS = PROJECT / "skills/agent-wrapped/scripts"
sys.path.insert(0, str(SCRIPTS))
from unittest.mock import patch

from collect import git_facts, scan
from packing import landscape
from report import aggregate, demo, pulls
from wrapped import main, player


class Fixture(unittest.TestCase):
    def setUp(self):
        dest = PROJECT / "artifacts" / "skill-release" / ".checks"
        dest.mkdir(parents=True, exist_ok=True)
        tmp = TemporaryDirectory(dir=dest)
        self.addCleanup(tmp.cleanup)
        self.home = Path(tmp.name).resolve()
        self.root = self.home / "not-for-output"
        self.root.mkdir()
        self.codex = self.home / "codex"
        self.claude = self.home / "claude"
        for d in (
            self.codex / "sessions",
            self.codex / "archived_sessions",
            self.claude / "projects",
        ):
            d.mkdir(parents=True)
        self.date = "2025-05-11T21:05:43Z"

    def logs(self):
        return scan((self.root,), 2025, timezone.utc, self.codex, self.claude)

    def write(self, f, *rows):
        f.write_text("".join(json.dumps({"timestamp": self.date, **r}) + "\n" for r in rows))

    def header(self, key, **kw):
        return dict(type="session_meta", payload=dict(id=key, cwd=str(self.root), **kw))

    def test_provider_isolation_children_and_redaction(self):
        header = self.header("private-key", git={"branch": "private-fork"})
        self.write(
            self.codex / "sessions/a.jsonl",
            header,
            dict(type="event_msg", payload=dict(type="user_message", message="private-prompt")),
            dict(type="turn_context", payload=dict(model="gpt-5-private-model")),
            dict(
                type="event_msg",
                payload=dict(type="patch_apply_end", changes={"private-file": {"type": "add"}}),
            ),
            dict(
                type="response_item",
                payload=dict(type="function_call", name="spawn_agent", call_id="id"),
            ),
            dict(
                type="response_item",
                payload=dict(type="function_call", name="spawn_agent", call_id="id"),
            ),
        )
        self.write(self.codex / "archived_sessions/a.jsonl", header)
        self.write(
            self.codex / "sessions/kid.jsonl",
            self.header(
                "kid", source={"subagent": {"thread_spawn": {"parent_thread_id": "private-key"}}}
            ),
        )
        self.write(
            self.claude / "projects/chat.jsonl",
            dict(
                type="assistant",
                sessionId="private-key",
                cwd=str(self.root),
                gitBranch="private-fork",
                message=dict(
                    model="claude-sonnet-4",
                    content=[
                        dict(type="tool_use", name="Edit", input={"file_path": "private-file"}),
                        dict(type="tool_use", name="Skill", input={"skill": "private-skill"}),
                        dict(type="tool_use", name="Agent", input={"prompt": "private-prompt"}),
                    ],
                ),
            ),
        )
        self.write(
            self.claude / "projects/agent-2.jsonl",
            dict(type="assistant", sessionId="side", isSidechain=True, cwd=str(self.root)),
        )
        sessions, notes = self.logs()
        self.assertEqual(notes["duplicates"], 1)
        self.assertEqual([s.birds for s in sessions], [1, 1])
        r = aggregate(
            sessions, (self.root,), 2025, timezone.utc, False, {}, {}, {}, {self.root: 0}, None
        )
        self.assertEqual(r["sessions"], 2)
        self.assertEqual(r["projects"][0]["branches"], [0, 0, 1])
        self.assertEqual(r["pairs"], [[1, 1]])
        self.assertEqual(r["skills"], [["Skill 1", 1]])
        self.assertEqual(r["daily"], {"2025-05-11": [1, 1]})
        self.assertEqual(r["monthly"][4], [1, 1])
        html = player(r)
        for forbidden in ["private-", "not-for-output", str(self.home)]:
            self.assertNotIn(forbidden, html)
        self.assertIn("claude-sonnet-4", html)

    def test_compressed_copies_and_children(self):
        import zstandard

        def frame(*rows):
            return zstandard.ZstdCompressor(write_content_size=False).compress(
                b"".join((json.dumps({"timestamp": self.date, **r}) + "\n").encode() for r in rows)
            )

        folder = self.codex / "sessions"
        header = self.header("primary")
        self.write(folder / "live.jsonl", header)
        (folder / "old.jsonl.zst").write_bytes(
            frame(header)
            + frame(
                dict(type="turn_context", payload={"model": "gpt-5"}),
                dict(type="event_msg", payload={"type": "user_message"}),
            )
        )
        (self.codex / "archived_sessions/child.jsonl.zst").write_bytes(
            frame(
                self.header(
                    "child", source={"subagent": {"thread_spawn": {"parent_thread_id": "primary"}}}
                )
            )
        )
        (folder / "invalid.jsonl.zst").write_bytes(b"unreadable")
        sessions, notes = self.logs()
        self.assertEqual(notes, {"duplicates": 1, "unreadable": 1})
        self.assertEqual([(s.model, s.turns, s.birds) for s in sessions], [("gpt-5", 1, 1)])

    def test_claude_recovery_scope_dates_and_evidence(self):
        ids = [f"0aab3322-e7aa-45b9-8e60-{i:012d}" for i in range(7)]
        backup = self.home / "archive"
        (backup / "projects").mkdir(parents=True)
        folder = backup / "usage-data" / "session-meta"
        folder.mkdir(parents=True)
        for key in ids[:2]:
            meta = dict(
                session_id=key,
                project_path=str(self.root),
                start_time=self.date,
                user_message_count=2,
                user_message_timestamps=["2025-05-13T18:15:00Z"],
            )
            (folder / f"{key}.json").write_text(json.dumps(meta))
        self.write(
            backup / "projects/copied.jsonl.superseded-123",
            dict(type="user", sessionId=ids[0], cwd=str(self.root)),
        )
        self.write(
            backup / "projects/prior.jsonl",
            dict(
                type="user", sessionId=ids[6], timestamp="2024-12-10T10:30:00Z", cwd=str(self.root)
            ),
        )
        rows = [
            dict(
                display="private-prompt",
                project=str(self.root),
                sessionId=x,
                timestamp="2025-05-12T21:00:00Z",
            )
            for x in ids
        ]
        rows[3]["display"] = "/resume"
        rows[4]["project"] = str(self.root) + "-other"
        rows[5]["sessionId"] = ""
        path = self.claude / "history.jsonl"
        path.write_text("".join(json.dumps(r) + "\n" for r in rows + [rows[2]]))
        sessions, audit = scan(
            (self.root,),
            2025,
            timezone.utc,
            self.codex,
            self.claude,
            claude_archives=[backup, backup],
        )
        self.assertEqual(audit, {"recovered_summary": 1, "recovered_prompt": 1})
        self.assertEqual(
            {x.key: x.evidence for x in sessions},
            {ids[0]: "transcript", ids[1]: "summary", ids[2]: "prompt"},
        )
        result = aggregate(
            sessions, (self.root,), 2025, timezone.utc, False, {}, {}, {}, {self.root: 0}, None
        )
        self.assertEqual(result["sessions"], 3)
        self.assertEqual(result["daily"]["2025-05-13"], [0, 2])
        self.assertEqual(sum(map(sum, result["hourly"])), 2)
        self.assertEqual(sum(result["species"].values()), 1)
        for secret in ("private-prompt", str(self.root), *ids):
            self.assertNotIn(secret, player(result))

    def test_desktop_requires_evidence_and_opt_in(self):
        desk = self.home / "desktop"
        for i in range(4):
            group = "claude-code-sessions" if i < 2 else "local-agent-mode-sessions"
            folder = desk / group / "sample" / "account"
            folder.mkdir(parents=True, exist_ok=True)
            record = {
                "cliSessionId": f"0aab3322-e7aa-45b9-8e60-{i:012d}",
                "cwd": str(self.root),
                "createdAt": 1742345678000,
                "completedTurns": int(i == 1),
            }
            (folder / f"{i}.json").write_text(json.dumps(record))
            if i >= 2:
                (folder / str(i)).mkdir()
                rows = [
                    dict(type=role, _audit_timestamp=self.date)
                    for role in ["user", "assistant"][: i - 1]
                ]
                self.write(folder / str(i) / "audit.jsonl", *rows)
        self.assertEqual(self.logs(), ([], {}))
        sessions, audit = scan(
            (self.root,), 2025, timezone.utc, self.codex, self.claude, desktop=desk
        )
        self.assertEqual(len(sessions), 2)
        self.assertEqual(audit, {"recovered_cowork": 1, "recovered_desktop": 1})

    def test_year_scope_and_partial_log(self):
        self.write(
            self.codex / "sessions/y.jsonl",
            self.header("outside", timestamp="2026-01-01T00:10:00Z"),
        )
        self.write(
            self.codex / "sessions/o.jsonl",
            dict(type="session_meta", payload=dict(id="xx", cwd=str(self.root) + "2")),
        )
        (self.claude / "projects/bad.jsonl").write_text("{")
        self.assertEqual(self.logs(), ([], {"malformed": 1}))
        sessions, _ = scan(
            (self.root,), 2025, ZoneInfo("America/New_York"), self.codex, self.claude
        )
        self.assertEqual(len(sessions), 1)
        self.assertEqual(sessions[0].start.day, 31)

    def test_git_counts_match_author_and_changes(self):
        def g(*args, email="me@example.invalid", date="2025-02-02T13:20:01Z"):
            env = dict(
                os.environ,
                GIT_AUTHOR_NAME="Fixture",
                GIT_COMMITTER_NAME="Fixture",
                GIT_AUTHOR_EMAIL=email,
                GIT_COMMITTER_EMAIL=email,
                GIT_AUTHOR_DATE=date,
                GIT_COMMITTER_DATE=date,
            )
            subprocess.run(
                ["git", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null", *args],
                env=env,
                cwd=self.root,
                capture_output=True,
                check=True,
            )

        g("init", "-q")
        g("config", "user.email", "me@example.invalid")
        file = self.root / "never-emit.py"
        file.write_text("one\ntwo\n")
        g("add", ".")
        g("commit", "-qm", "hidden")
        file.write_text("changed by a peer\n")
        g("commit", "-qam", "hidden peer", email="other@example.invalid")
        g("commit", "--allow-empty", "-m", "older", date="2024-07-07T13:00:00Z")
        commits, langs, files, skips = git_facts({self.root}, 2025, timezone.utc)
        self.assertEqual(skips, 0)
        self.assertEqual(dict(commits[self.root]), {"2025-02-02": 1})
        self.assertEqual(langs["Python"]["added"], 2)
        self.assertEqual(files[self.root], 1)

    def test_only_movie_saved_and_earlier_movie_preserved(self):
        self.write(self.codex / "sessions/video.jsonl", self.header("private-key"))
        cmd = [
            "wrapped.py",
            "--root",
            str(self.root),
            "--year",
            "2025",
            "--codex-home",
            str(self.codex),
            "--claude-home",
            str(self.claude),
            "--no-git",
        ]

        def movie(args, data, folder):
            (folder / "agent-wrapped.mp4").write_bytes(b"encoded")

        out = self.root / "artifacts" / "agent-wrapped-2025"
        mask = os.umask(0o077)
        self.addCleanup(os.umask, mask)
        with (
            patch("wrapped.render", side_effect=movie),
            patch("builtins.print"),
            patch.object(sys, "argv", cmd),
        ):
            main()
            first = out / "agent-wrapped.mp4"
            self.assertEqual(list(out.iterdir()), [first])
            first.write_bytes(b"first")
            main()
            self.assertEqual(
                sorted(p.name for p in out.iterdir()), ["agent-wrapped-2.mp4", "agent-wrapped.mp4"]
            )
            self.assertEqual(first.read_bytes(), b"first")
            with (
                patch.object(sys, "argv", cmd + ["--out", str(first)]),
                self.assertRaises(ValueError),
            ):
                main()
            with (
                patch("wrapped.render", side_effect=ValueError("encoding stopped")),
                self.assertRaises(ValueError),
            ):
                main()
            self.assertEqual(len(list(out.iterdir())), 2)

    def test_pull_cohort(self):
        row = dict(number=2, createdAt=self.date, mergedAt="2026-01-01T21:00:00Z")
        r = pulls([row, row, dict(row, number=3, mergedAt=self.date)], 2025, timezone.utc)
        self.assertEqual((r["opened"], r["merged"], r["months"][4]), (2, 1, 2))

    def test_layout_extremes(self):
        for counts in ([1], [2000, 1, 1, 1, 1, 1, 1, 1], [66] * 8):
            cells = landscape(counts)["cells"]
            self.assertEqual([len(c["points"]) for c in cells], list(counts))
            self.assertEqual(len({tuple(q) for c in cells for q in c["points"]}), sum(counts))

    @unittest.skipUnless(shutil.which("node"), "Node is needed for the line test")
    def test_line_is_continuous(self):
        """The head never leaves the line, and marks land before the next scene starts."""
        source = (PROJECT / "skills/agent-wrapped/assets/thread.js").read_text()
        check = """
        const E = (a, b, t) => { const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
          return u * u * u * (10 + u * (6 * u - 15)); };
        const sample = (f) => Array.from({ length: 241 }, (_, i) => f(i / 240));
        const pages = [
          { line: sample(profile([[100, 600], [700, 100], [1500, 600]])) },
          { line: sample(threadPath([[300, 100], [300, 700], [900, 700]])) },
          { line: sample(threadPath([[800, 400]])) },
        ];
        const legs = [0, 1, 2].map((i) => ({ start: i * 3.5, end: i * 3.5 + 2 }));
        const thread = createThread(pages, legs, E);
        let step = 0, last = thread.at(0).head;
        for (let f = 1; f < 3000; f++) {
          const { points, head } = thread.at(f / 300);
          if (![...points.flat(), ...head].every(Number.isFinite)) throw Error('not finite at ' + f);
          step = Math.max(step, Math.hypot(head[0] - last[0], head[1] - last[1]));
          last = head;
        }
        const mark = { x: 300, y: 650, w: 9, dx: 0, dy: 0 };
        const trip = thread.plan(1, [[mark, { ...mark, x: 500 }]])[0];
        const end = thread.place(trip, trip.land);
        console.log(JSON.stringify({ step, land: trip.land, x: end.x, w: end.w }));
        """
        done = subprocess.run(
            ["node", "-e", source + check], capture_output=True, text=True, check=True
        )
        r = json.loads(done.stdout)
        self.assertLess(r["step"], 12)
        self.assertLess(r["land"], 7)
        self.assertEqual((r["x"], r["w"]), (500, 9))

    def test_synthetic_reconciles(self):
        r = demo(2025, timezone.utc)
        self.assertEqual(sum(map(sum, r["monthly"])), sum(r["species"].values()))
        self.assertEqual(sum(r["commits"].values()), sum(p["commits"] for p in r["projects"]))
        self.assertTrue(r["demo"])
        self.assertNotIn(str(self.home), player(r))


if __name__ == "__main__":
    unittest.main()
