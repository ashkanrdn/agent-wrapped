// One scene clock drives the whole film.
const palette = {
  paper: '#faedd8',
  ink: '#302c2b',
  gold: '#f6d467',
  coral: '#eb7057',
  pink: '#f2b4ba',
  blue: '#476fa7',
  green: '#378563',
  night: '#263e59',
};
const seg = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
function E(a, b, t) {
  const u = seg(t, a, b);
  return u * u * u * (10 + u * (6 * u - 15));
}
function compose(canvas, d) {
  const c = canvas.getContext('2d', { alpha: false });
  const { sin, cos, PI, sqrt, ceil, max, min } = Math,
    { paper, ink, gold, blue, green, pink, coral } = palette;
  const sky = '#90c8de',
    peach = '#fc9880',
    jade = '#99cdac',
    navy = '#244e79',
    rust = '#a33626',
    rainbow = [jade, sky, pink, peach, paper, gold, sky, jade];
  const seq = (n) => Array.from({ length: n }, (_, i) => i),
    sum = (a) => a.reduce((x, y) => x + y, 0),
    num = (n) => (typeof n === 'number' ? n.toLocaleString('en-US') : n);
  const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
  const mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k)),
    line = (x, y, u, v) => (k) => [lerp(x, u, k), lerp(y, v, k)];
  const polar = (x, y, r, a) => [x + r * cos(a), y + r * sin(a)];
  const distribution = (counts, limit) => {
    const n = sum(counts),
      m = min(n, limit);
    let k = 0;
    return counts.map((value) => {
      const a = k;
      k += value;
      return Math.round((k * m) / n) - Math.round((a * m) / n);
    });
  };
  const groups = Object.entries(d.species),
    trees = [];
  distribution(
    groups.map((g) => g[1]),
    1050,
  ).forEach((n, i) => {
    for (let j = 0; j < n; j++) trees.push({ species: groups[i][0] });
  });
  // With dates alone, use small decorative trees and omit work-pattern counts.
  if (!trees.length) for (let i = 0; i < min(d.sessions, 1050); i++) trees.push({ species: 'quick' });
  const L = landscape(c, trees),
    { dot, stroke, layer, blend, flight, positions, atlas, reliefMap } = L;
  const text = (
    value,
    x,
    y,
    color = paper,
    size = 30,
    align = 'left',
    weight = 620,
    width = 1500,
    space = -0.025,
  ) => {
    c.font = weight + ' ' + size + 'px "Garden Sans",sans-serif';
    c.textAlign = align;
    c.fillStyle = color;
    c.letterSpacing = size * space + 'px';
    c.fillText(String(value), x, y, width);
  };
  const ring = (x, y, r, color, w = 3) => {
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.strokeStyle = color;
    c.lineWidth = w;
    c.stroke();
  };
  const pages = [],
    samples = 240;
  let duration = 0;
  function page(id, title, value, label, sub, visual, light, side, skyTime, x, route, span = 3.5) {
    const p = {
      id,
      title,
      value: num(value),
      label,
      sub,
      visual,
      light,
      side,
      skyTime,
      x,
      route,
      span,
      start: duration,
      at: duration + span * 0.56,
      marks: [],
      back: () => {},
      front: () => {},
      depth: 0,
      // cue is the fraction of the route at which this mark lands. The default is its nearest point.
      add(x, y, col, w = 9, dx = 0, dy = 0, cue) {
        this.marks.push({ x, y, col, w, dx, dy, cue });
      },
    };
    pages.push(p);
    duration += span;
    return p;
  }
  // Count while the marks land. The total is exact before the reading window.
  function tally(p, t) {
    const total = Number(p.value.replaceAll(',', ''));
    if (!Number.isInteger(total) || total < 20) return p.value;
    const k = p === pages[0] ? E(0, 2, t) : 0.4 + 0.6 * (1 - (1 - seg(t, p.start - 0.35, p.start + 0.95)) ** 3);
    return num(Math.round(total * k));
  }
  function headline(p, opacity, t) {
    if (opacity <= 0) return;
    const value = tally(p, t);
    const col = p.light ? ink : paper,
      right = p.side === 'right',
      center = p.side === 'top';
    const x = (center ? 800 : right ? 1057 : 92) + (1 - opacity) * (right ? 36 : -36),
      y = (center ? 152 : 370) + 20 * (1 - opacity);
    layer(opacity, () => {
      if (center) {
        text(value, 785, y, col, 137, 'right', 755, 630, -0.067);
        text(p.label, 807, y - 12, col, 48, 'left', 610, 715, -0.044);
        if (p.sub) text(p.sub, 800, 209, jade, 30, 'center');
      } else {
        const size = p.value.length >= 7 ? 133 : p.value.length >= 5 ? 161 : 196;
        text(value, x, y, col, size, 'left', 745, right ? 461 : 520, -0.062);
        text(p.label, x + 6, y + 60, col, 50, 'left', 605, right ? 460 : 493, -0.049);
        if (p.sub) text(p.sub, x + 7, y - size * 0.835, col, 26, 'left', 730, right ? 431 : 535, 0.064);
      }
    });
  }
  const providers = d.monthly.reduce((a, r) => a.map((v, i) => v + r[i]), [0, 0]);
  const legend = (light, x, y) => {
    for (const [i, name] of ['Codex', 'Claude Code'].entries())
      if (providers[i]) {
        dot(x, y - 9, 9, (light ? [navy, rust] : [sky, peach])[i]);
        text(name, x + 21, y, light ? ink : paper, 29);
        x += 151;
      }
  };
  const baseline = (x) => 655 + 25 * sin((x - 575) * 0.008) + 19 * cos(x * 0.004);
  const year = page(
    'year',
    'The year',
    d.sessions,
    d.sessions === 1 ? 'recorded session' : 'recorded sessions',
    String(d.year),
    providers.every(Boolean)
      ? 'Monthly starts by tool. Blue shows Codex and coral shows Claude Code.'
      : providers[0]
        ? 'Blue marks show monthly Codex session starts.'
        : 'Coral marks show monthly Claude Code session starts.',
    false,
    'left',
    10.4,
    200,
    (u) => skyline(u),
    4.5,
  );
  const scale = max(...d.monthly.map(sum)),
    cols = min(7, max(2, ceil(sqrt(scale / 6))));
  d.monthly.forEach((values, i) => {
    const x = 600 + 79 * i;
    let j = 0;
    const marks = distribution(values, 330);
    const pitch = min(24, 465 / ceil(min(scale, 330) / cols));
    marks.forEach((n, k) => {
      for (let z = 0; z < n; z++, j++) {
        const xx = x + ((j % cols) - (cols - 1) * 0.5) * min(62 / cols, 21);
        year.add(
          xx,
          baseline(xx) - 17 - pitch * Math.floor(j / cols),
          [sky, peach][k],
          min(pitch, 62 / cols, 23) * 0.81,
        );
      }
    });
  });
  // The line draws the skyline of the year. Each month grows below it.
  const skyline = threadPath(
    [
      [556, baseline(556)],
      ...d.monthly.flatMap((values, i) => {
        const n = sum(distribution(values, 330)),
          x = 600 + 79 * i;
        const pitch = min(24, 465 / ceil(min(scale, 330) / cols));
        const y = baseline(x) - (n ? 34 + pitch * (ceil(n / cols) - 1) : 6);
        return [
          [x - 30, y],
          [x + 30, y],
        ];
      }),
      [1514, baseline(1514)],
    ],
    0.42,
  );
  year.front = () => {
    legend(false, 110, 520);
    months.forEach((m, i) => text(m, 600 + i * 79, 762, paper, 26, 'center'));
  };
  const seedCount = positions.length;
  const island = page(
    'island',
    'The island',
    d.projects.filter((p) => sum(p.sessions)).length,
    d.projects.length === 1 ? 'project' : 'projects',
    d.year + '   /   ' + num(d.sessions) + (d.sessions === 1 ? ' SESSION' : ' SESSIONS'),
    'Session seeds gather on a contoured island. Large histories use a representative grove.',
    true,
    'left',
    1.1,
    -178,
    (u) => shore(1050, 420, 1.25, 0.5 + u),
  );
  // The same coast opens the story and closes it.
  function shore(x, y, size, turn) {
    const a = TAU * turn,
      r = L.coast(a);
    return [x + 312 * size * r * cos(a), y + 176.4 * size * r * sin(a)];
  }
  function plate(x, y, size) {
    c.save();
    c.translate(x, y);
    c.scale(size, size);
    c.drawImage(reliefMap, -825 / 1.8, -650 / 1.8, 1650 / 1.8, 1300 / 1.8);
    c.restore();
  }
  island.back = () => plate(1050, 420, 1.25);
  const seedColors = distribution(providers, seedCount);
  positions.forEach(({ x, y }, i) =>
    island.add(
      1050 + (x - 465) * 1.25,
      420 + (y - 326) * 1.25,
      i < seedColors[0] ? navy : rust,
      min(31, 327 / sqrt(seedCount)),
    ),
  );
  island.front = () => legend(true, 110, 520);
  const hours = seq(24).map((h) => sum(d.hourly.map((r) => r[h]))),
    peak = hours.indexOf(max(...hours));
  if (hours[peak]) {
    const grid = (h, w) => [710 + h * 26 + w * 32, 382 + h * 9 - w * 27];
    const hour = page(
      'rhythm',
      'Your busiest hour',
      (peak % 12 || 12) + (peak < 12 ? ' AM' : ' PM'),
      'busiest hour',
      num(hours[peak]) + (hours[peak] === 1 ? ' START' : ' STARTS'),
      'Columns group session starts by weekday and hour. The line follows the starts in each hour.',
      false,
      'left',
      6.4,
      160,
      // The line is the day. Its height is the number of starts in each hour.
      profile(
        hours.map((n, h) => {
          const [x, y] = grid(h, 6.7);
          return [x, y - 14 - (225 * n) / hours[peak]];
        }),
      ),
    );
    const top = max(...d.hourly.flat());
    d.hourly.forEach((r, w) =>
      r.forEach((n, h) => {
        const [x, y] = grid(h, w),
          k = min(n, 52),
          height = (min(230, top * 18) * n) / top;
        for (let j = 0; j < k; j++)
          hour.add(
            x,
            y - (j * height) / k,
            h === peak ? gold : w % 2 ? sky : peach,
            max(1, min(14, height / k)),
            18,
            6,
            h / 23,
          );
      }),
    );
    hour.back = () =>
      d.hourly.forEach((r, w) =>
        r.forEach((_, h) => {
          const [x, y] = grid(h, w);
          stroke(
            [
              [x - 8, y + 4],
              [x + 15, y + 12],
              [x + 44, y - 12],
              [x + 21, y - 20],
            ],
            ink,
            1,
            h === peak ? green : '#44626b',
          );
        }),
      );
    hour.front = () => {
      text(d.zone, 100, 518, sky, 32, 'left', 610, 398);
      for (const [h, s] of [
        [0, '12 AM'],
        [6, '6 AM'],
        [12, 'Noon'],
        [18, '6 PM'],
      ]) {
        const [x, y] = grid(h, 0);
        text(s, x, y + 60, paper, 24, 'center');
      }
      text('Mon', 686, 386, paper, 25, 'right');
      text('Sun', 883, 223, paper, 25, 'right');
    };
  }
  const dates = Object.entries(d.daily),
    overlap = dates.filter(([, v]) => v.every(Boolean)).length;
  const yDate = (m) => 122 + m * 56,
    usedDays = months.map((_, m) => dates.filter(([s]) => Number(s.slice(5, 7)) === m + 1).length);
  const days = page(
    'days',
    'Activity calendar',
    dates.length,
    dates.length === 1 ? 'active day' : 'active days',
    overlap ? overlap + ' WITH BOTH TOOLS' : String(d.year),
    'Each row represents a month. Each pair counts active sessions on that date. The line follows the active days per month.',
    true,
    'right',
    2.6,
    -120,
    threadPath(
      usedDays.map((n, i) => [914 + 2.2 * n, yDate(i) - 5]),
      0.5,
    ),
  );
  days.depth = 240;
  const dayMax = max(1, ...dates.flatMap((r) => r[1]));
  days.byRow = true;
  dates.forEach(([s, values]) => {
    const x = 196 + 21.8 * (Number(s.slice(8)) - 1),
      y = yDate(Number(s.slice(5, 7)) - 1);
    values.forEach((v, k) => {
      if (v) days.add(x + k * 9, y - 2, k ? rust : navy, 7, 0, -39 * sqrt(v / dayMax));
    });
  });
  days.back = () =>
    months.forEach((m, i) => {
      const y = yDate(i);
      stroke(
        [
          [190, y],
          [866, y],
        ],
        '#887c6b',
        1,
      );
      text(m, 161, y, ink, 25, 'right');
      if (usedDays[i]) text(usedDays[i], 888, y + 4, ink, 23, 'center', 700);
    });
  days.front = () => {
    legend(true, 1076, 521);
    [1, 8, 15, 22, 29].forEach((n) => text(n, 200 + (n - 1) * 21.8, 831, ink, 24, 'center'));
  };
  const ranked = d.projects
    .filter((p) => sum(p.sessions) > 0)
    .sort((a, b) => sum(b.sessions) - sum(a.sessions));
  const shared = ranked.filter((p) => p.sessions.every(Boolean)),
    bars = (shared.length ? shared : ranked).slice(0, 8);
  if (ranked.length > 1) {
    const ratio = shared.length ? sum(shared.map((p) => sum(p.sessions))) : sum(bars[0].sessions);
    const stacks = page(
      'plots',
      'Workspaces',
      Math.round((100 * ratio) / d.sessions) + '%',
      'of sessions',
      shared.length
        ? shared.length + (shared.length === 1 ? ' SHARED PROJECT' : ' SHARED PROJECTS')
        : 'TOP PROJECT',
      shared.length
        ? 'Split blocks compare the busiest projects with both tools.'
        : 'The blocks rank projects by sessions.',
      false,
      'right',
      11,
      790,
      (u) => seam(u),
    );
    const blocks = bars.map((p, i) => ({
      x: 94 + 184 * (i % 4) + (i < 4 ? 100 : 0),
      y: i < 4 ? 445 : 680,
      sizes: p.sessions.map(
        (v) => v * min(290 / sum(bars[0].sessions), bars[4] ? 160 / sum(bars[4].sessions) : 1e4),
      ),
      n: sum(p.sessions),
    }));
    // The line is the seam between the tools. With one tool it follows the top edge.
    const cuts = blocks.map(({ x, y, sizes }) => {
      const split = y - (sizes[0] && sizes[1] ? sizes[0] : sum(sizes));
      return [
        [x - 3, split],
        [x + 129, split],
      ];
    });
    const seam = threadPath([
      ...cuts.slice(0, 4).flat(),
      ...cuts
        .slice(4)
        .reverse()
        .flatMap((c) => [c[1], c[0]]),
    ]);
    stacks.top = true;
    for (const { x, y, sizes } of blocks) {
      let h = y;
      sizes.forEach((v, k) => {
        if (v) for (let j = 0; j < 15; j++) stacks.add(x + 9 * j, h, k ? peach : sky, 10, 0, -v);
        h -= v;
      });
    }
    stacks.back = () =>
      blocks.forEach(({ x, y, sizes, n }) => {
        let h = y;
        sizes.forEach((v, k) => {
          if (v)
            stroke(
              [
                [x + 126, h],
                [x + 185, h - 43],
                [x + 185, h - 43 - v],
                [x + 126, h - v],
              ],
              ink,
              1,
              k ? coral : blue,
            );
          h -= v;
        });
        stroke(
          [
            [x, h],
            [x + 58, h - 43],
            [x + 185, h - 43],
            [x + 126, h],
          ],
          ink,
          1,
          pink,
        );
        text(n, x + 93, h - 11, ink, 26, 'center');
      });
    stacks.front = () => legend(false, 1068, 516);
  }
  if (groups.length) {
    const names = {
      build: 'Build',
      quick: 'Quick',
      orchestration: 'Orchestration',
      conversation: 'Chat',
      'slow-burn': 'Slow burn',
    };
    const kinds = page(
      'species',
      'Ways of working',
      groups[0][1],
      names[groups[0][0]].toLowerCase() + (groups[0][1] === 1 ? ' session' : ' sessions'),
      'MOST COMMON',
      'Each dotted crown represents one activity pattern. The base height shows its share.',
      false,
      'left',
      14.8,
      1145,
      // The line steps along the counts. Each crown opens as it passes.
      threadPath(
        groups.flatMap(([, n], i) => {
          const x = 1037 + (i - (groups.length - 1) * 0.5) * 212,
            y = 624 - (n / groups[0][1]) * 127;
          return [
            [x - 68, y],
            [x + 68, y],
          ];
        }),
        0.45,
      ),
    );
    groups.forEach(([key, n], i) => {
      const x = 1037 + (i - (groups.length - 1) * 0.5) * 212,
        y = 607 - (n / groups[0][1]) * 127,
        w = [82, 86, 53, 88, 67][i],
        h = [315, 162, 348, 240, 206][i];
      for (let j = 0; j < min(n, 490); j++) {
        const a = j * 2.399963,
          r = sqrt((j + 0.5) / min(n, 490)),
          v = r * sin(a);
        kinds.add(
          x + w * r * cos(a) * (i === 2 ? 1 + 0.6 * v : 1),
          y - 42 + h * (v - 1) * 0.5,
          rainbow[i],
          n < 30 ? 15 : 9,
          0,
          0,
          (i + 0.5) / groups.length,
        );
      }
    });
    kinds.back = () =>
      groups.forEach(([, n], i) => {
        const x = 1037 + (i - (groups.length - 1) * 0.5) * 212,
          y = 607 - (n / groups[0][1]) * 127;
        c.fillStyle = rainbow[i];
        c.fillRect(x - 72, y, 144, 637 - y);
        for (const k of [637, y]) {
          c.beginPath();
          c.ellipse(x, k, 72, 17, 0, 0, TAU);
          c.fillStyle = k === 637 ? rainbow[i] : ink;
          c.fill();
        }
        stroke(
          [
            [x, y],
            [x, y - 119],
          ],
          rainbow[i],
          3,
        );
        ring(x, y, 8, rainbow[i]);
      });
    kinds.front = () =>
      groups.forEach(([key, n], i) => {
        const x = 1037 + (i - (groups.length - 1) * 0.5) * 212;
        text(num(n), x, 728, rainbow[i], 42, 'center');
        text(names[key], x, 774, paper, 26, 'center', 620, 203);
      });
  }
  for (const [key, title, items] of [
    ['models', 'Models', d.models],
    ['skills', 'Skills', d.skills],
  ]) {
    if (!items.length) continue;
    const skill = key === 'skills',
      visible = items.slice(0, skill ? 9 : 12),
      step = min(90, 618 / max(1, visible.length - 1));
    const pageY = (i) => 448 + (i - (visible.length - 1) / 2) * step;
    const units = (n) => max(1, Math.round(n * min(1, 75 / items[0][1])));
    const pitch = min(27, 493 / units(items[0][1]));
    const chart = page(
      key,
      title,
      items.length,
      items.length === 1 ? key.slice(0, -1) : key,
      'BY SESSION',
      (skill ? 'Diagonal strokes' : 'Dotted rows') +
        ' rank the most frequent ' +
        key +
        ' by session count.',
      true,
      'right',
      skill ? 1.1 : 3.3,
      skill ? -100 : 160,
      // Models follow the long tail. Skills start each row from one spine.
      skill || visible.length < 3
        ? line(377, pageY(0) - 34, 377, pageY(visible.length - 1) + 44)
        : threadPath(
            visible.map(([, n], i) => [511 + units(n) * pitch, pageY(i)]),
            0.5,
          ),
    );
    chart.depth = 253;
    chart.byRow = true;
    visible.forEach(([, n], i) => {
      const y = pageY(i);
      const amount = units(n);
      for (let j = 0; j < amount; j++)
        chart.add(
          409 + j * pitch,
          y + (skill ? 14 : 0),
          i % 2 ? rust : navy,
          min(11, pitch * 0.61),
          skill ? 9 : 0,
          skill ? -32 : 0,
        );
    });
    chart.front = () =>
      visible.forEach(([name, n], i) => {
        text(name, 346, pageY(i) + 9, ink, 27, 'right', 620, 289);
        text(num(n), 439 + units(n) * pitch, pageY(i) + 9, ink, 26, 'left', 650, 91);
      });
  }
  const children = sum(d.flocks.map(([n, f]) => n * f));
  if (children) {
    const parents = sum(d.flocks.map((v) => v[1]));
    const team = page(
      'flocks',
      'Delegation',
      children,
      children === 1 ? 'subagent' : 'subagents',
      num(parents) + (parents === 1 ? ' PARENT SESSION' : ' PARENT SESSIONS'),
      'Each column shows the subagent count of a parent session, ordered by size.',
      false,
      'left',
      6.3,
      730,
      (u) => climb(u),
    );
    const all = d.flocks.flatMap(([n, f]) => Array(f).fill(n)),
      peak = all.at(-1);
    const limit = min(145, all.length),
      dx = 980 / limit,
      dy = min(28, 510 / min(peak, 55));
    for (let i = 0; i < limit; i++) {
      const n = all[ceil(((i + 1) * all.length) / limit) - 1];
      for (let j = 0; j < min(55, n); j++)
        team.add(510 + dx * (i + 0.47), 706 - dy * j, sky, min(11, dx * 0.82), 0, -5);
    }
    // The line climbs from the smallest team to the largest.
    const steps = seq(limit).map((i) => min(55, all[ceil(((i + 1) * all.length) / limit) - 1]));
    const climb = threadPath(
      [...new Set(steps)].flatMap((n) =>
        [steps.indexOf(n), steps.lastIndexOf(n) + 1].map((i) => [504 + dx * i, 684 - dy * (n - 1)]),
      ),
      0.4,
    );
    team.front = () => text('Largest flock  ' + num(peak), 1492, 128, paper, 32, 'right');
  }
  const gitDays = Object.entries(d.commits),
    commits = sum(gitDays.map((v) => v[1]));
  const topProjects = ranked.slice().sort((a, b) => b.commits - a.commits);
  const byBranches = ranked
    .filter((p) => sum(p.branches))
    .sort((a, b) => sum(b.branches) - sum(a.branches));
  const projectRows = (commits ? topProjects.filter((p) => p.commits) : ranked).slice(0, 7);
  const chosen = projectRows.indexOf(byBranches[0]);
  const projectY = (i) => 159 + 86 * i + (7 - projectRows.length) * 40;
  const projects = page(
    'projects',
    'Your projects',
    ranked.length,
    ranked.length === 1 ? 'project' : 'projects',
    commits ? 'YOUR COMMITS' : 'SESSIONS',
    'Horizontal bars rank ' + (commits ? 'repositories by authored commits.' : 'projects by sessions.'),
    false,
    'left',
    9,
    1100,
    line(782, 706, 782, chosen < 0 ? 147 : projectY(chosen)),
  );
  const totalOf = (p) => (commits ? p.commits : sum(p.sessions));
  projectRows.forEach((p, i) => {
    const length = (527 * totalOf(p)) / max(1, totalOf(projectRows[0]));
    for (let j = -2; j <= 2; j++) projects.add(805, projectY(i) + j * 7, rainbow[i], 8, length, 0);
  });
  projects.front = () =>
    projectRows.forEach((p, i) => {
      text(p.name, 747, projectY(i) + 10, paper, 31, 'right', 620, 250);
      text(
        num(totalOf(p)),
        833 + (527 * totalOf(p)) / max(1, totalOf(projectRows[0])),
        projectY(i) + 10,
        paper,
        30,
        'left',
        630,
        145,
      );
    });

  // A single world path passes through the tree roots. A pan reveals each fork.
  const woods = byBranches.slice(0, 6).map((p, i) => {
    const leaves = distribution(p.branches, 128).flatMap((n, j) =>
      seq(n).map(() => [blue, coral, gold][j]),
    );
    const tree = {
      root: 250 + i * 438,
      sign: i % 2 ? 1 : -1,
      branches: leaves.map((_, j) => ({ first: j, color: leaves[(j * 37) % leaves.length] })),
    };
    if (leaves.length % 37 === 0) tree.branches.forEach((b, j) => (b.color = leaves[j]));
    L.planDiagram(tree, i);
    return tree;
  });
  const trunk = (p) => [p.root, L.bank(p.root)];
  function oakPage(id, title, count, sub, i, view) {
    const overview = i < 0;
    const path = (u) => railAt(p.start + p.span - 0.83)[Math.round(u * samples)];
    const p = page(
      id,
      title,
      count,
      overview ? 'branches across projects' : count === 1 ? 'Git branch' : 'Git branches',
      sub,
      overview
        ? 'A pullback reveals the projects with the most observed branches.'
        : count === 1
          ? 'A single line ends at the one observed branch.'
          : 'The camera rides the line to a schematic oak. Each endpoint represents an observed branch or group.',
      i === 0,
      overview ? 'top' : i ? 'right' : 'left',
      overview ? 11.5 : i ? 6.3 : 0.84,
      view[0] - 600,
      path,
    );
    p.camera = view;
    p.morph = true;
    p.lineAt = (t) => railAt(t);
    p.front = () => {
      if (overview) return;
      const left = i === 0 ? 102 : 1062;
      const col = p.light ? ink : paper;
      ['Codex', 'Claude', 'Both'].forEach((v, j) => {
        if (!byBranches[i].branches[j]) return;
        const x = left + [0, 141, 289][j];
        dot(x, 523, 10, [p.light ? navy : sky, p.light ? rust : peach, gold][j]);
        text(v, x + 17, 532, col, 26);
      });
    };
    return p;
  }
  const treesOnFilm = [];
  if (woods.length) {
    byBranches.slice(0, 2).forEach((p, i) => {
      const [x, y] = trunk(woods[i]);
      treesOnFilm.push(
        oakPage('oak-' + i, p.name, sum(p.branches), p.name.toUpperCase(), i, [
          x,
          y,
          i ? 493 : 1080,
          i ? 165 : 729,
          2.06,
        ]),
      );
    });
    if (woods.length > 1) {
      const n = sum(byBranches.map((r) => sum(r.branches)));
      treesOnFilm.push(
        oakPage('grove', 'Across projects', n, byBranches.length + ' PROJECTS', -1, [
          (woods[0].root + woods.at(-1).root) / 2,
          448,
          800,
          516,
          min(1.08, 1436 / (woods.length * 438)),
        ]),
      );
    }
  }
  if (commits) {
    const field = page(
      'commits',
      'Commit landscape',
      commits,
      commits === 1 ? 'commit' : 'commits',
      String(d.year),
      'A weighted Voronoi landscape packs the commits by repository. ' +
        (d.unit > 1
          ? 'Each point represents up to ' + d.unit + ' commits.'
          : 'Each point represents one commit.'),
      false,
      'left',
      14.8,
      780,
      // The rail opens into the coast around all the commits.
      (u) => {
        const ring = d.field.coast,
          east = ring.reduce((best, q, i) => (q[0] > ring[best][0] ? i : best), 0);
        const f = u * ring.length,
          i = Math.floor(f);
        const [x, y] = mix(ring[(east + i) % ring.length], ring[(east + i + 1) % ring.length], f - i);
        return [x, y + 10];
      },
      4.5,
    );
    field.compact = true;
    const cells = d.field.cells;
    cells.forEach(({ points }, i) =>
      points.forEach(([x, y]) =>
        field.add(x, y + 10, rainbow[i], min(19, max(5, 342 / sqrt(min(2300, commits))))),
      ),
    );
    field.back = () => {
      stroke(
        d.field.coast.map(([x, y]) => [x, y + 25]),
        '#9dc8b5',
        2,
        '#152d38',
      );
      cells.forEach(({ ring: r }, i) =>
        stroke(
          r.map(([x, y]) => [x, y + 10]),
          '#ede0bd',
          2,
          ['#1b4d46', '#193749', '#294452', '#403c4b'][i % 4],
        ),
      );
    };
    field.front = () =>
      text(
        d.unit > 1 ? 'Up to ' + num(d.unit) + ' commits per dot' : 'One dot per commit',
        1483,
        122,
        gold,
        32,
        'right',
      );
    const weekly = Array(53).fill(0);
    gitDays.forEach(([day, n]) => {
      weekly[Math.floor((Date.parse(day) - Date.UTC(d.year, 0, 1)) / 6048e5)] += n;
    });
    const hist = page(
      'history',
      'Days with commits',
      gitDays.length,
      gitDays.length === 1 ? 'commit day' : 'commit days',
      num(commits) + (commits === 1 ? ' COMMIT' : ' COMMITS'),
      'Dots collect in date order. The line shows commits by week.',
      false,
      'left',
      12.2,
      179,
      // The line is the pulse of the work, week by week.
      profile(weekly.map((n, i) => [615 + (865 * i) / (weekly.length - 1), 776 - 96 * sqrt(n / max(...weekly))])),
      3,
    );
    hist.weight = 3.8;
    const count = sum(cells.map((k) => k.points.length)),
      side = ceil(sqrt(count)),
      pitch = min(43, 412 / side);
    let week = 0,
      passed = 0;
    for (let j = 0; j < count; j++) {
      const x = j % side,
        y = Math.floor(j / side);
      while (week < 52 && passed + weekly[week] <= (j / count) * commits) passed += weekly[week++];
      hist.add(
        1050 + pitch * (x - y),
        390 + pitch * 0.64 * (x + y - side + 1),
        j % 3 ? sky : jade,
        pitch * 0.83,
        0,
        0,
        week / 52,
      );
    }
    hist.front = () => {
      text('Jan', 614, 828, paper, 27);
      text('Dec', 1480, 828, paper, 27, 'right');
    };
  }
  if (d.pulls?.opened) {
    const pr = d.pulls;
    const prs = page(
      'reviews',
      'Pull requests',
      pr.opened,
      pr.opened === 1 ? 'pull request' : 'pull requests',
      String(d.year),
      'Filled circles show requests merged in the same year.',
      true,
      'left',
      3.2,
      125,
      (u) => string(u),
    );
    prs.depth = 154;
    const circles = min(260, pr.opened),
      cols = ceil(sqrt(1.45 * circles)),
      rows = ceil(circles / cols);
    const stride = min(101, 760 / cols, 517 / rows),
      solid = Math.round((circles * pr.merged) / pr.opened);
    const xy = (j) => [
      1092 + stride * ((j % cols) - (cols - 1) / 2),
      422 + stride * (Math.floor(j / cols) - (rows - 1) / 2),
    ];
    // The line joins the merged requests. For a large year it divides merged from open.
    const full = Math.floor(solid / cols),
      rest = solid % cols,
      lines = ceil(solid / cols);
    const gap = stride * 0.5;
    let stops;
    if (!solid) stops = [[xy(0)[0] - gap, xy(0)[1] - gap], [xy(cols - 1)[0] + gap, xy(0)[1] - gap]];
    else if (lines <= 6)
      stops = seq(lines).flatMap((row) => {
        const pair = [xy(row * cols), xy(min(solid - 1, (row + 1) * cols - 1))];
        return row % 2 ? pair.reverse() : pair;
      });
    else {
      const [left, y] = xy(full * cols),
        right = left + stride * (cols - 1) + gap,
        turn = left + stride * rest - gap;
      stops = [
        [left - gap, y + (rest ? gap : -gap)],
        [turn, y + (rest ? gap : -gap)],
        [turn, y - gap],
        [right, y - gap],
      ].filter((q, i, all) => !i || q[0] !== all[i - 1][0] || q[1] !== all[i - 1][1]);
    }
    const string = threadPath(stops, 0.5);
    for (let j = 0; j < solid; j++) prs.add(...xy(j), navy, 0.56 * stride);
    prs.back = () => {
      for (let j = solid; j < circles; j++) ring(...xy(j), stride * 0.265, ink, 2.5);
    };
    prs.front = () => text(num(pr.merged) + ' merged', 105, 534, navy, 46);
  }
  if (d.languages.length) {
    const plus = sum(d.languages.map((r) => r[1])),
      minus = sum(d.languages.map((r) => r[2]));
    const languages = d.languages.slice(0, 6);
    const change = page(
      'code',
      'Source changes',
      plus,
      plus === 1 ? 'source line added' : 'source lines added',
      String(d.year),
      'Language bars extend right for additions and left for removals in tracked source files.',
      false,
      'left',
      9.4,
      948,
      line(1030, 744, 1030, 145),
    );
    const mx = max(1, ...languages.flatMap(([, a, b]) => [a, b * 3]));
    const byLang = (i) => 450 + (i - (languages.length - 1) * 0.5) * 106;
    languages.forEach(([, a, b], i) => {
      for (let z = 0; z < 6; z++) {
        if (a) change.add(1050, byLang(i) + 8 * z - 20, jade, 9, (a / mx) * 442, 0);
        if (b) change.add(1011, byLang(i) + 8 * z - 20, peach, 9, (-b / mx) * 442, 0);
      }
    });
    change.front = () => {
      text((minus ? '−' : '') + num(minus) + ' removed', 99, 533, peach, 40);
      languages.forEach(([v], i) => text(v, 827, byLang(i) + 10, paper, 28, 'right', 635, 220));
    };
    const changed = sum(ranked.map((r) => r.changes));
    if (changed) {
      const arcs = page(
        'files',
        'Files changed',
        changed,
        changed === 1 ? 'source file change' : 'source file changes',
        'ACROSS COMMITS',
        'Each ring segment groups file changes by project. The same file can change more than once.',
        false,
        'left',
        13.9,
        600,
        (u) => polar(1098, 449, 201, -PI / 2 + TAU * u),
      );
      let offset = 0;
      const rows = ranked.filter((p) => p.changes).sort((a, b) => b.changes - a.changes);
      const tickSizes = distribution(
        rows.map((r) => r.changes),
        620,
      );
      rows.forEach((r, i) => {
        const span = (TAU * r.changes) / changed;
        for (let j = 0; j < tickSizes[i]; j++) {
          const a = offset + span * (0.03 + (0.94 * (j + 0.5)) / tickSizes[i]);
          arcs.add(
            ...polar(1098, 449, 232, a),
            rainbow[i % 8],
            min(9, 1000 / min(changed, 620)),
            88 * cos(a),
            88 * sin(a),
            ((a + PI / 2) / TAU) % 1,
          );
        }
        offset += span;
      });
      arcs.front = () => {
        text(rows.length, 1098, 466, jade, 114, 'center');
        text(rows.length === 1 ? 'project' : 'projects', 1098, 525, paper, 38, 'center');
      };
    }
  }
  if (d.pairs.length) {
    const pairs = d.pairs.slice(0, 80);
    const shared = page(
      'shared',
      'Working together',
      d.pairs.length,
      d.pairs.length === 1 ? 'shared path' : 'shared paths',
      num(d.editors) + ' SESSIONS',
      'Each line joins one file across two rankings by editing sessions. Gold marks the largest change.',
      false,
      'left',
      11.3,
      170,
      (u) => weave(swing, u),
      4,
    );
    const order = pairs.slice().sort((a, b) => b[1] - a[1]),
      rank = (i) => (pairs.length === 1 ? 450 : 222 + (445 * i) / (pairs.length - 1));
    const target = pairs.map((v) => order.indexOf(v));
    // The line follows the file with the largest change of rank.
    const swing = seq(pairs.length).reduce(
      (best, i) => (Math.abs(target[i] - i) > Math.abs(target[best] - best) ? i : best),
      0,
    );
    function weave(i, u) {
      return [871 + 447 * u, lerp(rank(i), rank(target[i]), u * u * (3 - 2 * u))];
    }
    shared.top = true;
    shared.weight = 4.4;
    shared.lens = [380, 347, 330];
    pairs.forEach((v, i) => {
      for (let j = 0; j < 14; j++) {
        const [x, y] = weave(i, j / 14),
          [u, w] = weave(i, (j + 1) / 14);
        shared.add(x, y, i % 2 ? rust : navy, 2.6, u - x, w - y, j / 13);
      }
    });
    shared.front = () => {
      text('Codex', 980, 190, navy, 29, 'center');
      text('Claude Code', 1186, 190, rust, 29, 'center');
    };
  }
  if (d.pulls?.opened) {
    const pr = d.pulls;
    const annual = page(
      'orbit',
      'The review ring',
      pr.merged,
      'merged',
      'OF ' + num(pr.opened) + ' OPENED',
      'A ring groups opened requests by month. The first trees grow in the middle.',
      false,
      'left',
      12,
      345,
      (u) => polar(1098, 450, 213, -PI / 2 + TAU * u),
      4,
    );
    annual.lens = [390, 352, 334];
    pr.months.forEach((n, m) => {
      for (let j = 0; j < min(42, n); j++) {
        const a = (TAU * (m + 0.06 + (0.88 * (j % 21)) / max(1, min(n, 21) - 1))) / 12 - PI / 2;
        annual.add(
          ...polar(1098, 450, 227 + 21 * Math.floor(j / 21), a),
          [navy, green, rust][m % 3],
          3,
          17 * cos(a),
          17 * sin(a),
          (a + PI / 2) / TAU,
        );
      }
    });
    annual.front = () =>
      months.forEach((name, i) =>
        text(name, ...polar(1098, 450, 289, (TAU * (i + 0.5)) / 12 - PI / 2), ink, 22, 'center'),
      );
  }
  const end = page(
    'garden',
    'The Garden',
    commits || d.sessions,
    commits ? (commits === 1 ? 'commit' : 'commits') : d.sessions === 1 ? 'session' : 'sessions',
    String(d.year) + '   /   ' + ranked.length + (ranked.length === 1 ? ' PROJECT' : ' PROJECTS'),
    'The camera returns to a planted island. The tree mix reflects the ways you worked.',
    true,
    'right',
    2.23,
    668,
    (u) => shore(511, 448, 1.11, u - 0.25),
    5.5,
  );
  // The last route becomes the shoreline of the finished Garden.
  end.morph = true;
  const groveAt = (t) => {
    const k = E(end.start - 0.72, end.start + 1.48, t);
    return [lerp(1098, 511, k), lerp(513, 448, k), 0.35 + 0.76 * k, k];
  };
  end.lineAt = (t) => {
    const [x, y, size] = groveAt(t);
    return seq(samples + 1).map((i) => shore(x, y, size, i / samples - 0.25));
  };
  const firstOak = treesOnFilm[0],
    lastOak = treesOnFilm.at(-1);
  function sceneAt(t) {
    const i = pages.findIndex((p) => t < p.start + p.span);
    const active = pages[i < 0 ? pages.length - 1 : i],
      idx = pages.indexOf(active);
    const before = t < active.start + 0.83 && idx > 0,
      after = t > active.start + active.span - 0.83 && idx < pages.length - 1;
    const a = before ? pages[idx - 1] : active,
      b = after ? pages[idx + 1] : active;
    const u = a === b ? 0 : seg(t, b.start - 0.83, b.start + 0.83);
    return { a, b, k: E(0, 1, u), u };
  }
  function paint({ x, y, col, w, dx, dy }) {
    if (w < 0.1) return;
    if (Math.abs(dx) + Math.abs(dy) < 0.08) return dot(x, y, w * 0.5, col);
    c.lineWidth = w;
    c.strokeStyle = col;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + dx, y + dy);
    c.stroke();
  }
  // One camera serves the rail, the trees and the thread.
  function forestAt(t) {
    const { a, b, k } = sceneAt(t);
    const near = a.camera || b.camera ? [a, b] : [firstOak, firstOak];
    const [wx, wy, sx, sy, z] = mix(near[0].camera || near[1].camera, near[1].camera || near[0].camera, k);
    const tip =
      lerp(woods[0].root - 205, woods[0].root, E(firstOak.start - 0.67, firstOak.start + 0.26, t)) +
      (woods.length > 1 ? 438 * E(treesOnFilm[1].start - 0.67, treesOnFilm[1].start + 0.3, t) : 0) +
      max(0, woods.length - 2) * 438 * E(lastOak.start - 0.51, lastOak.start + 1, t);
    return { wy, sx, sy, z, tip, origin: wx + (t - firstOak.start) * 0.42 };
  }
  function railAt(t) {
    const { wy, sx, sy, z, tip, origin } = forestAt(t);
    const west = min(tip - 40, origin - (sx + 60) / z);
    return seq(samples + 1).map((j) => {
      const x = lerp(west, tip, j / samples);
      return [sx + (x - origin) * z, sy + (L.bank(x) - wy) * z];
    });
  }
  function growForest(t, a, b, k, alpha) {
    if (alpha <= 0.001) return;
    const { wy, sx, sy, z, origin } = forestAt(t);
    const color = blend(ink, paper, lerp(a.light ? 0 : 1, b.light ? 0 : 1, k));
    const phase = treesOnFilm.map((p) => E(p.start - 0.12, p.start + 1.8, t));
    layer(alpha, () => {
      c.translate(sx, sy);
      c.scale(z, z);
      c.translate(-origin, -wy);
      woods.forEach((tree, i) => {
        const stage =
          i < 2
            ? phase[i]
            : E(lastOak.start + 0.2 + 0.18 * (i - 2), lastOak.start + 1.74 + 0.17 * (i - 2), t);
        if (stage) L.drawDiagram(tree, 1.15 * stage, lerp(a.light ? 0 : 1, b.light ? 0 : 1, k), color);
      });
    });
  }
  function grove(t, amount, drawLine) {
    const [x, y, size, growth] = groveAt(t);
    layer(amount, () => {
      if (growth > 0) layer(E(0, 0.35, growth), () => plate(x, y, size));
    });
    // The line lies on the island and below the trees.
    drawLine?.();
    layer(amount, () => {
      const pioneers = min(5, positions.length);
      positions.forEach((p, i) => {
        const xx = (p.x - 465) * 1.11,
          yy = (p.y - 326) * 1.11;
        let pos = [x + xx, y + yy],
          height =
            (p.row.species === 'quick' ? 18 : 25 + 7 * p.row.size) * min(3.5, max(1, 25 / sqrt(seedCount)));
        const j = Math.round((i * pioneers) / seedCount);
        const early = j < pioneers && i === Math.floor((j * seedCount) / pioneers);
        if (early) {
          pos = mix([x + 66 * (j - (pioneers - 1) / 2), y - 10 * Math.abs(j - 2)], pos, growth);
          height =
            lerp([146, 208, 173, 226, 143][j], height, growth) * E(end.start - 4.42, end.start - 2.75, t);
        } else height *= E(end.start + 0.36 + (xx + 380) / 490, end.start + 1.18 + (xx + 380) / 490, t);
        if (height > 0.25) atlas.draw(c, p.row.stamp, ...pos, height, { shadow: false });
      });
    });
  }
  for (const p of pages) {
    p.line = seq(samples + 1).map((i) => p.route(i / samples));
    // Rows wait for the line to reach their height.
    if (p.byRow)
      for (const m of p.marks) {
        const j = p.line.findIndex(([, y]) => y >= m.y - (m.dy ? 14 : 0));
        m.cue = (j < 0 ? samples : j) / samples;
      }
  }
  const thread = createThread(
    pages,
    pages.map((p, i) => ({ start: i ? p.start - 0.83 : 0, end: p.start + (i ? (p === end ? 0.5 : 1.58) : 2) })),
    E,
  );
  // Marks keep their place in the queue. Extra marks grow from the line or return to it.
  const trips = pages.map((p, i) => {
    if (!i)
      return thread.plan(
        0,
        p.marks.map((m) => {
          const j = max(0, p.line.findIndex(([x]) => x >= m.x));
          m.cue = j / samples;
          return [{ ...m, y: p.line[j][1], w: 0, col: gold }, m];
        }),
      );
    const old = pages[i - 1];
    return thread.plan(
      i,
      seq(max(old.marks.length, p.marks.length)).map((j) => {
        const from = old.marks[j],
          to = p.marks[j];
        const seat = (line, col) => {
          const [x, y] = line[(j * 37) % (samples + 1)];
          return { x, y, col, w: 0, dx: 0, dy: 0 };
        };
        return [from || seat(old.line, to.col), to || { ...seat(p.line, from.col), cue: ((j * 37) % 241) / 241 }];
      }),
    );
  });
  // Change the light with a wave of printed color. The new sheet covers its own headline first.
  function wave(u, side, light, paintSheet) {
    const sweep = E(0.03, 0.94, u);
    const area = (lag) => {
      const far = side > 0 ? -500 : 2100;
      const front = seq(47).map((j) => {
        const y = -20 + j * 20.5;
        const x =
          lerp(-330, 1930, sweep) -
          lag * sin(PI * sweep) +
          118 * sin(y * 0.0062 + 2.6 * u + 0.5) +
          34 * sin(y * 0.017 - 3.1 * u);
        return [side > 0 ? x : 1600 - x, y];
      });
      return [...front, [far, 960], [far, -60]];
    };
    stroke(area(0), null, 0, light ? coral : '#75504b');
    stroke(area(34), null, 0, light ? gold : '#28564b');
    c.save();
    c.beginPath();
    for (const q of area(74)) c.lineTo(...q);
    c.closePath();
    c.clip();
    paintSheet();
    c.restore();
  }
  function backdrop({ a, b, k, u }, t) {
    if (a.light === b.light) {
      const drift = t - lerp(a.at, b.at, k);
      return L.terrain(
        lerp(a.skyTime, b.skyTime, k) + 0.042 * drift,
        { x: lerp(a.x, b.x, k) + 11 * drift, zoom: 1.65 },
        lerp(a.depth, b.depth, k),
        +!b.light,
      );
    }
    const side = b.side === 'right' ? -1 : 1;
    const sheet = (p, push) =>
      L.terrain(
        p.skyTime + 0.042 * (t - p.at),
        { x: p.x + 11 * (t - p.at) - side * push, zoom: 1.65 },
        p.depth,
        +!p.light,
      );
    sheet(a, 210 * k);
    wave(u, side, b.light, () => sheet(b, -210 * (1 - k)));
  }
  // Open and close the round page as an iris. The paper stays opaque.
  function iris({ a, b, k }, t) {
    const page = b.lens ? b : a.lens ? a : null;
    if (!page) return;
    const size = a.lens && b.lens ? 1 : b.lens ? 0.03 + 0.97 * E(0.05, 0.95, k) : 1 - 0.9 * E(0, 0.6, k);
    // The last iris closes on the young grove.
    const [x, y] = !b.lens && b === end ? mix([1097, 450], groveAt(t), E(0, 0.6, k)) : [1097, 450];
    const radii = a.lens && b.lens ? mix(a.lens, b.lens, k) : page.lens;
    layer(a.lens && b.lens ? 1 : b.lens ? E(0.02, 0.1, k) : 1 - E(0.5, 0.6, k), () =>
      radii.forEach((r, i) => dot(x, y, r * size, [green, ink, paper][i])),
    );
  }
  // Every exposure inside one frame shows the number for that frame.
  function draw(t, count = t) {
    t = Math.max(0, Math.min(duration, t));
    const scene = sceneAt(t),
      { a, b, k, u } = scene;
    c.setTransform(canvas.width / 1600, 0, 0, canvas.height / 900, 0, 0);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    backdrop(scene, t);
    const alphaA = 1 - E(0.07, 0.43, u),
      alphaB = E(0.57, 0.93, u);
    iris(scene, t);
    if (a !== b) layer(1 - E(0.05, 0.5, u), a.back);
    layer(a === b ? E(0, 1.45, t) : E(0.45, 0.95, u), b.back);
    growForest(t, a, b, k, lerp(+!!a.camera, +!!b.camera, k));
    const route = thread.at(t);
    const drawLine = () => {
      stroke(route.points, ink, route.weight + 4.2);
      stroke(route.points, gold, route.weight);
    };
    const closing = b === end,
      above = a.top || b.top;
    if (!above && !closing) drawLine();
    // A trip can finish after the page change, so ask the thread for the current leg.
    for (const trip of trips[route.i]) {
      if (t >= trip.land) paint(trip.q);
      else if (t <= trip.leave) paint(trip.p);
      else {
        const m = thread.place(trip, t);
        paint({ ...m, col: blend(trip.p.col, trip.q.col, E(0.2, 0.9, m.v)) });
      }
    }
    if (above && !closing) drawLine();
    if (closing || a.id === 'orbit' || b.id === 'orbit') {
      const has = (p) => (p === end || p.id === 'orbit' ? 1 : 0);
      grove(t, lerp(has(a), has(b), k), closing ? drawLine : null);
    }
    const marker = 1 - E(end.start + 0.8, end.start + 2.16, t);
    dot(...route.head, 16 * marker, ink);
    dot(...route.head, 12 * marker, gold);
    function titles(p, m, labels) {
      if (p.compact) {
        layer(m, () => {
          text(tally(p, count), 92, 145, paper, 119, 'left', 735, 498, -0.06);
          text(p.label, 97, 198, paper, 44);
        });
      } else headline(p, m, count);
      layer(labels, p.front);
    }
    if (a !== b) titles(a, alphaA, alphaA);
    // The first frame already shows the year. Later labels arrive with their marks.
    const opening = a === b && a === year;
    titles(
      b,
      a !== b ? alphaB : opening ? E(-0.35, 0.5, t) : 1,
      opening ? E(0.4, 1.2, t) : E(b.start + 0.55, b.start + 1.2, t),
    );
    flight(t, 0, 4.82, [340, 166], [1500, 164], 65, 8, gold);
    flight(t - island.start, 0.09, 3.55, [583, 229], [1705, 221], 104, 8, ink);
    if (firstOak) flight(t - firstOak.start, 1.15, 4.01, [948, 150], [1730, 180], 69, 8, ink);
    flight(t - end.start, 1.6, 4.95, [384, 291], [1577, 157], 126, 8, ink);
    c.drawImage(L.grain, 0, 0, 1600, 900);
  }
  // Pixels that the head crosses in one frame at 1920 px. The player uses it for motion blur.
  const speed = (t, frame) => {
    const [p, q] = [t - frame / 2, t + frame / 2].map((v) => thread.at(max(0, min(duration, v))).head);
    return 1.2 * Math.hypot(q[0] - p[0], q[1] - p[1]);
  };
  return {
    duration,
    pages: pages.map(({ id, title, value, label, sub, visual, start, span, at }) => ({
      id,
      title,
      value,
      label,
      sub,
      visual,
      start,
      span,
      at: +at.toFixed(2),
    })),
    draw,
    speed,
    head: (t) => thread.at(t).head,
  };
}
