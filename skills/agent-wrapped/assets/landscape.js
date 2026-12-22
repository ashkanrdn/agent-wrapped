// Deterministic drawing primitives. All geometry uses a 1600 by 900 design plane.
function landscape(ctx, trees) {
  const { sin, cos, hypot } = Math;
  const W = 1600,
    H = 900,
    seq = (n) => Array.from({ length: n }, (_, i) => i);
  const plots = [{ rows: trees }];
  const { paper, ink, gold, coral, pink, blue, green, night } = palette;
  const mixPoint = ([x, y], [u, v], k) => [lerp(x, u, k), lerp(y, v, k)];
  const bank = (x) => 448 + 10 * sin(x * 0.009 - 0.6) + 6 * sin(x * 0.004);
  // Tree size and density are illustrative. Species proportions come from the report.
  const specimens = trees.map((t, i) => ({
    species: t.species,
    sizeClass: (i * 7) % 5,
    density: ['sparse', 'medium', 'dense'][i % 3],
  }));
  const stamps = [],
    keys = new Map();
  for (const [i, s] of specimens.entries()) {
    const key = [s.species, s.sizeClass, s.density].join('/');
    if (!keys.has(key)) {
      keys.set(key, stamps.length);
      stamps.push({ ...s, seed: key });
    }
    Object.assign(trees[i], { stamp: keys.get(key), i, species: s.species, size: s.sizeClass });
  }
  const atlas = createTreeAtlas(stamps);
  function coast(a) {
    return 1 + 0.084 * Math.sin(3 * a - 0.7) + 0.05 * Math.sin(a * 5 + 1.6) + 0.035 * Math.cos(9 * a + 0.8);
  }
  const shore = seq(100).map((i) => {
    const a = (TAU * i) / 100;
    return { x: 312 * coast(a) * Math.cos(a), y: 245 * coast(a) * Math.sin(a) };
  });
  const relief = buildIslandContours(shore);
  // Compress the decorative slopes to fit. Tree positions stay on the plateau.
  const project = (x, y, z = 0) => {
    const depth = -z / relief.depth;
    return { x: 465 + x * (1 - 0.23 * depth), y: 326 + 0.72 * y * (1 - 0.28 * depth) - z * 0.43 };
  };
  const rand = seededRandom('garden-on-paper');
  const positions = plots
    .flatMap((x) => x.rows)
    .map((row, i) => {
      const a = i * 2.3999632297,
        radius = Math.sqrt((i + 0.5) / trees.length) * coast(a) * 0.97;
      const { x, y } = project(312 * radius * Math.cos(a), 245 * radius * Math.sin(a));
      return { x: x + (rand() - 0.5) * 6, y: y + (rand() - 0.5) * 5, row };
    })
    .sort((a, b) => a.y - b.y);
  const rgb = (col) => [1, 3, 5].map((i) => parseInt(col.slice(i, i + 2), 16));
  const blend = (a, b, f) => {
    if (f <= 0) return a;
    if (f >= 1) return b;
    const end = rgb(b);
    return (
      'rgb(' +
      rgb(a)
        .map((v, i) => Math.round(lerp(v, end[i], f)))
        .join(',') +
      ')'
    );
  };
  function layer(alpha, draw) {
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha *= Math.min(1, alpha);
    draw();
    ctx.restore();
  }
  function dot(x, y, r, fill) {
    if (r <= 0) return;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function stroke(points, color, width, fill) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (let j = 1; j < points.length; j++) ctx.lineTo(...points[j]);
    if (fill) {
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (width) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    }
  }
  function lettering(s, x, y, px, weight, color, spacing = -0.05, align = 'left') {
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.font = weight + ' ' + px + 'px "Garden Sans",sans-serif';
    ctx.letterSpacing = spacing * px + 'px';
    ctx.fillText(s, x, y);
    const m = ctx.measureText(s);
    return [
      x - m.actualBoundingBoxLeft,
      y - m.actualBoundingBoxAscent,
      x + m.actualBoundingBoxRight,
      y + m.actualBoundingBoxDescent,
    ];
  }
  // A fixed paper grain and separate ink screens attached to the moving objects.
  const randInk = seededRandom('print-paper');
  function texture(w, h, pixel) {
    const tex = canvas(w, h),
      c = tex.getContext('2d'),
      im = c.createImageData(w, h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        pixel(im.data, i, x, y, randInk());
      }
    c.putImageData(im, 0, 0);
    return tex;
  }
  const grain = texture(1920, 1080, (a, i, x, y, u) => {
    a[i] = a[i + 1] = a[i + 2] = u < 0.53 ? 11 : 255;
    a[i + 3] = randInk() * 32 + (u < 0.008 ? 38 : 0);
  });
  function spray(col) {
    const [r, g, b] = rgb(col);
    return texture(2048, 176, (a, i, x, y, u) => {
      const w = (1 - y / 176) ** 3;
      if (u < w) {
        a[i] = r;
        a[i + 1] = g;
        a[i + 2] = b;
        a[i + 3] = 230;
      }
    });
  }
  const screens = [ink, green, coral, gold, paper, blue].map(spray);
  function disc(a, b) {
    const A = rgb(a),
      B = rgb(b);
    return texture(1024, 1024, (p, i, x, y, u) => {
      const a = Math.atan2(y - 512, x - 512);
      const radius = 449 + 30 * Math.sin(a * 3 + 0.5) + 18 * Math.cos(a * 5) + 12 * Math.sin(7 * a);
      if ((x - 512) ** 2 + (y - 512) ** 2 > radius ** 2) return;
      const col = u < (y / 1024) ** 3 * 1.23 ? B : A;
      p[i] = col[0];
      p[i + 1] = col[1];
      p[i + 2] = col[2];
      p[i + 3] = 255;
    });
  }
  const sun = disc(coral, gold);
  const layers = seq(4).map((i) => weather.createCloud('print-cloud-' + i, { layers: 4, extrusion: 12 }));
  function cloud(i, x, y, z, t, alpha) {
    if (alpha <= 0) return;
    // The original generated plate outlines, projected in the print palette.
    const palette = [pink, coral, gold, paper];
    layer(alpha, () => {
      for (const [j, p] of layers[i].plates.entries()) {
        const view = { x, y, scale: z, yaw: -0.36 + 0.055 * Math.sin(0.72 * t + i) };
        const points = p.outline.map((v) => {
          const a = weather.projectPoint(
            { x: v.x * p.size + p.x, y: v.y * p.size + p.y, z: p.z - 180 + Math.sin(p.phase + t) * 1.2 },
            view,
          );
          return [a.x, a.y];
        });
        stroke(points, palette[j], 0, palette[j]);
        stroke(
          points.map(([a, b]) => [a, b - z * 1.45]),
          paper,
          1.1,
          paper,
        );
      }
    });
  }
  // Simulate the live Garden flock once. Seeking never consumes another random value.
  const flock = createGardenFlock({ maxBirds: 10, trailLength: 4 });
  const flockCtx = canvas(2, 2).getContext('2d'),
    parents = [
      {
        id: 'grove',
        x: 0,
        y: 0,
        width: 78,
        height: 5,
        agents: seq(8).map((id) => ({ id: 'swallow-' + id })),
      },
    ];
  function flockFrames() {
    const result = [];
    for (let i = 0; i <= 24 * 30; i++) {
      flock.draw(flockCtx, parents, (i * 1000) / 30, { trails: false });
      if (i >= 60) result.push(flock.state().map((b) => [b.screen.x, b.screen.y]));
    }
    return result;
  }
  const birds = flockFrames();
  function flight(t, at, end, start, finish, arch, scale, col) {
    if (t < at || t > end) return;
    const m = seg(t, at, end),
      n = t * 30,
      j = Math.min(birds.length - 2, Math.floor(n));
    const x = lerp(start[0], finish[0], m),
      y = lerp(start[1], finish[1], m) - arch * Math.sin(Math.PI * m);
    layer(E(0, 0.12, m) * (1 - E(0.86, 1, m)), () => {
      for (const [k, v] of birds[j].entries()) {
        const [bx, by] = v.map((p, i) => lerp(p, birds[j + 1][k][i], n - j));
        const length = scale * (0.65 + 0.4 * Math.sin(k * 5.4) ** 2),
          flap = Math.sin(14 * t + k * 1.72);
        ctx.save();
        ctx.translate(x + bx * 1.06 - k * 12, y + by * 0.96);
        ctx.rotate(
          Math.atan2(finish[1] - start[1] - arch * Math.PI * Math.cos(Math.PI * m), finish[0] - start[0]),
        );
        ctx.scale(length, length);
        stroke(
          [
            [1.45, 0],
            [-1, -0.8 - 0.42 * flap],
            [-0.45, 0],
            [-1, 0.8 + 0.42 * flap],
          ],
          col,
          0,
          col,
        );
        ctx.restore();
      }
    });
  }
  function current(t, travel, wide, drop) {
    const x0 = travel * 0.74 + 75 * sin(t * 0.47);
    const colors = ['#263636', '#214642', '#275558', '#214657', '#2e5269', '#385e78'];
    const shore = (x, k) => {
      const h = x + x0 + 96 * k;
      const phase = 0.00385 * h - 0.34 * t + 0.38 * sin(0.006 * h - 0.28 * t);
      return (
        614 +
        95 * k +
        68 * drop -
        70 * wide +
        157 * sin(phase) +
        62 * cos(0.0066 * h + 0.4 * t + 0.63 * k) +
        36 * sin(0.0034 * h + 0.72 * t - 0.35 * k) -
        202 * Math.exp(-(((x - 1310 + 170 * sin(0.54 * t)) / 420) ** 2))
      );
    };
    const ribbon = (k) =>
      seq(118).map((i) => {
        const x = i * 16 - 112;
        return [x, shore(x, k)];
      });
    for (let i = 0; i < colors.length; i++) {
      const k = i * 0.78,
        pts = ribbon(k);
      const inked = [...pts, [W + 150, H + 600], [-150, H + 600]];
      stroke(inked, colors[i], 0, colors[i]);
      ctx.save();
      ctx.clip();
      // Spray rides the boundary, following the same wave as the fields of color.
      const screen = screens[[1, 0, 1, 5, 0, 5][i]];
      ctx.globalAlpha *= 0.47;
      for (let j = 5; j < 110; j++) {
        const [x, y] = pts[j],
          dy = pts[j + 1][1] - y;
        ctx.save();
        ctx.translate(x, y);
        ctx.transform(1, dy / 16, 0, 1, 0, 0);
        ctx.drawImage(screen, j * 16, 0, 16, 176, 0, -1, 16.4, 102);
        ctx.restore();
      }
      ctx.restore();
    }
    for (let i = 0; i < 25; i++) {
      const points = ribbon(-2.4 + i * 0.096);
      layer(0.035 + i * 0.004, () => stroke(points, '#aec2a2', 1.24));
    }
    // Wisps high above the trees run in the opposite direction.
    const sky = seq(112).map((i) => {
      const x = i * 16 - 80,
        u = x - 0.46 * x0;
      return [
        x,
        65 +
          84 * sin(0.0043 * u + 0.72 * t) +
          45 * cos(0.006 * u + 0.33 * t) +
          21 * sin(0.011 * u + 0.25 * t),
      ];
    });
    for (let j = 0; j < 3; j++) {
      const line = sky.map(([x, y]) => [x, y - j * 67 + 22 * sin(x * 0.006 + j * 1.43 - t * 0.32)]);
      stroke([...line, [1712, -340], [-80, -340]], null, 0, ['#3a3031', '#543d40', '#75504b'][j]);
    }
  }
  function terrain(t, cam, depth = 0, lightChange) {
    const turn = lightChange ?? E(3.85, 5.72, t),
      wide = E(7.86, 10.8, t),
      drop = E(12.49, 15.5, t),
      rise = E(17.54, 20.46, t);
    const horizon = depth + 660 - 539 * turn - 202 * wide - 156 * drop + 943 * rise;
    const travel = cam.x * 0.63 + 24 * Math.sin(t * 0.43);
    ctx.fillStyle = blend(paper, '#f3c1a5', turn * (1 - wide));
    ctx.fillRect(0, 0, W, H);
    const x = 1225 - 0.72 * cam.x - 37 * Math.sin(t * 0.61) - 184 * rise;
    const y = 295 + depth * 0.22 - 291 * turn + 85 * wide - 250 * drop + 466 * rise;
    const radius = 306 + 60 * (cam.zoom - 2) + 147 * rise;
    {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(0.24 * Math.sin(0.61 * t));
      ctx.scale(1.28, 1.15);
      ctx.drawImage(sun, -radius, -radius, 2 * radius, 2 * radius);
      ctx.restore();
    }
    cloud(0, 1530 - travel * 1.5 - 16 * t, 167 - turn * 110, 1.48, t, 0.86);
    cloud(1, 754 - travel - 20 * t, 550 - 440 * turn, 1.15, t, 0.9);
    cloud(2, 2380 - travel - 18 * t, 209 - turn * 71, 1.85, t, 0.84);
    function ridge(index, y0, amp, freq, color, screen, drift) {
      const line = seq(111).map((i) => {
        const x = -80 + i * 16,
          u = x + travel * drift + index * 330;
        return [
          x,
          y0 +
            amp *
              (0.78 * Math.sin(u * freq + 0.17 * t) +
                0.22 * Math.sin(0.011 * u - index) +
                0.11 * Math.cos(u * 0.017)),
        ];
      });
      stroke([...line, [W + 80, H + 50], [-80, H + 50]], color, 0, color);
      ctx.save();
      ctx.clip();
      const dx = travel * 0.21;
      ctx.drawImage(screens[screen], -210 - dx, y0 - amp * 0.74, 2080, 136);
      ctx.restore();
      return line;
    }
    ridge(0, horizon - 60, 49, 0.0041, pink, 2, 0.56);
    ridge(1, horizon - 21, 70, 0.0033, coral, 3, 0.72);
    ridge(2, horizon + 28, 48, 0.0052, green, 0, 0.92);
    const coastLine = ridge(3, horizon + 92, 49, 0.0042, blend(blue, night, turn), 0, 1.05);
    const deep = horizon + 239 - 270 * turn + 88 * wide;
    const second = ridge(4, deep, 45, 0.0028, blend(green, ink, turn), 5, 1.44);
    // A distant island, seen edge-on. Follow its contour as it goes under the rail.
    for (let i = 0; i < 19; i++) {
      const pts = (i > 4 ? second : coastLine).map(([u, v]) => [
        u,
        v + 9 + i * (i > 4 ? 24 : 12) + Math.sin(i * 0.4 + u / 257 + t * 0.25) * i * 1.7,
      ]);
      layer((i > 4 ? 0.13 : 0.21) * (1 - 0.74 * wide * (1 - rise)), () => stroke(pts, paper, 1.12));
    }
    if (turn > 0) {
      layer(turn, () => {
        const edge = lerp(-204, 1120, E(17.75, 20.08, t));
        const silhouette = seq(101).map((i) => [
          i * 16,
          edge + 104 * Math.cos(i * 0.045 - t * 0.57) + 36 * Math.sin(i * 0.124 + t * 0.6),
        ]);
        stroke([...silhouette, [W, 1300], [0, 1300]], ink, 0, ink);
        ctx.clip();
        current(t, travel, wide, drop);
      });
    }
  }
  const reliefMap = canvas(1650, 1300),
    g = reliefMap.getContext('2d');
  g.translate(825, 650);
  g.scale(1.8, 1.8);
  const local = (x, y, z) => {
    const p = project(x, y, z);
    return { x: p.x - 465, y: p.y - 326 };
  };
  drawIslandContours(g, relief, local, { theme: OBSERVATORY });
  g.beginPath();
  for (const u of shore) {
    const p = local(u.x, u.y, 0);
    g.lineTo(p.x, p.y);
  }
  g.closePath();
  g.fillStyle = '#c1be7d';
  g.fill();
  g.clip();
  g.drawImage(screens[1], -360, -214, 720, 150);
  g.strokeStyle = '#254f45';
  g.lineWidth = 3;
  g.stroke();
  function connect(p, a, b, c, d, width, lo, end, leaf, angle = 0, junction = false) {
    const steps = leaf ? 10 : 24;
    const pts = seq(steps + 1).map((j) => {
      const t = j / steps;
      const ab = mixPoint(a, b, t),
        bc = mixPoint(b, c, t),
        cd = mixPoint(c, d, t);
      return mixPoint(mixPoint(ab, bc, t), mixPoint(bc, cd, t), t);
    });
    if (leaf) {
      leaf.x = d[0];
      leaf.y = d[1];
    }
    p.lines.push({ pts, width, lo, end, sole: !!leaf, leaf, angle, junction });
  }
  function planDiagram(p, i) {
    p.lines = [];
    const tips = [];
    const n = p.branches.length;
    const W = 204,
      H = 248;
    const origin = bank(p.root);
    const xy = (x, y) => [p.root + x, origin + p.sign * y];
    const root = xy(0, 0);
    function line(from, to, c1, c2, width, lo, end, leaf, junction = false) {
      connect(p, from, c1, c2, to, width, lo, end, leaf, 0, junction);
    }
    if (n === 1) {
      line(root, xy(0, H), xy(0, H / 2), xy(0, H * 0.8), 2, 0, 1, p.branches[0]);
      return;
    }
    // The wide central section forks before the shorter fans at its perimeter.
    const first = xy(0, H * 0.155);
    line(root, first, root, first, 2.75, 0, 0.16, null, true);
    const lobes = Math.min(n, 7),
      angle = n < 20 ? 1.16 : 1.69;

    const polar = (u, r) => {
      const a = angle * u,
        edge = 1 - 0.085 * cos(u * 6.28 + 0.96) + 0.045 * sin(u * 10);
      return xy(W * r * sin(a), H * (0.348 + r * (edge * 0.652 * cos(a) - 0.035 * u)));
    };
    const boughs = [];
    const hub = xy(0, H * 0.31);
    if (lobes >= 5) {
      line(first, hub, first, hub, 2.4, 0.16, 0.26, null, true);
      for (const sign of [-1, 1]) {
        const end = xy(W * sign * 0.27, H * 0.295);
        line(
          first,
          end,
          xy(sign * W * 0.045, H * 0.248),
          xy(sign * W * 0.16, H * 0.271),
          2.35,
          0.16,
          0.298,
          null,
          lobes > 5,
        );
        boughs.push(end);
      }
    }
    const bin = (start, end, i, k) => start + Math.round(((end - start) * i) / k);
    for (let m = 0; m < lobes; m++) {
      const mid = ((m + 0.5) * 2) / lobes - 1;
      const lo = bin(0, n, m, lobes),
        hi = bin(0, n, m + 1, lobes);
      const split = polar(mid, 0.515);
      const delay = (0.29 * m) / lobes,
        at = 0.411 + delay;
      if (lobes >= 5) {
        const side = Math.abs(mid) > 0.45;
        const anchor = side ? boughs[mid < 0 ? 0 : 1] : hub;
        const [x, y] = anchor;
        line(
          anchor,
          split,
          side ? [lerp(x, split[0], 0.52), y + p.sign * H * 0.028] : [x, lerp(y, split[1], 0.6)],
          mixPoint(anchor, split, 0.69),
          1.76,
          side ? 0.298 : 0.26,
          at,
          null,
          true,
        );
      } else {
        line(
          first,
          split,
          xy(0, H * 0.33),
          mixPoint(xy((split[0] - p.root) * 0.74, H * 0.34), split, 0.31),
          1.85,
          0.16,
          at,
          null,
          true,
        );
      }
      const bundles = Math.ceil((hi - lo) / 5);
      for (let k = 0; k < bundles; k++) {
        const start = bin(lo, hi, k, bundles),
          stop = bin(lo, hi, k + 1, bundles);
        const u = ((m + (k + 0.5) / bundles) * 2) / lobes - 1;
        const q = ((k + 0.5) / bundles) * 2 - 1;
        const radius = 1 - 0.14 * q * q;
        const join = polar(u, n > 50 ? 0.641 + 0.055 * (1 - q * q) : 0.805);
        const turn = polar(mid, 0.58);
        const gate = 0.562 + delay + (0.029 * k) / bundles;
        line(split, join, turn, mixPoint(join, split, 0.23), 1.34, at, gate, null, false);
        for (let z = start; z < stop; z++) {
          const f = ((z - start + 0.5) / (stop - start)) * 2 - 1;
          const leaf = p.branches[z];
          const t = u + f / (lobes * bundles);
          const tr =
            radius +
            0.048 -
            (n > 50 ? 0.104 : 0.07) * Math.abs(f) -
            ((z - start) % 2 === 0 && n > 50 ? 0.116 : 0);
          const tip = polar(t, tr);
          tips.push({ join, tip, gate, leaf, rank: z });
        }
      }
    }
    // Keep a paper gap between all endpoints, including adjacent groups.
    const spacing = 2 * (radiusFor(n) + 1.15) + 2.9;
    for (let round = 0; round < 24; round++) {
      let moved = false;
      for (let j = 0; j < tips.length; j++) {
        const a = tips[j].tip;
        for (let k = 0; k < j; k++) {
          const b = tips[k].tip,
            x = a[0] - b[0],
            y = a[1] - b[1];
          if (Math.abs(x) >= spacing || Math.abs(y) >= spacing) continue;
          const d = hypot(x, y);
          if (!d || d >= spacing - 0.001) continue;
          const push = ((spacing - d) * 0.51) / d;
          a[0] += x * push;
          a[1] += y * push;
          b[0] -= x * push;
          b[1] -= y * push;
          moved = true;
        }
      }
      if (!moved) break;
    }
    // Reveal a day's tips together, once all their junctions exist.
    const days = new Map();
    for (const { gate, leaf, rank } of tips) {
      const ready = Math.max(days.get(leaf.first)?.ready ?? 0, gate);
      days.set(leaf.first, { ready, finish: 0.752 + 0.359 * (rank / n) });
    }
    for (const { join, tip, leaf } of tips) {
      const { ready, finish } = days.get(leaf.first);
      line(join, tip, mixPoint(join, tip, 0.24), mixPoint(join, tip, 0.74), 1.07, ready, finish, leaf);
    }
  }
  const radiusFor = (n) => (n > 90 ? 3.92 : n > 50 ? 4.36 : n > 1 ? 5.15 : 8.5);
  function drawDiagram(p, growth, dark, base) {
    const n = p.branches.length;
    const r = radiusFor(n) + (n > 50 ? 0.48 * dark : 0);
    const marks = [];
    for (const { pts, lo, end, width, leaf, junction } of p.lines) {
      const f = seg(growth, lo, end);
      if (!f) continue;
      const stop = (pts.length - 1) * f;
      ctx.beginPath();
      ctx.moveTo(...pts[0]);
      let head = pts[0];
      for (let k = 1; k <= Math.ceil(stop); k++) {
        head = mixPoint(pts[k - 1], pts[k], Math.min(1, stop - k + 1));
        ctx.lineTo(...head);
      }
      ctx.strokeStyle = base;
      ctx.lineWidth = width;
      ctx.stroke();
      if (leaf || junction) marks.push({ leaf, head, k: E(0.62, 1, f) });
    }
    const white = blend(paper, ink, dark);
    for (const { leaf, head, k } of marks) {
      if (!k) continue;
      if (!leaf) {
        dot(...head, 4.78 * k, base);
        dot(...head, 2.85 * k, white);
        continue;
      }
      const c =
        leaf.color === blue
          ? blend('#244d78', '#8ac6d0', dark)
          : leaf.color === coral
            ? blend('#d94c3d', '#ff9475', dark)
            : gold;
      dot(...head, (r + 1.15) * k, leaf.color === blue ? white : ink);
      dot(...head, r * k, c);
    }
  }

  return {
    positions,
    atlas,
    reliefMap,
    grain,
    bank,
    coast,
    planDiagram,
    drawDiagram,
    terrain,
    flight,
    layer,
    stroke,
    dot,
    lettering,
    blend,
  };
}
