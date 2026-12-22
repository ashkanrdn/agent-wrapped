# Agent Wrapped

Turn your local Codex and Claude Code history into one short film. Follow the year from the first session to a garden of projects. One gold line runs through the whole film. It draws the skyline of your months, carries the Git branches and becomes the shoreline of the final garden. Commits fill a Voronoi landscape.

[![Six frames showing sessions, active days, branches, commits, pull requests and the final island](https://github.com/ashkanrdn/agent-wrapped/releases/download/v1.2.0/sample.jpg)](https://github.com/ashkanrdn/agent-wrapped/releases/download/v1.2.0/sample.mp4)

[Download the sample film](https://github.com/ashkanrdn/agent-wrapped/releases/download/v1.2.0/sample.mp4) · [Get the skill ZIP](https://github.com/ashkanrdn/agent-wrapped/releases/latest/download/agent-wrapped.zip)

The 78-second sample uses eight fictional projects. Your film adapts to your data. It skips scenes without supporting records.

## Install the skill

Run this command in the project or parent folder you want to recap. Choose your agent when prompted.

```sh
npx skills add https://github.com/ashkanrdn/agent-wrapped --skill agent-wrapped
```

Open a new agent session in that folder and ask it to make your recap.

> Use Agent Wrapped for this folder and its subfolders this year. Keep project names private. Make one MP4.

In Codex you can name `$agent-wrapped` directly. In Claude Code use `/agent-wrapped`. You can also unzip the skill and point your agent at its [SKILL.md](skills/agent-wrapped/SKILL.md).

Rendering needs [uv](https://docs.astral.sh/uv/getting-started/installation/) and Chrome, Edge or Playwright Chromium. Add `--install-browser` to download Chromium if needed. The first run downloads Python packages. No API key or separate graphics project is required.

## Run without an agent

Run these commands from the directory containing your work. The clone and the data directory can be anywhere.

```sh
git clone https://github.com/ashkanrdn/agent-wrapped.git "$HOME/agent-wrapped"
WRAPPED="$HOME/agent-wrapped/skills/agent-wrapped/scripts/wrapped.py"
uv run "$WRAPPED" --root "$PWD"
```

To see the style without reading any history, run the following command after setting `WRAPPED`.

```sh
uv run "$WRAPPED" --demo --year 2025 --out ./artifacts/fictional-year.mp4
```

You can combine directories, choose a timezone and set the filename.

```sh
uv run "$WRAPPED" --root "$HOME/code" --root "$HOME/design" --year 2025 --tz Europe/Paris --out ./artifacts/my-year.mp4
```

## One movie

The only output is a silent H.264 MP4. The film defaults to 1920 × 1080 at 30 fps. For a smaller movie add `--width 1280 --fps 24`.

Look for `artifacts/agent-wrapped-YYYY/agent-wrapped.mp4` under the first selected folder. Repeat runs add a number to the filename. An explicit `--out` filename must be available.

## What stays local

The collector reads plain and compressed transcripts under `~/.codex/sessions`, `~/.codex/archived_sessions` and `~/.claude/projects`. It also checks Claude Code’s local usage summaries and prompt history for activity dates. Either provider works alone. The default year uses UTC. Empty selections stop with an explanation.

You can include older local backups with `--codex-archive` and `--claude-archive`. Add `--claude-desktop` to include dated Desktop and Cowork activity. See [recovery examples](skills/agent-wrapped/references/recipes.md#recover-history-from-local-backups).

The collector matches the recorded project folder, then counts each primary ID once per provider. A prompt-only record contributes the date you used the session. It supplies no start hour, model or tool count.

The story can include activity days, models, skills, subagents, project rankings, branches, commits and code changes. Git counts use the configured author email. A commit can include work you did without an agent. The branch diagrams illustrate observed branch counts. They do not reconstruct Git ancestry.

Project and skill labels use aliases by default. Add `--aliases` for custom labels or `--names` to reveal local names. The movie omits prompts, raw paths, branch names and Git identities. Review dates, labels, model names and totals before sharing. The renderer does not publish your output.

Pull requests are optional. Supply a local `--prs` JSON file or explicitly select a repository with `--github OWNER/REPO`. Only the second option queries GitHub through your signed-in `gh` account.

## Customize and test

- [Inputs, counting rules and troubleshooting](skills/agent-wrapped/references/inputs.md)
- [Commands, alias examples, pull requests and Python snippets](skills/agent-wrapped/references/recipes.md)
- [The job of the line in each scene, and the motion rules](skills/agent-wrapped/references/motion.md)
- [Scene order, palette, camera and timing](skills/agent-wrapped/assets/story.js)
- [Example agent requests and expected results](evals/evals.json)

Run `uv run --no-project --with zstandard python -m unittest discover -s tests -v` with Python 3.11+ from this checkout. Tests generate their own fixtures. Run the demo above to check the rendering pipeline.

The bundled DM Sans font includes its [SIL Open Font License](skills/agent-wrapped/assets/DM-Sans-LICENSE.txt).
