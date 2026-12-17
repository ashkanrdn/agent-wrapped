# Inputs and recovery

## Runtime

Run `uv run /absolute/path/to/scripts/wrapped.py --help`. Install [uv](https://docs.astral.sh/uv/getting-started/installation/) if needed. The first run resolves Python packages. Rendering uses local Chrome, Playwright Chromium or Edge. If none is present, append `--install-browser` to download Chromium. FFmpeg comes from PATH or imageio-ffmpeg. On Linux, Chromium may also need system libraries.

For a system Python 3.11+ environment, install the four dependencies listed at the top of the script in a virtual environment. Run `python wrapped.py` there. Playwright and the Python libraries stay outside the skill. The browser page renders offline. No API key is required.

## Select data

| Option | Effect |
| --- | --- |
| `--root PATH` | Include a folder and its descendants. Repeat for distinct project roots. The current directory is the default. |
| `--year 2025 --tz Europe/Paris` | Calendar year by start time, in the selected IANA timezone. Defaults to this year in UTC. |
| `--codex-home PATH` | Folder containing sessions/ and archived_sessions/. Defaults to CODEX_HOME or ~/.codex. |
| `--claude-home PATH` | Folder containing projects/. Defaults to CLAUDE_CONFIG_DIR or ~/.claude. |
| `--aliases FILE` | JSON object mapping absolute project directories or directory basenames to display names. An absolute match wins. |
| `--names` | Show sanitized folder, skill and model labels. Recognized model names appear even without this flag. |
| `--no-git` | Skip local Git history. Branches observed in session metadata can still appear. |
| `--email EMAIL` | Use this Git author address instead of each repository's configured user.email. |
| `--prs FILE` | Local JSON array of your own requests. Include createdAt, mergedAt, and optionally number and repository. |
| `--github OWNER/REPO` | Explicitly query the signed-in GitHub CLI user's requests in this repository. Repeat for more. Requires gh. |
| `--out PATH` | Write to a new location. Default runs create year, year-2 and so on under the first root's artifacts/agent-wrapped-YYYY/. |
| `--preview` | Generate everything except MP4. |
| `--width 1280 --fps 24` | Set movie resolution and rate. Widths are 640, 1280 or 1920. Rates are 12, 24 or 30. |
| `--demo` | Generate a labeled fictional history independent of the user's logs and Git. |

Use the recorded working directories for relocated log archives. Moving log files alone does not change their original project associations. Use a common parent directory when repository working directories differ. For missing Git totals, check whether the selected repository has a local author identity. Git must support `--since-as-filter`.

## What the numbers mean

- A session is a distinct primary ID with a recorded working directory and a start in the selected year. The collector inspects local JSONL metadata. It excludes known child sessions and counts the more complete copy of a repeated ID. It does not read conversation databases, cloud archives or deleted history.
- Activity dates count a session once on each date with qualifying records. The monthly columns count starts. Models use the first recorded model per session. A Skill tool call or a detected read of a SKILL.md file counts once per named skill per session.
- Subagent counts use the larger of recorded spawn calls and linked child IDs for a parent. A call can fail. A shared file is a path with recorded edit activity in both tools. Historical edit events are incomplete. Branches are distinct observed names per project. Forks are schematic.
- Git scans only repositories identified from selected sessions. It counts commits under the chosen author email across local refs, once per hash, by committer timestamp. Line counts use textual numstat additions and removals for recognized source extensions. File changes count each file in each commit. Git data does not prove agent authorship. PRs count openings in the selected year and merges of those requests in that year.
- Activity groups use a work score, delegation count, turns, tools and elapsed time. These are visual categories. Large charts sample representative marks. Headline totals retain the recorded counts. The score rules live in scripts/report.py.

## Privacy

The parser reads event envelopes locally and uses metadata, tool arguments and file references in memory. Never include an input log, transcript, aliases file, a Git repository, or local configuration in a shared result. Generated HTML embeds the chart aggregates. PNG and MP4 include visible labels. Review dates, model names, project labels and totals before release. A zero or omitted metric can reflect unavailable records.
