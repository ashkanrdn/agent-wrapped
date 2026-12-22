// One line runs through the whole film. Every page owns a route that carries data. A bridge joins
// each route to the next. The head draws while the tail lets go, so the line is never cut.
// Times are absolute, so any frame can be drawn alone and in any order.
function createThread(pages, legs, ease) {
  const mix = (p, q, k) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
  const gap = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]);
  const lengths = (pts) => {
    const out = [0];
    for (let j = 1; j < pts.length; j++) out.push(out[j - 1] + gap(pts[j - 1], pts[j]));
    return out;
  };
  const heading = (p, q) => {
    const d = gap(p, q) || 1;
    return [(q[0] - p[0]) / d, (q[1] - p[1]) / d];
  };
  // Leave along the old route and arrive along the new one. Stay inside the picture.
  function bridge(from, to) {
    const a = from.at(-1),
      b = to[0],
      n = from.length;
    const out = heading(from[n - 5], a),
      into = heading(b, to[4]);
    const pull = Math.max(70, Math.min(430, gap(a, b) * 0.62));
    const inside = ([x, y]) => [Math.max(30, Math.min(1570, x)), Math.max(30, Math.min(870, y))];
    const c = inside([a[0] + out[0] * pull, a[1] + out[1] * pull]),
      d = inside([b[0] - into[0] * pull, b[1] - into[1] * pull]);
    return Array.from({ length: 61 }, (_, i) => {
      const u = i / 60,
        ab = mix(a, c, u),
        bc = mix(c, d, u),
        cd = mix(d, b, u);
      return mix(mix(ab, bc, u), mix(bc, cd, u), u);
    });
  }
  const track = pages.map((page, i) => {
    const old = i && !page.morph ? pages[i - 1].line : null;
    const link = old ? bridge(old, page.line) : [page.line[0]];
    const points = [...(old ?? []), ...link, ...page.line];
    const sums = lengths(points);
    const from = old ? sums[old.length - 1] : 0,
      landing = sums[(old?.length ?? 0) + link.length - 1];
    return { ...legs[i], link, points, sums, from, landing, total: sums.at(-1), first: points.length - page.line.length };
  });
  const locate = (sums, d) => {
    let lo = 0,
      hi = sums.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (sums[mid] <= d) lo = mid;
      else hi = mid;
    }
    return [lo, Math.max(0, Math.min(1, (d - sums[lo]) / (sums[hi] - sums[lo] || 1)))];
  };
  function slice({ points, sums }, a, b) {
    const [i, u] = locate(sums, a),
      [j, v] = locate(sums, b);
    const end = mix(points[j], points[j + 1], v);
    return [mix(points[i], points[i + 1], u), ...points.slice(i + 1, j + 1), end];
  }
  function at(t) {
    let i = 0;
    while (i + 1 < track.length && track[i + 1].start <= t) i++;
    const leg = track[i],
      page = pages[i],
      k = ease(leg.start, leg.end, t);
    const route = page.lineAt?.(t) ?? page.line;
    const weight = i ? (pages[i - 1].weight ?? 5) + ((page.weight ?? 5) - (pages[i - 1].weight ?? 5)) * k : page.weight ?? 5;
    if (page.morph) {
      const before = pages[i - 1].lineAt?.(t) ?? pages[i - 1].line;
      const points = k === 1 ? route : route.map((p, j) => mix(before[j], p, k));
      return { points, head: points.at(-1), weight, i, k };
    }
    if (k === 1) return { points: route, head: route.at(-1), weight, i, k };
    const head = leg.from + (leg.total - leg.from) * k;
    const release = ease(leg.start + 0.08 * (leg.end - leg.start), leg.start + 0.74 * (leg.end - leg.start), t);
    const tail = Math.max(0, Math.min(leg.landing * release, head - 60));
    const points = slice(leg, tail, Math.max(head, 0.01));
    return { points, head: points.at(-1), weight, i, k };
  }
  // The moment at which the head reaches a fraction of the page's route.
  function when(i, u) {
    const leg = track[i];
    if (pages[i].morph) return leg.start + (leg.end - leg.start) * (0.35 + 0.55 * u);
    const j = leg.first + Math.round(u * (pages[i].line.length - 1));
    const goal = (leg.sums[j] - leg.from) / (leg.total - leg.from || 1);
    let lo = leg.start,
      hi = leg.end;
    for (let n = 0; n < 18; n++) {
      const mid = (lo + hi) / 2;
      if (ease(leg.start, leg.end, mid) < goal) lo = mid;
      else hi = mid;
    }
    return hi;
  }
  const nearest = (line, x, y) => {
    let best = Infinity,
      index = 0;
    for (let j = 0; j < line.length; j += 2) {
      const d = (line[j][0] - x) ** 2 + (line[j][1] - y) ** 2;
      if (d < best) {
        best = d;
        index = j;
      }
    }
    return index / (line.length - 1);
  };
  // Plan each mark's trip. It joins the stream along the bridge and lands behind the head.
  function plan(i, pairs) {
    const { start, end, link } = track[i],
      line = pages[i].line;
    const at = (u) => link[Math.round(u * (link.length - 1))];
    return pairs.map(([p, q], j) => {
      const cue = q.cue ?? nearest(line, q.x + q.dx * 0.5, q.y + q.dy * 0.5);
      const hash = (Math.sin(j * 12.9898) * 43758.5453) % 1,
        spread = 22 + 88 * Math.abs(hash),
        a = j * 2.39996;
      const drift = [spread * Math.cos(a), spread * Math.sin(a)];
      const land = Math.max(start + 0.36 * (end - start), when(i, cue) + 0.14 + 0.1 * Math.abs(hash));
      const leave = Math.max(start, Math.min(link.length === 1 ? Infinity : start + 0.3 * (end - start) * ((j % 61) / 61), land - (link.length === 1 ? 0.42 : 0.72)));
      const [c, d] = [at(0.3), at(0.72)].map(([x, y]) => [x + drift[0], y + drift[1]]);
      return { p, q, leave, land, c, d, direct: link.length === 1 };
    });
  }
  function place({ p, q, leave, land, c, d, direct }, t) {
    const v = ease(leave, land, t),
      w = 1 - v;
    const axis = (key, n) =>
      direct || v === 0 || v === 1
        ? p[key] * w + q[key] * v
        : w * w * w * p[key] + 3 * w * w * v * c[n] + 3 * w * v * v * d[n] + v * v * v * q[key];
    const small = 1 - 0.9 * Math.sin(Math.PI * v);
    return {
      v,
      x: axis('x', 0),
      y: axis('y', 1),
      dx: (p.dx * w + q.dx * v) * small,
      dy: (p.dy * w + q.dy * v) * small,
      w: (p.w * w + q.w * v) * (0.72 + 0.28 * small),
    };
  }
  return { at, when, plan, place, track };
}
// A smooth line through values. Flat tangents at each peak prevent false overshoot.
function profile(points) {
  return (u) => {
    const f = Math.max(0, Math.min(1, u)) * (points.length - 1),
      i = Math.min(points.length - 2, Math.floor(f)),
      k = f - i,
      s = k * k * (3 - 2 * k);
    const [a, b] = [points[i], points[i + 1]];
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * s];
  };
}
// Equal steps along a polyline with rounded corners. Use this for routes that turn back.
function threadPath(points, round = 0.32) {
  const dense = [];
  points.forEach((p, i) => {
    const a = points[i - 1],
      b = points[i + 1];
    if (!a || !b) return dense.push(p);
    const cut = (q) => {
      const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1,
        k = Math.min(round, 60 / d);
      return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
    };
    const [m, n] = [cut(a), cut(b)];
    for (let j = 0; j <= 8; j++) {
      const u = j / 8,
        w = 1 - u;
      dense.push([0, 1].map((z) => w * w * m[z] + 2 * w * u * p[z] + u * u * n[z]));
    }
  });
  // One value still needs a short line.
  if (dense.length < 2) dense.push([dense[0][0] + 24, dense[0][1]]);
  const sums = [0];
  for (let i = 1; i < dense.length; i++)
    sums.push(sums[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
  return (u) => {
    const d = Math.max(0, Math.min(1, u)) * sums.at(-1);
    let i = 0;
    while (i < sums.length - 2 && sums[i + 1] < d) i++;
    const k = Math.min(1, (d - sums[i]) / (sums[i + 1] - sums[i] || 1));
    return [0, 1].map((z) => dense[i][z] + (dense[i + 1][z] - dense[i][z]) * k);
  };
}
