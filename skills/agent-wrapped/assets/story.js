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
  const pages = [];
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
      add(x, y, col, w = 9, dx = 0, dy = 0) {
        this.marks.push({ x, y, col, w, dx, dy });
      },
    };
    pages.push(p);
    duration += span;
    return p;
  }
  function headline(p, opacity) {
    if (opacity <= 0) return;
    const col = p.light ? ink : paper,
      right = p.side === 'right',
      center = p.side === 'top';
    const x = (center ? 800 : right ? 1057 : 92) + (1 - opacity) * (right ? 36 : -36),
      y = (center ? 152 : 370) + 20 * (1 - opacity);
    layer(opacity, () => {
      if (center) {
        text(p.value, 785, y, col, 137, 'right', 755, 630, -0.067);
        text(p.label, 807, y - 12, col, 48, 'left', 610, 715, -0.044);
        if (p.sub) text(p.sub, 800, 209, jade, 30, 'center');
      } else {
        const size = p.value.length >= 7 ? 133 : p.value.length >= 5 ? 161 : 196;
        text(p.value, x, y, col, size, 'left', 745, right ? 461 : 520, -0.062);
        text(p.label, x + 6, y + 60, col, 50, 'left', 605, right ? 460 : 493, -0.049);
        if (p.sub) text(p.sub, x + 7, y - size * 0.835, col, 26, 'left', 730, right ? 431 : 535, 0.064);
      }
      p.front();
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
    (u) => [554 + 962 * u, baseline(554 + 962 * u)],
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
    (u) => polar(1050, 424, 370, PI + TAU * u).map((v, i) => (i ? 424 + (v - 424) * 0.58 : v)),
  );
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
      'Columns group session starts by weekday and hour. Gold marks the busiest hour.',
      false,
      'left',
      6.4,
      160,
      (u) => grid(peak, 6 - 6 * u),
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
  const days = page(
    'days',
    'Activity calendar',
    dates.length,
    dates.length === 1 ? 'active day' : 'active days',
    overlap ? overlap + ' WITH BOTH TOOLS' : String(d.year),
    'Each row represents a month. Each pair counts active sessions on that date.',
    true,
    'right',
    2.6,
    -120,
    line(193, 786, 942, 786),
  );
  days.depth = 240;
  const dayMax = max(1, ...dates.flatMap((r) => r[1]));
  const yDate = (m) => 122 + m * 56;
  dates.forEach(([s, values]) => {
    const x = 196 + 24 * (Number(s.slice(8)) - 1),
      y = yDate(Number(s.slice(5, 7)) - 1);
    values.forEach((v, k) => {
      if (v) days.add(x + k * 10, y - 2, k ? rust : navy, 7, 0, -39 * sqrt(v / dayMax));
    });
  });
  days.back = () =>
    months.forEach((m, i) => {
      const y = yDate(i);
      stroke(
        [
          [190, y],
          [938, y],
        ],
        '#887c6b',
        1,
      );
      text(m, 161, y, ink, 25, 'right');
    });
  days.front = () => {
    legend(true, 1076, 521);
    [1, 8, 15, 22, 29].forEach((n) => text(n, 198 + (n - 1) * 24, 831, ink, 24, 'center'));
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
      line(118, 702, 889, 702),
    );
    const blocks = bars.map((p, i) => ({
      x: 94 + 184 * (i % 4) + (i < 4 ? 100 : 0),
      y: i < 4 ? 445 : 680,
      sizes: p.sessions.map(
        (v) => v * min(290 / sum(bars[0].sessions), bars[4] ? 160 / sum(bars[4].sessions) : 1e4),
      ),
      n: sum(p.sessions),
    }));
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
      line(568, 658, 1492, 658),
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
      line(377, skill ? 120 : 760, 377, skill ? 760 : 120),
    );
    chart.depth = 253;
    const units = (n) => max(1, Math.round(n * min(1, 75 / items[0][1])));
    const pitch = min(27, 493 / units(items[0][1]));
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
      line(495, 732, 1500, 732),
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
    const path = (u) => [800 + (u - 0.5) * 1270, 690];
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
      line(110, 802, 1480, 802),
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
    const hist = page(
      'history',
      'Days with commits',
      gitDays.length,
      gitDays.length === 1 ? 'commit day' : 'commit days',
      num(commits) + (commits === 1 ? ' COMMIT' : ' COMMITS'),
      'Dots collect in date order. The strip shows the days with commits.',
      false,
      'left',
      12.2,
      179,
      line(615, 774, 1480, 774),
      3,
    );
    const count = sum(cells.map((k) => k.points.length)),
      side = ceil(sqrt(count)),
      pitch = min(43, 412 / side);
    for (let j = 0; j < count; j++) {
      const x = j % side,
        y = Math.floor(j / side);
      hist.add(
        1050 + pitch * (x - y),
        390 + pitch * 0.64 * (x + y - side + 1),
        j % 3 ? sky : jade,
        pitch * 0.83,
      );
    }
    hist.front = () => {
      const start = Date.UTC(d.year, 0, 1),
        len = Date.UTC(d.year + 1, 0, 1) - start;
      gitDays.forEach(([day]) => {
        const x = 615 + (865 * (Date.parse(day) - start)) / len;
        stroke(
          [
            [x, 752],
            [x, 693],
          ],
          gold,
          2.2,
        );
      });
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
      line(700, 742, 1451, 742),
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
      'Each line joins one file across two rankings by editing sessions.',
      false,
      'left',
      11.3,
      170,
      line(843, 671, 843, 219),
      4,
    );
    const order = pairs.slice().sort((a, b) => b[1] - a[1]),
      rank = (i) => (pairs.length === 1 ? 450 : 222 + (445 * i) / (pairs.length - 1));
    shared.back = () => {
      dot(1095, 450, 380, green);
      dot(1095, 450, 347, ink);
      dot(1095, 450, 330, paper);
    };
    pairs.forEach((v, i) =>
      shared.add(871, rank(i), i % 2 ? rust : navy, 2.6, 447, rank(order.indexOf(v)) - rank(i)),
    );
    shared.front = () => {
      text('Codex', 872, 186, navy, 29);
      text('Claude Code', 1320, 186, rust, 29, 'right');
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
    annual.back = () => {
      dot(1098, 450, 390, green);
      dot(1098, 450, 352, ink);
      dot(1098, 450, 334, paper);
    };
    pr.months.forEach((n, m) => {
      for (let j = 0; j < min(42, n); j++) {
        const a = (TAU * (m + 0.06 + (0.88 * (j % 21)) / max(1, min(n, 21) - 1))) / 12 - PI / 2;
        annual.add(
          ...polar(1098, 450, 227 + 21 * Math.floor(j / 21), a),
          [navy, green, rust][m % 3],
          3,
          17 * cos(a),
          17 * sin(a),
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
    line(112, 660, 856, 660),
    5.5,
  );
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
  function paint(x, y, col, w, dx, dy) {
    if (w < 0.1) return;
    if (Math.abs(dx) + Math.abs(dy) < 0.08) return dot(x, y, w * 0.5, col);
    c.lineWidth = w;
    c.strokeStyle = col;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + dx, y + dy);
    c.stroke();
  }
  function growForest(t, a, b, k, alpha) {
    if (alpha <= 0.001) return;
    const view = mix(a.camera || b.camera, b.camera || a.camera, k);
    const [wx, wy, sx, sy, z] = view;
    const color = blend(ink, paper, lerp(a.light ? 0 : 1, b.light ? 0 : 1, k));
    const phase = treesOnFilm.map((p) => E(p.start - 0.12, p.start + 1.8, t));
    const tip =
      lerp(woods[0].root - 205, woods[0].root, E(firstOak.start - 0.67, firstOak.start + 0.26, t)) +
      (woods.length > 1 ? 438 * E(treesOnFilm[1].start - 0.67, treesOnFilm[1].start + 0.3, t) : 0) +
      max(0, woods.length - 2) * 438 * E(lastOak.start - 0.51, lastOak.start + 1, t);
    const origin = wx + (t - firstOak.start) * 0.42;
    layer(alpha, () => {
      c.translate(sx, sy);
      c.scale(z, z);
      c.translate(-origin, -wy);
      const rail = seq(181).map((j) => {
        const x = tip - 2700 * (1 - j / 180);
        return [x, L.bank(x)];
      });
      stroke(rail, color, 4 / z);
      woods.forEach((tree, i) => {
        const stage =
          i < 2
            ? phase[i]
            : E(lastOak.start + 0.2 + 0.18 * (i - 2), lastOak.start + 1.74 + 0.17 * (i - 2), t);
        if (stage) L.drawDiagram(tree, 1.15 * stage, lerp(a.light ? 0 : 1, b.light ? 0 : 1, k), color);
      });
    });
    return [sx + (tip - origin) * z, sy + (L.bank(tip) - wy) * z];
  }
  function grove(t, amount) {
    const growth = E(end.start - 0.72, end.start + 1.48, t);
    const x = lerp(1098, 511, growth),
      y = lerp(513, 448, growth);
    layer(amount, () => {
      if (growth > 0) layer(growth, () => plate(x, y, 0.35 + 0.76 * growth));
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
  function draw(t) {
    t = Math.max(0, Math.min(duration, t));
    const { a, b, k, u } = sceneAt(t),
      start = E(0, 1.45, t);
    const time = lerp(a.skyTime, b.skyTime, k) + 0.042 * (t - lerp(a.at, b.at, k));
    const field = lerp(a.x, b.x, k) + 11 * (t - lerp(a.at, b.at, k));
    const dark = lerp(a.light ? 0 : 1, b.light ? 0 : 1, k);
    c.setTransform(canvas.width / 1600, 0, 0, canvas.height / 900, 0, 0);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    L.terrain(time, { x: field, zoom: 1.65 }, lerp(a.depth, b.depth, k), dark);
    const alphaA = 1 - E(0.07, 0.43, u),
      alphaB = E(0.57, 0.93, u);
    layer((1 - k) * start, a.back);
    layer(k, b.back);
    const treeAlpha = lerp(+!!a.camera, +!!b.camera, k);
    const tip = growForest(t, a, b, k, treeAlpha);
    const age = (p) => 0.28 + 0.72 * E(p.start + 0.44, p.start + p.span - 0.83, t);
    const route = (v) => mix(a.route(v), b.route(v), k);
    const head = lerp(age(a), age(b), k);
    const target = tip ? mix(route(head), tip, treeAlpha) : route(head);
    const weight = (1 - treeAlpha) * (1 - E(end.start + 0.28, end.start + 2.15, t));
    if (weight > 0.002) {
      const path = seq(76).map((i) => route((head * i) / 75));
      path.push(target);
      stroke(path, ink, 8.5 * weight);
      stroke(path, gold, 4.4 * weight);
    }
    const marks = a.marks,
      next = b.marks,
      n = max(marks.length, next.length);
    const base = tip || target;
    for (let i = 0; i < n; i++) {
      const m = marks[i],
        q = next[i];
      if (!m && !q) continue;
      const s = m || { x: base[0], y: base[1], w: 0, col: q.col, dx: 0, dy: 0 };
      const e = q || { x: base[0], y: base[1], w: 0, col: s.col, dx: 0, dy: 0 };
      const mixBy = a === b ? 0 : E((0.12 * (i % 43)) / 43, 0.88 + (0.12 * (i % 43)) / 43, u);
      let x = lerp(s.x, e.x, mixBy),
        y = lerp(s.y, e.y, mixBy) - sin(PI * mixBy) * (31 + 25 * sin(i * 2.4));
      if (t < 1.45) {
        x = lerp(target[0], x, start);
        y = lerp(target[1], y, start);
      }
      paint(
        x,
        y,
        blend(s.col, e.col, mixBy),
        lerp(s.w, e.w, mixBy) * start,
        lerp(s.dx, e.dx, mixBy),
        lerp(s.dy, e.dy, mixBy),
      );
    }
    if (a === end || b === end || a.id === 'orbit' || b.id === 'orbit') {
      const has = (p) => (p === end || p.id === 'orbit' ? 1 : 0);
      grove(t, lerp(has(a), has(b), k));
    }
    const marker = 1 - E(end.start + 0.8, end.start + 2.16, t);
    dot(...target, 16 * marker, ink);
    dot(...target, 12 * marker, gold);
    function titles(p, m) {
      if (p.compact) {
        layer(m, () => {
          text(p.value, 92, 145, paper, 119, 'left', 735, 498, -0.06);
          text(p.label, 97, 198, paper, 44);
          p.front();
        });
      } else headline(p, m);
    }
    titles(a, alphaA * E(0.05, 0.76, t));
    titles(b, alphaB);
    flight(t, 0, 4.82, [340, 166], [1500, 164], 65, 8, gold);
    flight(t - island.start, 0.09, 3.55, [583, 229], [1705, 221], 104, 8, ink);
    if (firstOak) flight(t - firstOak.start, 1.15, 4.01, [948, 150], [1730, 180], 69, 8, ink);
    flight(t - end.start, 1.6, 4.95, [384, 291], [1577, 157], 126, 8, ink);
    c.drawImage(L.grain, 0, 0, 1600, 900);
  }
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
  };
}
