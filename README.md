# Agent Wrapped

Agent Wrapped makes one short film from your local Codex and Claude Code history. One gold line runs through the film. It draws your months, carries your Git branches and becomes the shore of the last garden.

[![Six frames that show sessions, active days, branches, commits, pull requests and the last island](https://github.com/ashkanrdn/agent-wrapped/releases/download/v1.2.0/sample.jpg)](https://github.com/ashkanrdn/agent-wrapped/releases/download/v1.2.0/sample.mp4)

[Watch the sample film](https://github.com/ashkanrdn/agent-wrapped/releases/download/v1.2.0/sample.mp4) · [Download the skill ZIP](https://github.com/ashkanrdn/agent-wrapped/releases/latest/download/agent-wrapped.zip)

The sample uses fictional projects.

## Install

You must have [uv](https://docs.astral.sh/uv/getting-started/installation/) and Chrome or Edge. An API key is not necessary.

1. Go to the folder that contains your projects.
2. Run this command:

   ```sh
   npx skills add https://github.com/ashkanrdn/agent-wrapped --skill agent-wrapped
   ```

3. Start a new agent session in that folder.
4. Tell the agent:

   > Use Agent Wrapped for this folder and this year.

## Run without an agent

```sh
git clone https://github.com/ashkanrdn/agent-wrapped.git "$HOME/agent-wrapped"
WRAPPED="$HOME/agent-wrapped/skills/agent-wrapped/scripts/wrapped.py"
uv run "$WRAPPED" --root "$PWD"
```

The film is a silent MP4 in `artifacts/agent-wrapped-YYYY/`. A new run does not replace an old film.

| Option | Result |
| --- | --- |
| `--demo` | Makes a fictional film. It does not read your history. |
| `--root FOLDER` | Selects a folder. Use it again to add more folders. |
| `--year 2025` | Selects the year. The default is this year. |
| `--tz Europe/Paris` | Sets the timezone. The default is UTC. |
| `--out FILE.mp4` | Sets the name of the film. |
| `--width 1280 --fps 24` | Makes a smaller film. |
| `--names` | Shows the real project and skill names. |
| `--install-browser` | Downloads Chromium if you do not have a browser. |

## Privacy

- The tool reads your history on your computer. It does not upload your history or your film.
- The film does not show prompts, file paths, branch names or email addresses.
- Project and skill names are hidden by default.
- The tool connects to GitHub only if you use `--github OWNER/REPO`.
- Before you share the film, examine the dates, names and totals.

Git counts include all your commits, also the commits that you made without an agent. The shape of each branch tree is only an illustration.

## More information

- [Inputs, counts and problems](skills/agent-wrapped/references/inputs.md)
- [Backups, project names and pull requests](skills/agent-wrapped/references/recipes.md)
- [Line and motion guide](skills/agent-wrapped/references/motion.md)

To run the tests:

```sh
uv run --no-project --with zstandard python -m unittest discover -s tests
```

The DM Sans font has an [SIL Open Font License](skills/agent-wrapped/assets/DM-Sans-LICENSE.txt).
