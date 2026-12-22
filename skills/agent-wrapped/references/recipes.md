# Reusable commands

Set `SKILL_DIR` to the installed directory that contains SKILL.md. Run the commands from the project.

## Make a small video for a single project

```sh
uv run "$SKILL_DIR/scripts/wrapped.py" --root "$PWD" --width 640 --fps 12 --out ./artifacts/first-look.mp4
```

## Combine projects and set display names

Store a local aliases file outside the published folder.

```json
{"client-repo":"Project Blue","personal-web":"Side projects"}
```

```sh
uv run "$SKILL_DIR/scripts/wrapped.py" --year 2025 --tz Europe/Paris \
  --root "$HOME/code/client-repo" --root "$HOME/code/personal-web" \
  --aliases "$HOME/wrapped-aliases.json" --out ./artifacts/recap-2025.mp4
```

## Recover history from local backups

Use the original project directory for the scope. Pass extracted home directories from your own backups. Keep the original logs in place.

```sh
uv run "$SKILL_DIR/scripts/wrapped.py" --root "$PWD" \
  --codex-archive "$HOME/backups/.codex" --claude-archive "$HOME/backups/.claude"
```

For local Claude Desktop and Cowork activity on macOS, add this option to the same command.

```sh
--claude-desktop "$HOME/Library/Application Support/Claude"
```

## Add your pull requests

For a local export pass `--prs ./my-requests.json`. Each input row looks like this.

```json
[{"repository":"sample/atlas","number":7,"createdAt":"2025-03-01T11:00:00Z","mergedAt":"2025-03-03T11:00:00Z"}]
```

For an authorized live lookup, use `--github owner/first --github owner/second` instead. This contacts GitHub with the selected repository names. The query requests dates and numbers. It does not upload logs.

## Adapt the design

Edit the source in a personal clone. Change `palette` in assets/story.js for the ink, paper and highlight colors. The page calls define the visual weight, the route of the line, the label and the duration. See [the line and motion guide](motion.md) for the rules. Keep scene IDs stable. Pages appear only when their inputs exist. The renderer computes each timestamp from the selected pages.

To include the skill in another script, pass an explicit output filename and check the process exit code.

```python
import os
import subprocess
from pathlib import Path

script = Path(os.environ["SKILL_DIR"]) / "scripts" / "wrapped.py"
video = Path("artifacts/my-year.mp4")
subprocess.run(["uv", "run", script, "--root", Path.cwd(), "--out", video], check=True)
print(video.resolve())
```

Export `SKILL_DIR` before running the Python snippet. A second run with the same explicit filename stops to protect the existing video.
