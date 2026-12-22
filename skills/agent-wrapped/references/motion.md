# Line and motion guide

One gold line runs from the first frame to the last frame. Use this guide when you change a scene or add one.

## Give the line a job

The line must be a measure, a boundary or a cause. A line that only shows progress is not sufficient.

| Scene | Job of the line |
| --- | --- |
| The year | It draws the skyline of the monthly totals. Marks fall from it. |
| The island | It draws the coast. |
| Busiest hour | Its height is the number of starts in each hour. |
| Calendar | Its position is the number of active days in each month. |
| Workspaces | It is the seam between Codex and Claude Code. With one tool it follows the top edge. |
| Ways of working | It steps along the counts and opens each crown. |
| Models | It follows the long tail. |
| Skills, projects, code | It is the axis. Each bar starts when the line passes. |
| Delegation | It climbs from the smallest team to the largest team. |
| Branches | It is the rail that carries the trees. |
| Commits | It is the coast around all the commits. |
| Commit days | It is the weekly pulse. |
| Pull requests | It joins the merged requests. In a large year it divides merged from open. |
| Files, review ring | It is the clock of the ring. |
| Shared paths | It follows the file with the largest change of rank. |
| The Garden | The ring becomes the shoreline and stays on the last frame. |

## Add a scene

1. Give `page()` a route function. It receives a number from 0 to 1 and returns `[x, y]` on the 1600 by 900 plane.
2. Use `profile(points)` for a measure that runs from left to right. Use `threadPath(points, round)` for steps, turns and vertical routes.
3. Add marks with `add(x, y, color, width, dx, dy, cue)`. The cue is the fraction of the route at which the mark lands. Without a cue, the nearest point on the route applies.
4. Set `byRow = true` when rows must wait for the line to reach their height.
5. Set `top = true` when the line must lie above the marks. Set `weight` for a dense route.
6. Set `morph = true` and `lineAt(t)` when the route moves or when a closed ring must change its shape.

`assets/thread.js` joins the routes. It adds a bridge between two routes, moves the head, and releases the tail. Do not draw a second line in a scene.

## Keep the flow

- Marks travel along the bridge and land behind the head. The eye then has one point to follow.
- A change between paper and ink uses a wave of printed color. It covers its own headline first. Do not fade between light and dark, because the middle of that fade is grey.
- Round pages open and close as an iris. The paper stays opaque.
- Numbers count while the marks land. Each total is exact before the scene rests.
- Every value comes from the frame time. Do not keep state between frames. Each frame must be the same in any order.
- Keep about one second of rest in each scene so that people can read it.

## Check a change

Render `--demo`. Then render a history with one tool, one project and few sessions. Look at each scene at rest and in the middle of each change.
