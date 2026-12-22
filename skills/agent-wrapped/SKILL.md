---
name: agent-wrapped
description: Create a personal Agent Wrapped recap from local Codex and Claude Code sessions and Git history. Use for a personal coding year in review or a video of agent activity. Render the animated scenes into one local MP4.
---

# Agent Wrapped

Use the bundled renderer to make a recap in the textured Garden style. It includes the typography, moving landscape, branch diagrams and scene layouts. One gold line runs through the whole film. In each scene it carries a measure or starts the action, and the data marks travel along it. No existing project checkout or design skill is required.

## Run

1. Resolve `scripts/wrapped.py` relative to this SKILL.md. Keep the user's working directory as the data scope. Use the folder they specify, or the current project. A parent folder includes its child projects. Use the requested calendar year and timezone. Defaults are this year and UTC.
2. Run the command below from the user's workspace. Set `SKILL_DIR` to the absolute folder containing this file. Omit `--year` when the user wants this year. Repeat `--root` to combine directories.

```sh
uv run "$SKILL_DIR/scripts/wrapped.py" --root "$PWD"
```

3. Verify that the saved path on the last line is a nonempty MP4. Look at one frame from three or more scenes. The line must touch the data that it describes, and no label may overlap it. Give the user a direct link to that video. Each scene belongs inside the film. Deliver one file only.

For a fictional example, use `--demo` instead of `--root`. Save it with an explicit name such as `--out ./artifacts/fictional-year.mp4` and identify it as synthetic. Never substitute sample data for missing personal history.

## Scope and sharing

- Scan plain and compressed transcripts in the selected Codex and Claude Code homes. Include scoped Claude usage summaries and prompt dates. The collector deduplicates session IDs and filters by recorded working directory. Run it locally. Do not send transcripts to an agent or service.
- For user-supplied backups, add `--codex-archive` or `--claude-archive` for each home. For explicitly requested local Claude Desktop and Cowork recovery, use `--claude-desktop` with the application data folder. See [the recovery examples](references/recipes.md). Report skipped records separately from the video.
- Project and skill names default to aliases. Supply `--aliases` for requested display names. Use `--names` only when the user wants real labels. The results include activity dates, aggregates and recognized model labels. Review them before sharing. Never publish a recap as part of generation.
- Git counts are author activity. Branch topology is illustrative. Pull requests require a supplied `--prs` file or an explicit request to query GitHub for named repositories. Omit unsupported metrics. Do not guess counts or widen the scope automatically.
- If there are no matching sessions, report the folder and year checked. Check the selected log homes before asking for another source. Use [the input and recovery guide](references/inputs.md) for flags, definitions, install steps and fixes.

For a request to adapt the visuals or reuse the script in another pipeline, see [the recipe and snippets](references/recipes.md). Before you change a scene, a route or a transition, read [the line and motion guide](references/motion.md).
