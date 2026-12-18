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
| `--codex-archive PATH` | Additional extracted Codex home. Repeat for multiple backups. |
| `--claude-archive PATH` | Additional Claude Code home with projects/, usage-data/ or history.jsonl. Repeat for multiple backups. |
| `--claude-desktop PATH` | Opt into local Claude Desktop and Cowork metadata. Use the parent of claude-code-sessions/ and local-agent-mode-sessions/. |
| `--aliases FILE` | JSON object mapping absolute project directories or directory basenames to display names. An absolute match wins. |
| `--names` | Show sanitized folder, skill and model labels. Recognized model names appear even without this flag. |
| `--no-git` | Skip local Git history. Branches observed in session metadata can still appear. |
| `--email EMAIL` | Use this Git author address instead of each repository's configured user.email. |
| `--prs FILE` | Local JSON array of your own requests. Include createdAt, mergedAt, and optionally number and repository. |
| `--github OWNER/REPO` | Explicitly query the signed-in GitHub CLI user's requests in this repository. Repeat for more. Requires gh. |
| `--out PATH` | Choose a .mp4 file or directory. By default, each run writes a new movie under artifacts/agent-wrapped-YYYY/ in the first root. |
| `--width 1280 --fps 24` | Set movie resolution and rate. Widths are 640, 1280 or 1920. Rates are 12, 24 or 30. |
| `--demo` | Generate a fictional history independent of the user's logs and Git. |

Use the recorded working directories for relocated log archives. Moving log files alone does not change their original project associations. Use a common parent directory when repository working directories differ. For missing Git totals, check whether the selected repository has a local author identity. Git must support `--since-as-filter`.

## Recover older activity

- The reader streams `.jsonl` and `.jsonl.zst` files from sessions and archived sessions. Duplicate IDs contribute dates from both copies. The copy with more recorded turns and tool calls supplies the details.
- For Claude Code the reader also checks previous transcript versions, local usage summaries and prompt history. It requires a matching project path. Prompt-only IDs need a dated user entry. Command-only IDs such as `/resume` do not qualify.
- The optional Desktop reader accepts a Claude Code session with completed turns or a Cowork session with both user and assistant audit events. It requires a local folder in scope and a CLI session ID.
- A surviving transcript takes priority. For a recovered ID, use the earliest record from the most reliable source. Prompt-only dates indicate observed activity. Exclude them from busiest-hour counts. Only transcripts contribute to work-pattern charts.
- Missing, malformed and oversized rows can leave gaps. The script reports counts to the terminal. It never modifies retention settings or extracts a transcript to disk.

## What the numbers mean

- A session is a distinct primary ID per tool. Recorded starts or first observations must fall in the selected year. The reader excludes known child sessions. It does not query conversation databases or hosted accounts.
- Activity dates count a session once on each date with qualifying records. The monthly columns place each ID once, using its recorded start or first observation. Models use the first recorded model per session. A Skill tool call or a detected read of a SKILL.md file counts once per named skill per session.
- Subagent counts use the larger of recorded spawn calls and linked child IDs for a parent. A call can fail. A shared file is a path with recorded edit activity in both tools. Historical edit events are incomplete. Branches are distinct observed names per project. Forks are schematic.
- Git scans only repositories identified from selected sessions. It counts commits under the chosen author email across local refs, once per hash, by committer timestamp. Line counts use textual numstat additions and removals for recognized source extensions. File changes count each file in each commit. Git data does not prove agent authorship. PRs count openings in the selected year and merges of those requests in that year.
- Activity groups use a work score, delegation count, turns, tools and elapsed time. These are visual categories. Large charts sample representative marks. Headline totals retain the recorded counts. The score rules live in scripts/report.py.

## Privacy

The parser reads event envelopes locally and uses metadata, tool arguments and file references in memory. Never include an input log, transcript, aliases file, a Git repository, or local configuration in a shared result. The MP4 includes visible labels. The renderer keeps the chart data in memory. Review dates, model names, project labels and totals before release. A zero or omitted metric can reflect unavailable records.
