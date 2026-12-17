# Agent Wrapped

Turn your local Codex and Claude Code history into a short film and a slide deck. Follow the year from the first session to a garden of projects. Lines grow into Git branches. Commits fill a Voronoi landscape.

[![Six frames showing sessions, active days, branches, commits, pull requests and the final island](https://github.com/ashkanrdn/agent-wrapped/releases/download/v1.0.0/sample.jpg)](https://github.com/ashkanrdn/agent-wrapped/releases/download/v1.0.0/sample.mp4)

[Download the sample film](https://github.com/ashkanrdn/agent-wrapped/releases/download/v1.0.0/sample.mp4) · [View the 21 slides](https://github.com/ashkanrdn/agent-wrapped/releases/download/v1.0.0/sample.pptx) · [Get the skill ZIP](https://github.com/ashkanrdn/agent-wrapped/releases/download/v1.0.0/agent-wrapped.zip)

The 78-second sample uses eight fictional projects. Your film adapts to your data. It skips scenes without supporting records.

## Install the skill

Run this command in the project or parent folder you want to recap. Choose your agent when prompted.

```sh
npx skills add https://github.com/ashkanrdn/agent-wrapped --skill agent-wrapped
```

Open a new agent session in that folder and ask it to make your recap.

> Use Agent Wrapped for this folder and its subfolders this year. Keep project names private. Make the MP4 and slides.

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
uv run "$WRAPPED" --demo --year 2025 --out ./artifacts/fictional-year
```

Use `--preview` to skip video encoding. You can combine directories and choose a timezone.

```sh
uv run "$WRAPPED" --root "$HOME/code" --root "$HOME/design" --year 2025 --tz Europe/Paris --preview
```

## What you get

Open `review.html` in the output folder. Select any slide to jump to that moment in the interactive film. Each run gets a fresh directory under `artifacts/agent-wrapped-YYYY/` in the first selected folder.

| File | Contents |
| --- | --- |
| `agent-wrapped.mp4` | Silent H.264 film, 1920 × 1080 at 30 fps by default |
| `slides.pptx` and `slides/` | Full-frame picture slides with speaker notes and individual PNG files |
| `index.html` | Offline player with chapter controls, scrubbing and frame stepping |
| `review.html` and `preview.jpg` | Slide guide, monthly counts and a contact sheet |
| `SCRIPT.md`, `summary.json` and `timeline.json` | Narration cues, aggregate data, timings and a description of each visualization |

## What stays local

The collector reads local JSONL files under `~/.codex/sessions`, `~/.codex/archived_sessions` and `~/.claude/projects`. Either provider works alone. Only sessions that started in the selected year and directory tree count. The default year uses UTC. Empty selections stop with an explanation.

The story can include activity days, models, skills, subagents, project rankings, branches, commits and code changes. Git counts use the configured author email. A commit can include work you did without an agent. The branch diagrams illustrate observed branch counts. They do not reconstruct Git ancestry.

Project and skill labels use aliases by default. Add `--aliases` for custom labels or `--names` to reveal local names. Exports omit prompts, raw paths, branch names and Git identities. Review dates, labels, model names and totals before sharing. The renderer does not publish your output.

Pull requests are optional. Supply a local `--prs` JSON file or explicitly select a repository with `--github OWNER/REPO`. Only the second option queries GitHub through your signed-in `gh` account.

## Customize and test

- [Inputs, counting rules and troubleshooting](skills/agent-wrapped/references/inputs.md)
- [Commands, alias examples, pull requests and drawing snippets](skills/agent-wrapped/references/recipes.md)
- [Scene order, palette, camera and timing](skills/agent-wrapped/assets/story.js)
- [Example agent requests and expected results](evals/evals.json)

Run `python3 -m unittest discover -s tests -v` with Python 3.11+ from this checkout. Tests generate their own fixtures. Run the demo above to check the rendering pipeline.

The bundled DM Sans font includes its [SIL Open Font License](skills/agent-wrapped/assets/DM-Sans-LICENSE.txt).
