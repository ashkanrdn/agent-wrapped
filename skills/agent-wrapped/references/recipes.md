# Reusable commands

Set `SKILL_DIR` to the installed directory that contains SKILL.md. Run the commands from the project.

## Preview a single project

```sh
uv run "$SKILL_DIR/scripts/wrapped.py" --root "$PWD" --preview --out ./artifacts/first-look
```

## Combine projects and set display names

Store a local aliases file outside the published folder.

```json
{"client-repo":"Project Blue","personal-web":"Side projects"}
```

```sh
uv run "$SKILL_DIR/scripts/wrapped.py" --year 2025 --tz Europe/Paris \
  --root "$HOME/code/client-repo" --root "$HOME/code/personal-web" \
  --aliases "$HOME/wrapped-aliases.json" --out ./artifacts/recap-2025
```

## Add your pull requests

For a local export pass `--prs ./my-requests.json`. Each input row looks like this.

```json
[{"repository":"sample/atlas","number":7,"createdAt":"2025-03-01T11:00:00Z","mergedAt":"2025-03-03T11:00:00Z"}]
```

For an authorized live lookup, use `--github owner/first --github owner/second` instead. This contacts GitHub with the selected repository names. The query requests dates and numbers. It does not upload logs.

## Adapt the design

Edit the source in a personal clone. Change `palette` in assets/story.js for the ink, paper and highlight colors. The page calls define the visual weight, gaze path, label and duration. Keep scene IDs stable. Pages appear only when their inputs exist. The renderer computes each timestamp from the selected pages.

Use the same scene clock in a custom script. Load index.html in a local browser with `?t=0`. The following browser JavaScript returns the slide plan and draws the third slide at its reading position.

```js
const plan = await window.ready;
const page = plan.pages[2];
const pngBase64 = window.still(page.at, 1920, 'image/png');
```

The output timeline.json records chapter timestamps, captions, image names and visualization descriptions. Add a chapter by using `page()` in story.js, then attach marks and optional background and foreground drawing functions. The player, deck, contact sheet and video consume that same list.
