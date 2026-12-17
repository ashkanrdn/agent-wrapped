---
name: agent-wrapped
description: Create a personal Agent Wrapped recap from local Codex and Claude Code sessions and Git history. Use for an animated coding year in review, a shareable MP4, an offline story or a slide deck of agent activity.
---

# Agent Wrapped

Use the bundled renderer to make a recap in the textured Garden style. It includes the typography, moving landscape, branch diagrams and slide layouts. No existing project checkout or design skill is required.

## Run

1. Resolve `scripts/wrapped.py` relative to this SKILL.md. Keep the user's working directory as the data scope. Use the folder they specify, or the current project. A parent folder includes its child projects. Use the requested calendar year and timezone. Defaults are this year and UTC.
2. Run the command below from the user's workspace. Set `SKILL_DIR` to the absolute folder containing this file. Omit `--year` when the user wants this year. Repeat `--root` to combine directories.

```sh
uv run "$SKILL_DIR/scripts/wrapped.py" --root "$PWD"
```

3. Read the saved path from the last line. Open `review.html` and check the project labels and scene order. Deliver direct paths to `agent-wrapped.mp4`, `review.html`, `index.html`, `slides.pptx` and the `slides/` folder. Only claim a video if the file exists.

For a first look use `--preview`. It skips the video. For a style sample use `--demo` alone with a fresh `--out` directory. Keep synthetic results labeled. Never substitute sample data for missing personal history.

## Scope and sharing

- Default input folders are `~/.codex/sessions`, `~/.codex/archived_sessions` and `~/.claude/projects`. The collector filters by recorded working directory. Run it locally. Do not send transcripts to an agent or service.
- Project and skill names default to aliases. Supply `--aliases` for requested display names. Use `--names` only when the user wants real labels. The results include activity dates, aggregates and recognized model labels. Review them before sharing. Never publish a recap as part of generation.
- Git counts are author activity. Branch topology is illustrative. Pull requests require a supplied `--prs` file or an explicit request to query GitHub for named repositories. Omit unsupported metrics. Do not guess counts or widen the scope automatically.
- If there are no matching sessions, report the folder and year checked. Check the selected log homes before asking for another source. Use [the input and recovery guide](references/inputs.md) for flags, definitions, install steps and fixes.

For a request to adapt the visuals or reuse the script in another pipeline, see [the recipe and snippets](references/recipes.md).
