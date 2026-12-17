const OBSERVATORY = {
  ink: '#312e2b',
  ground: '#35694e',
  path: '#332f2c',
  canopies: [
    { face: '#328364', top: '#81ad76', seam: '#174838', side: '#20563d' },
    { face: '#4c76a7', top: '#8ab6ba', seam: '#25425d', side: '#2b526d' },
    { face: '#d75f44', top: '#f1ab72', seam: '#7c3c31', side: '#893929' },
    { face: '#e7b65e', top: '#f8da77', seam: '#886538', side: '#755631' },
  ],
};

/** Procedural atlas. Canvas techniques adapted from collage-park.pages.dev.
 * Lobed union silhouettes, load-bearing limbs, cutout holes, and fine leaf lines.
 * Palette and data encoding belong to this garden. No external art.
 */

const TW = 384,
  TH = 768,
  TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const SPECIES = Object.freeze(['build', 'conversation', 'orchestration', 'slow-burn', 'quick']);
const SIZE_NAMES = Object.freeze(['Sapling', 'Young', 'Established', 'Mature', 'Veteran']);
function seedHash(value) {
  let h = 2166136261;
  for (const c of String(value)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}
function seededRandom(seed) {
  let a = seedHash(seed);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Larger classes grow more structural limbs and thicker trunks. */
function growthProfile(sizeClass = 2) {
  const index = clamp(Math.round(Number(sizeClass) || 0), 0, 4);
  return Object.freeze({
    index,
    limbs: [1, 2, 3, 5, 7][index],
    trunk: [5, 9, 14, 21, 29][index],
    lobes: [3, 4, 5, 7, 9][index],
    height: [98, 126, 155, 184, 214][index],
  });
}
function specimenHeight(species, sizeClass) {
  return (
    growthProfile(sizeClass).height *
    ({ build: 1, conversation: 1.04, orchestration: 1.17, 'slow-burn': 1.02, quick: 0.48 }[species] || 1)
  );
}
function speciesPalette(species, theme = OBSERVATORY) {
  const c = theme.canopies;
  const tone =
    { build: c[0], conversation: c[1], orchestration: c[2], 'slow-burn': c[0], quick: c[2] }[species] ||
    c[0];
  return { f: tone.face, h: tone.top, l: tone.seam, t: theme.ink, b: tone.side };
}
function canvas(width, height) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c;
}

function paintSpecimen(T, C, specimen, options = {}) {
  const species = SPECIES.includes(specimen.species) ? specimen.species : 'build';
  const g = growthProfile(specimen.sizeClass),
    r = seededRandom(specimen.seed ?? 'specimen');
  const P = speciesPalette(species, options.theme),
    density = specimen.density ?? 'medium';
  const d =
    typeof density === 'number' ? clamp(density, 0, 2) : ({ sparse: 0, medium: 1, dense: 2 }[density] ?? 1);
  const holeP = [0.72, 0.25, 0.035][d],
    per = [3, 6, 9][d];
  const stems = (cx, y) => {
    const fx = TW / 2 + (r() - 0.5) * 22,
      fy = 660 + r() * 20;
    const result = [[TW / 2, TH - 2, fx, fy, g.trunk, g.trunk * 0.74, -6 + r() * 12, 5, 0]];
    for (let i = 0; i < g.limbs; i++) {
      const u = g.limbs === 1 ? 0 : (i / (g.limbs - 1)) * 2 - 1;
      result.push([
        fx,
        fy,
        cx + u * (38 + g.index * 9),
        y - r() * 42,
        g.trunk * 0.58,
        2 + g.index * 0.5,
        u * 12,
        -u * 4,
        1,
      ]);
    }
    return result;
  };
  const broad = {
    top: 160 + r() * 30,
    bot: 565 + r() * 24,
    rx: 151,
    lobes: g.lobes,
    per,
    rMin: 15,
    rMax: 31,
    core: [0.18, 0.65, 1][d],
    tooth: 2.2,
    holeP,
    holeR: [24, 15, 7][d],
    edge: 0.64,
    hiP: 0.35,
    lobeHi: 0.85,
    veinA: 0.58,
    lineA: 0.58,
    stems,
  };
  if (species === 'build' || species === 'conversation') {
    tBroad(T, C, r, P, {
      ...broad,
      top: species === 'conversation' ? 130 : broad.top,
      bot: species === 'conversation' ? 535 : broad.bot,
      core: species === 'conversation' ? [0.05, 0.35, 0.7][d] : broad.core,
      holeP: species === 'conversation' ? Math.min(0.9, holeP + 0.12) : holeP,
    });
  } else if (species === 'slow-burn') {
    tWeep(T, C, r, P, {
      top: 165,
      dome: 145,
      rx: 158,
      forkY: 630,
      w0: g.trunk,
      limbs: g.limbs,
      n: 12 + g.lobes * per,
      rMin: 14,
      rMax: 28,
      strands: 12 + g.index * 3 + d * 6,
      lenMin: 190,
      lenMax: 370,
      wMin: [8, 13, 19][d],
      wMax: [19, 26, 35][d],
      taper: 0.42,
      gap: [0.65, 0.3, 0.08][d],
      dashes: 50 + g.index * 20,
      dashA: 0.52,
      lineA: 0.58,
    });
  } else if (species === 'orchestration') {
    const vein = new (T.Path || Path2D)(),
      cx = TW / 2 + (r() - 0.5) * 14;
    const specs = [[TW / 2, TH - 2, cx, 85, g.trunk, 2, 5, -4, 1]];
    for (let i = 0; i < g.limbs; i++) {
      const y = 580 - (i * 440) / g.limbs,
        side = i % 2 ? -1 : 1;
      specs.push([cx, y + 65, cx + side * (28 + r() * 20), y - 34, g.trunk * 0.45, 2, side * 9, 0, 1]);
    }
    const tops = tStems(T, vein, P, specs);
    const points = tScatter(r, 9 + g.lobes * per, 12, () => {
      const k = r(),
        y = lerp(90, 630, k),
        u = r() * 2 - 1;
      return [cx + u * (45 + g.index * 5) * Math.sin(Math.PI * (0.06 + 0.87 * k)) ** 0.55, y, Math.abs(u)];
    });
    const cl = tMasses(r, points, 14, 25, 1.3),
      Y = tLayer(T.Path);
    tBranches(T, vein, r, P, tops, cl, 0.65);
    tAddMasses(Y, r, cl, { holeP, holeR: 18, hiP: 0.35, sprigs: 0.8 });
    tPaint(C, Y, P, 0.6);
    tVeins(C, vein, P, 0.64);
    T.drawImage(C.canvas, 0, 0);
  } else {
    const vein = new (T.Path || Path2D)(),
      base = TH - 5;
    const { cl, lb } = tCrown(r, TW / 2, base - 112, 151, 108, {
      lobes: g.lobes,
      per,
      rMin: 14,
      rMax: 27,
      core: [0.15, 0.6, 1][d],
    });
    const specs = [];
    for (let i = 0; i < g.limbs; i++) {
      const u = g.limbs === 1 ? 0 : (i / (g.limbs - 1)) * 2 - 1;
      specs.push([TW / 2, TH - 2, TW / 2 + u * 80, 660 - r() * 25, g.trunk * 0.48, 2.2, u * 8, 0, 1]);
    }
    const tops = tStems(T, vein, P, specs),
      Y = tLayer(T.Path);
    tBranches(T, vein, r, P, tops, cl, 0.6);
    tAddMasses(Y, r, cl, { holeP, holeR: 18, hiP: 0.26, sprigs: 1.1 });
    tAddLobeHi(Y, r, lb, 0.85);
    tPaint(C, Y, P, 0.58);
    tDashes(C, r, P, 30 + g.index * 12, 35, TW - 35, 550, 737, 7, 18, 0.38);
    tVeins(C, vein, P, 0.55);
    T.drawImage(C.canvas, 0, 0);
  }
  // Sample the actual crown, so fruit never hangs in a hole or beside a branch.
  const pixels = options.geometry ? null : C.getImageData(0, 0, TW, TH).data;
  const fruit = options.geometry ? 5 : clamp(Math.floor(Number(specimen.fruit) || 0), 0, 12);
  const positions = [];
  for (let tries = 0; positions.length < fruit && tries < 6000; tries++) {
    const x = 20 + Math.floor(r() * (TW - 40)),
      y = 40 + Math.floor(r() * (TH - 80));
    if (
      (options.geometry ? !C.contains(x, y) : pixels[(y * TW + x) * 4 + 3] < 180) ||
      positions.some((p) => Math.hypot(p.x - x, p.y - y) < 28)
    )
      continue;
    positions.push({ x, y });
    if (options.geometry) continue;
    T.strokeStyle = P.l;
    T.lineWidth = 1.5;
    T.beginPath();
    T.moveTo(x, y - 8);
    T.lineTo(x + 1, y);
    T.stroke();
    T.fillStyle = OBSERVATORY.canopies[3].top;
    T.beginPath();
    T.ellipse(x, y + 4, 5.5, 7, -0.15, 0, TAU);
    T.fill();
    T.fillStyle = OBSERVATORY.ink;
    T.globalAlpha = 0.55;
    T.beginPath();
    T.arc(x - 1.5, y + 1.5, 1.2, 0, TAU);
    T.fill();
    T.globalAlpha = 1;
  }
  if (options.geometry) options.geometry.fruit = positions;
  return species === 'conversation' ? 0.66 : species === 'slow-burn' ? 0.86 : 0.94;
}

/** Geometry recording uses the same painter as the sheet, without allocating a canvas.
 * Commands live only during preparation. Renderers may retain just crop/root/fruit metadata.
 */
class SpecimenPath {
  constructor() {
    this.commands = [];
    this.polygons = [];
    this.current = null;
  }
  moveTo(x, y) {
    this.commands.push(['moveTo', x, y]);
    this.current = [[x, y]];
    this.polygons.push(this.current);
  }
  lineTo(x, y) {
    this.commands.push(['lineTo', x, y]);
    this.current?.push([x, y]);
  }
  closePath() {
    this.commands.push(['closePath']);
  }
  bezierCurveTo(...args) {
    this.commands.push(['bezierCurveTo', ...args]);
  }
  contains(x, y) {
    return this.polygons.some((points) => {
      let inside = false;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const a = points[i],
          b = points[j];
        if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0])
          inside = !inside;
      }
      return inside;
    });
  }
}
function geometryContext(layer) {
  const commands = [],
    context = {
      Path: SpecimenPath,
      layer,
      commands,
      globalAlpha: 1,
      globalCompositeOperation: 'source-over',
      lineWidth: 1,
      beginPath() {
        this.path = new SpecimenPath();
      },
      moveTo(...args) {
        this.path.moveTo(...args);
      },
      lineTo(...args) {
        this.path.lineTo(...args);
      },
      closePath() {
        this.path.closePath();
      },
      bezierCurveTo(...args) {
        this.path.bezierCurveTo(...args);
      },
      fill(path = this.path) {
        this.record('fill', path);
      },
      stroke(path = this.path) {
        this.record('stroke', path);
      },
      drawImage() {}, // The live renderer keeps the crown separate from its supporting wood.
      record(kind, path) {
        commands.push({
          kind,
          path,
          layer: this.layer,
          color: kind === 'fill' ? this.fillStyle : this.strokeStyle,
          alpha: this.globalAlpha,
          composite: this.globalCompositeOperation,
          lineWidth: this.lineWidth,
        });
      },
      contains(x, y) {
        let filled = false;
        for (const c of commands) {
          if (c.kind !== 'fill' || c.composite === 'source-atop') continue;
          if (c.path.contains(x, y)) filled = c.composite !== 'destination-out';
        }
        return filled;
      },
    };
  return context;
}
function createSpecimenGeometry(specimen, { theme = OBSERVATORY } = {}) {
  const T = geometryContext('trunk'),
    C = geometryContext('crown'),
    metadata = {};
  const alpha = paintSpecimen(T, C, specimen, { theme, geometry: metadata });
  const layers = { trunk: [], branches: [], crown: C.commands };
  for (const command of T.commands) layers[command.layer].push(command);
  let x0 = TW,
    y0 = TH,
    x1 = 0;
  for (const command of [...T.commands, ...C.commands]) {
    if (command.composite !== 'source-over') continue;
    const pad = command.kind === 'stroke' ? command.lineWidth / 2 : 0;
    for (const [, ...coordinates] of command.path.commands)
      for (let i = 0; i < coordinates.length; i += 2) {
        x0 = Math.min(x0, coordinates[i] - pad);
        x1 = Math.max(x1, coordinates[i] + pad);
        y0 = Math.min(y0, coordinates[i + 1] - pad);
      }
  }
  x0 = Math.max(0, Math.floor(x0) - 3);
  x1 = Math.min(TW, Math.ceil(x1) + 4);
  y0 = Math.max(0, Math.floor(y0) - 3);
  const crop = { x: x0, y: y0, width: Math.max(1, x1 - x0), height: TH - y0 };
  return {
    crop,
    root: (TW / 2 - x0) / crop.width,
    aspect: crop.width / crop.height,
    height: specimenHeight(specimen.species, specimen.sizeClass),
    alpha,
    layers,
    fruit: metadata.fruit,
    containsCrown: (x, y) => C.contains(x, y),
  };
}
/** Replay one layer into an isolated cell. Source-atop and holes must never affect another cell. */
function paintSpecimenLayer(ctx, geometry, layer, { behind = false, opaqueCoverage = false } = {}) {
  ctx.save();
  const inheritedAlpha = ctx.globalAlpha;
  ctx.lineJoin = ctx.lineCap = 'round';
  // Reverse source-over wood behind the finished crown. Crown holes then reveal wood, never the scene.
  const commands = geometry.layers[layer] || [];
  for (const command of behind ? [...commands].reverse() : commands) {
    const available = typeof Path2D !== 'undefined';
    if (available && command.native === undefined) {
      const path = new Path2D();
      // Incomplete test/host shims must retain the operation-replay fallback.
      const supported = command.path.commands.every(([method]) => typeof path[method] === 'function');
      if (supported) for (const [method, ...args] of command.path.commands) path[method](...args);
      command.native = supported ? path : null;
    }
    const native = available && command.native;
    if (!native) {
      ctx.beginPath();
      for (const [method, ...args] of command.path.commands) ctx[method](...args);
    }
    ctx.globalCompositeOperation = behind ? 'destination-over' : command.composite;
    ctx.globalAlpha = inheritedAlpha * (opaqueCoverage ? 1 : command.alpha);
    ctx.fillStyle = ctx.strokeStyle = command.color;
    ctx.lineWidth = command.lineWidth;
    if (native) ctx[command.kind](command.native);
    else ctx[command.kind]();
  }
  ctx.restore();
}
/** One reusable fruit stamp; attachments belong to the crown geometry, not the raster bucket. */
function paintSpecimenFruit(ctx, theme = OBSERVATORY) {
  ctx.save();
  const alpha = ctx.globalAlpha;
  ctx.strokeStyle = theme.canopies[0].seam;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(1, 0);
  ctx.stroke();
  ctx.fillStyle = theme.canopies[3].top;
  ctx.beginPath();
  ctx.ellipse(0, 4, 5.5, 7, -0.15, 0, TAU);
  ctx.fill();
  ctx.fillStyle = theme.ink;
  ctx.globalAlpha = alpha * 0.55;
  ctx.beginPath();
  ctx.arc(-1.5, 1.5, 1.2, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Atlas cells use cropped bounds; roots keep their original location after cropping. */
function createTreeAtlas(specimens) {
  const cellWidth = 256,
    cellHeight = 448,
    columns = Math.min(8, Math.max(1, specimens.length));
  const atlas = canvas(
    columns * cellWidth,
    Math.max(1, Math.ceil(specimens.length / columns)) * cellHeight,
  );
  const A = atlas.getContext('2d', { willReadFrequently: true }),
    scratch = canvas(TW, TH),
    crown = canvas(TW, TH);
  const T = scratch.getContext('2d', { willReadFrequently: true }),
    C = crown.getContext('2d', { willReadFrequently: true });
  T.lineJoin = T.lineCap = C.lineJoin = C.lineCap = 'round';
  const entries = specimens.map((specimen, index) => {
    T.clearRect(0, 0, TW, TH);
    C.clearRect(0, 0, TW, TH);
    const alpha = paintSpecimen(T, C, specimen),
      pixels = T.getImageData(0, 0, TW, TH).data;
    let x0 = TW,
      y0 = TH,
      x1 = 0;
    for (let y = 0; y < TH; y++)
      for (let x = 0; x < TW; x++) {
        if (pixels[(y * TW + x) * 4 + 3] < 8) continue;
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
      }
    x0 = Math.max(0, x0 - 3);
    x1 = Math.min(TW, x1 + 4);
    y0 = Math.max(0, y0 - 3);
    const width = x1 - x0,
      height = TH - y0,
      scale = Math.min((cellWidth - 8) / width, (cellHeight - 8) / height);
    const sx = (index % columns) * cellWidth + 4,
      sy = Math.floor(index / columns) * cellHeight + 4;
    A.imageSmoothingEnabled = true;
    A.imageSmoothingQuality = 'high';
    A.globalAlpha = alpha;
    A.drawImage(scratch, x0, y0, width, height, sx, sy, width * scale, height * scale);
    return {
      sx,
      sy,
      sw: width * scale,
      sh: height * scale,
      root: (TW / 2 - x0) / width,
      aspect: width / height,
      specimen,
      height: specimenHeight(specimen.species, specimen.sizeClass),
    };
  });
  return {
    canvas: atlas,
    entries,
    draw(ctx, index, x, y, height = entries[index]?.height, { shadow = true, alpha = 1 } = {}) {
      const entry = entries[index];
      if (!entry) return null;
      const width = height * entry.aspect,
        left = x - width * entry.root;
      ctx.save();
      const inheritedAlpha = ctx.globalAlpha * alpha;
      ctx.globalAlpha = inheritedAlpha;
      if (shadow) {
        ctx.fillStyle = OBSERVATORY.path;
        ctx.globalAlpha *= 0.4;
        for (let i = 2; i >= 0; i--) {
          ctx.beginPath();
          ctx.ellipse(
            x + height * 0.06,
            y + 1,
            width * (0.23 + i * 0.08),
            Math.max(2, width * (0.035 + i * 0.014)),
            -0.12,
            0,
            TAU,
          );
          ctx.fill();
        }
        ctx.globalAlpha = inheritedAlpha;
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(atlas, entry.sx, entry.sy, entry.sw, entry.sh, left, y - height, width, height);
      ctx.restore();
      return { x: left, y: y - height, width, height };
    },
  };
}

/** Live-only light. The sheet supplies one explicit demonstration flag. */
function drawLiveSparkle(ctx, x, y, height, seconds, seed = 'live', { reducedMotion = false } = {}) {
  const t = reducedMotion ? 0 : seconds,
    r = seededRandom(seed),
    cy = y - height * 0.58,
    inheritedAlpha = ctx.globalAlpha;
  ctx.save();
  const radius = height * (0.48 + Math.sin(t * 1.15) * 0.025);
  const glow = ctx.createRadialGradient(x, cy, 0, x, cy, radius);
  glow.addColorStop(0, OBSERVATORY.canopies[0].top + '18');
  glow.addColorStop(0.55, OBSERVATORY.ink + '0C');
  glow.addColorStop(1, OBSERVATORY.ink + '00');
  ctx.fillStyle = glow;
  ctx.fillRect(x - radius, cy - radius, radius * 2, radius * 2);
  for (let i = 0; i < 7; i++) {
    const phase = r() * TAU,
      speed = 0.45 + r() * 0.5,
      angle = phase + t * 0.12;
    const px = x + Math.cos(angle) * height * (0.25 + r() * 0.17),
      py = cy + Math.sin(angle) * height * (0.24 + r() * 0.25);
    const pulse = reducedMotion ? 0.5 : Math.max(0, Math.sin(t * speed + phase)) ** 6;
    const length = 1.2 + pulse * 4;
    ctx.globalAlpha = inheritedAlpha * (0.12 + pulse * 0.78);
    ctx.strokeStyle = OBSERVATORY.ink;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(px - length, py);
    ctx.lineTo(px + length, py);
    ctx.moveTo(px, py - length * 1.5);
    ctx.lineTo(px, py + length * 1.5);
    ctx.stroke();
  }
  ctx.restore();
}

function tPoly(paths, pts) {
  for (const p of paths) {
    p.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) p.lineTo(pts[i], pts[i + 1]);
    p.closePath();
  }
}
function tLine(p, a) {
  p.moveTo(a[0], a[1]);
  for (let i = 2; i < a.length; i += 2) p.lineTo(a[i], a[i + 1]);
}
/* part of a closed outline as an open line, centred near the top (a front leaf group's visible edge) */
function tArc(p, pts, r, frac) {
  const n = pts.length / 2;
  let top = 0;
  for (let i = 1; i < n; i++) if (pts[2 * i + 1] < pts[2 * top + 1]) top = i;
  const m = Math.max(3, (n * frac) | 0),
    i0 = (top - ((m * (0.2 + r() * 0.6)) | 0) + n) % n;
  p.moveTo(pts[2 * i0], pts[2 * i0 + 1]);
  for (let j = 1; j <= m; j++) {
    const i = (i0 + j) % n;
    p.lineTo(pts[2 * i], pts[2 * i + 1]);
  }
}
/* a leaf mass: lobed outline with a serrated edge of small leaf points; always wound the same way,
   so a nonzero fill of many masses in one path is their exact union */
function tMass(cx, cy, rx, ry, r, tooth = 2.6, step = 4) {
  const n = Math.max(12, (Math.PI * (rx + ry)) / step) | 0,
    k1 = 2 + ((r() * 3) | 0),
    k2 = 5 + ((r() * 4) | 0),
    k3 = 11 + ((r() * 7) | 0),
    p1 = r() * 6.283,
    p2 = r() * 6.283,
    p3 = r() * 6.283,
    a1 = 0.06 + r() * 0.1,
    a2 = 0.04 + r() * 0.05,
    a3 = 0.02 + r() * 0.035,
    a0 = r() * 6.283,
    da = 6.2832 / n,
    pts = [];
  for (let i = 0; i < n; i++) {
    const t = a0 + (i + (r() - 0.5) * 0.7) * da;
    let k = 1 + a1 * Math.sin(k1 * t + p1) + a2 * Math.sin(k2 * t + p2) + a3 * Math.sin(k3 * t + p3);
    if (r() < 0.025) k *= 0.86;
    const e = i & 1 ? tooth * (0.5 + r() * 1.1) : -tooth * r() * 0.4;
    pts.push(cx + Math.cos(t) * (rx * k + e), cy + Math.sin(t) * (ry * k + e));
  }
  return pts;
}
/* a pointed leaf sprig sticking out of a mass (dir a), serrated along both sides; same winding as tMass */
function tSprig(x, y, a, len, w, r) {
  const dx = Math.cos(a),
    dy = Math.sin(a),
    px = -dy,
    py = dx,
    pts = [x - px * w * 0.5, y - py * w * 0.5];
  for (const k of [0.35, 0.7]) {
    const s = (1 - k) * w * 0.5 + 1.5 + r() * 2;
    pts.push(x + dx * len * k - px * s, y + dy * len * k - py * s);
    pts.push(x + dx * len * (k + 0.1) - px * s * 0.45, y + dy * len * (k + 0.1) - py * s * 0.45);
  }
  pts.push(x + dx * len, y + dy * len);
  for (const k of [0.7, 0.35]) {
    const s = (1 - k) * w * 0.5 + 1.5 + r() * 2;
    pts.push(x + dx * len * (k + 0.1) + px * s * 0.45, y + dy * len * (k + 0.1) + py * s * 0.45);
    pts.push(x + dx * len * k + px * s, y + dy * len * k + py * s);
  }
  pts.push(x + px * w * 0.5, y + py * w * 0.5);
  return pts;
}
/* a hanging strand: pointed top, ragged sides, tapering to a tip; same winding as tMass */
function tStrand(x, y0, len, w, r, sway, jag) {
  const n = Math.max(3, (len / 6) | 0),
    R = [],
    L = [];
  let xo = 0;
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      y = y0 + len * t,
      hw = (w / 2) * (1 - 0.7 * t ** 3);
    xo += (r() - 0.5) * 2.4;
    const xc = x + sway * t * t + xo;
    R.push(xc + hw + r() * jag, y);
    L.push(xc - hw - r() * jag, y);
  }
  const pts = [x, y0 - w * 0.25].concat(R);
  pts.push(x + sway + xo, y0 + len + 4 + r() * 10);
  for (let i = L.length - 2; i >= 0; i -= 2) pts.push(L[i], L[i + 1]);
  return pts;
}
/* a tapered limb on a cubic curve (b1, b2 push its thirds sideways): A and B are its two edges, M its centre */
function tLimb(x0, y0, x1, y1, w0, w1, b1, b2 = b1) {
  const dx = x1 - x0,
    dy = y1 - y0,
    L = Math.hypot(dx, dy) || 1,
    nx = -dy / L,
    ny = dx / L,
    c1x = x0 + dx / 3 + nx * b1,
    c1y = y0 + dy / 3 + ny * b1,
    c2x = x0 + (dx * 2) / 3 + nx * b2,
    c2y = y0 + (dy * 2) / 3 + ny * b2,
    n = Math.max(3, (L / 12) | 0),
    A = [],
    B = [],
    M = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      u = 1 - t,
      x = u * u * u * x0 + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * x1,
      y = u * u * u * y0 + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * y1,
      tx = u * u * (c1x - x0) + 2 * u * t * (c2x - c1x) + t * t * (x1 - c2x),
      ty = u * u * (c1y - y0) + 2 * u * t * (c2y - c1y) + t * t * (y1 - c2y),
      tl = Math.hypot(tx, ty) || 1,
      w = lerp(w0, w1, t) / 2;
    A.push(x - (ty / tl) * w, y + (tx / tl) * w);
    B.push(x + (ty / tl) * w, y - (tx / tl) * w);
    M.push(x, y);
  }
  return { A, B, M, w: (w0 + w1) / 2 };
}
function tDrawLimb(g, L, P) {
  g.beginPath();
  g.moveTo(L.A[0], L.A[1]);
  for (let i = 2; i < L.A.length; i += 2) g.lineTo(L.A[i], L.A[i + 1]);
  for (let i = L.B.length - 2; i >= 0; i -= 2) g.lineTo(L.B[i], L.B[i + 1]);
  g.closePath();
  g.fillStyle = P.t;
  g.fill();
  g.beginPath();
  tLine(g, L.A);
  tLine(g, L.B);
  g.strokeStyle = P.b;
  g.lineWidth = 1.2;
  g.stroke();
}
/* stems: [x0, y0, x1, y1, w0, w1, b1, b2, isTop]; draws them and returns the tops that carry the crown */
function tStems(T, vein, P, specs) {
  T.layer = 'trunk';
  const tops = [];
  for (const s of specs) {
    const L = tLimb(s[0], s[1], s[2], s[3], s[4], s[5], s[6], s[7]);
    tDrawLimb(T, L, P);
    tLine(vein, L.A);
    tLine(vein, L.B);
    if (s[8]) tops.push([s[2], s[3], s[5]]);
  }
  return tops;
}
/* n slender stems splaying from one foot, gently S-curved, each forking once below the crown */
function tSplay(r, n, cx, y1, spread, w0, w1, fork = 0.8) {
  const s = [];
  for (let i = 0; i < n; i++) {
    const u = n > 1 ? (i / (n - 1)) * 2 - 1 : 0,
      x1 = cx + u * spread + (r() - 0.5) * 20,
      y = y1 + r() * 50 * (1 - Math.abs(u) * 0.5),
      b = (r() - 0.5) * 18;
    if (r() < fork) {
      const fy = lerp(TH, y, 0.88 + r() * 0.07),
        fx = lerp(TW / 2, x1, 0.92),
        wf = lerp(w0, w1, 0.7);
      s.push([TW / 2 + u * 3, TH - 2, fx, fy, w0 * (0.85 + r() * 0.3), wf, b, -b * 0.6, 0]);
      for (const k of [-1, 1])
        s.push([
          fx,
          fy,
          x1 + k * (8 + r() * 16),
          y - r() * 24,
          wf * 0.8,
          w1,
          k * 3 + (r() - 0.5) * 6,
          0,
          1,
        ]);
    } else s.push([TW / 2 + u * 3, TH - 2, x1, y, w0 * (0.85 + r() * 0.3), w1, b, -b * 0.6, 1]);
  }
  return s;
}
/* branches grown from the stem tops to every leaf mass: each mass joins the nearest node already on
   the tree (going downwards costs more), so limbs fork naturally; widths follow how much they carry */
function tBranches(T, vein, r, P, tops, cl, veinAll = 0.45) {
  T.layer = 'branches';
  const N = tops.map(([x, y, w], i) => ({ x, y, w, p: -1, n: 0, root: i })),
    R0 = N.length,
    todo = cl.map((c) => {
      const x = c[0],
        y = c[1] + c[3] * 0.25;
      let d = 1e9,
        root = 0;
      tops.forEach((t, i) => {
        const dd = Math.abs(t[0] - x) + Math.abs(t[1] - y) * 0.35;
        if (dd < d) {
          d = dd;
          root = i;
        }
      });
      return { x, y, d: Math.hypot(tops[root][0] - x, tops[root][1] - y), p: -1, n: 1, root };
    });
  todo.sort((a, b) => a.d - b.d);
  for (const c of todo) {
    let best = 0,
      bc = 1e9;
    for (let j = 0; j < N.length; j++) {
      const q = N[j];
      if (q.root !== c.root) continue;
      const d = Math.hypot(q.x - c.x, q.y - c.y) * (q.y < c.y - 4 ? 2.2 : 1);
      if (d < bc) {
        bc = d;
        best = j;
      }
    }
    c.p = best;
    N.push(c);
  }
  for (let i = N.length - 1; i >= R0; i--) N[N[i].p].n += N[i].n;
  const wOf = (c) =>
    c.p < 0 ? c.w : Math.max(1.1, N[c.root].w * Math.sqrt(c.n / Math.max(1, N[c.root].n)));
  for (let i = R0; i < N.length; i++) {
    const c = N[i],
      q = N[c.p],
      w1 = wOf(c),
      w0 = Math.min(wOf(q), w1 * 1.4),
      d = Math.hypot(c.x - q.x, c.y - q.y),
      L = tLimb(q.x, q.y, c.x, c.y, w0, w1, (r() - 0.5) * d * 0.3, (r() - 0.5) * d * 0.2);
    tDrawLimb(T, L, P);
    if (L.w > 2.6) {
      tLine(vein, L.A);
      tLine(vein, L.B);
    } else if (c.n > 1 || r() < veinAll) tLine(vein, L.M);
  }
}
/* rejection-sample points with a minimum spacing; gen() proposes [x, y, d] or null */
function tScatter(r, n, minD, gen) {
  const pts = [];
  for (let k = 0; pts.length < n && k < n * 40; k++) {
    const c = gen();
    if (!c) continue;
    let ok = true;
    for (const p of pts)
      if ((p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 < minD * minD) {
        ok = false;
        break;
      }
    if (ok) pts.push(c);
  }
  return pts;
}
/* points inside a lobed ellipse, thinning towards the rim */
function tEllipse(r, cx, cy, rx, ry, rim = 0.55) {
  const p1 = r() * 6.283,
    p2 = r() * 6.283,
    a1 = 0.1 + r() * 0.12;
  return () => {
    const a = r() * 6.283,
      d = Math.sqrt(r()),
      e = 1 + a1 * Math.sin(2 * a + p1) + 0.1 * Math.sin(3 * a + p2);
    if (d * 1.08 > e || (d > 0.7 && r() > rim)) return null;
    return [cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d, d];
  };
}
/* turn sampled points into leaf masses [x, y, rx, ry], kept inside the cell */
function tMasses(r, pts, rMin, rMax, sq = 0.85) {
  return pts.map(([x, y, d]) => {
    const R = lerp(rMax, rMin, d) * (0.8 + r() * 0.4),
      ry = R * (sq + r() * 0.3),
      m = R * 1.25 + 5;
    return [clamp(x, m, TW - m), Math.max(y, ry * 1.25 + 5), R, ry];
  });
}
/* a crown: a central lobe ringed by overlapping lobes (bumps on the outline), each densely packed with leaf masses */
function tCrown(r, cx, cy, rx, ry, o) {
  const nl = o.lobes ?? 6,
    lb = [[cx + (r() - 0.5) * rx * 0.2, cy + (r() - 0.5) * ry * 0.2, rx * 0.55, ry * 0.55]],
    cl = [],
    a0 = r() * 6.283;
  for (let i = 0; i < nl; i++) {
    const a = a0 + ((i + (r() - 0.5) * 0.6) / nl) * 6.283,
      s = 0.34 + r() * 0.24,
      k = 0.82 + r() * 0.22;
    lb.push([cx + Math.cos(a) * rx * (1 - s) * k, cy + Math.sin(a) * ry * (1 - s) * k, rx * s, ry * s]);
  }
  for (const [lx, ly, lrx, lry] of lb) {
    // a solid core per lobe (flag 1: no rim detail), ringed by the small masses that make the outline
    if (r() < (o.core ?? 0.85))
      cl.push([clamp(lx, lrx * 0.8, TW - lrx * 0.8), ly, lrx * 0.62, lry * 0.58, 1]);
    const pts = tScatter(
      r,
      o.per ?? 8,
      o.rMin * 0.85,
      tEllipse(r, lx, ly, Math.max(4, lrx - o.rMin * 0.8), Math.max(4, lry - o.rMin * 0.8), 0.9),
    );
    for (const m of tMasses(r, pts, o.rMin, o.rMax, o.sq ?? 0.8)) cl.push(m);
  }
  return { cl, lb };
}
/* a crown layer: union fill, posterised highlight patches, holes, then the interior linework */
function tLayer(Path = Path2D) {
  return { all: new Path(), edge: new Path(), hi: new Path(), holes: new Path() };
}
function tAddMasses(Y, r, cl, o = {}) {
  const tooth = o.tooth ?? 2.6,
    step = o.step ?? 4;
  let mx = 0,
    my = 0;
  for (const c of cl) {
    mx += c[0] / cl.length;
    my += c[1] / cl.length;
  }
  for (const [x, y, rx, ry, core] of cl) {
    const m = tMass(x, y, rx, ry, r, tooth, step);
    tPoly([Y.all], m);
    if (core) continue;
    const out = Math.atan2(y - my, x - mx);
    for (let k = (r() * (o.sprigs ?? 2.2)) | 0; k > 0; k--) {
      const a = out + (r() - 0.5) * 2.2,
        l = 12 + r() * 14,
        sx = x + Math.cos(a) * rx * 0.8,
        sy = y + Math.sin(a) * ry * 0.8,
        tx = sx + Math.cos(a) * (l + 4),
        ty = sy + Math.sin(a) * (l + 4);
      if (tx > 6 && tx < TW - 6 && ty > 6) tPoly([Y.all], tSprig(sx, sy, a, l, 9 + r() * 7, r));
    }
    if (r() < (o.edge ?? 0.55)) tArc(Y.edge, m, r, 0.3 + r() * 0.35);
    if (r() < (o.hiP ?? 0.25)) {
      const s = 0.4 + r() * 0.3;
      tPoly(
        [Y.hi],
        tMass(
          x - rx * (0.12 + r() * 0.25),
          y - ry * (0.2 + r() * 0.25),
          rx * s,
          ry * s * 0.8,
          r,
          tooth * 0.8,
          step,
        ),
      );
    }
    if (r() < (o.holeP ?? 0.1)) {
      const a = r() * 6.283,
        s = 2.5 + r() * r() * (o.holeR ?? 13);
      tPoly(
        [Y.holes],
        tMass(
          x + Math.cos(a) * rx * 0.9,
          y + Math.sin(a) * ry * 0.9,
          s * (0.7 + r() * 0.6),
          s * (0.5 + r() * 0.6),
          r,
          1.6,
          3,
        ),
      );
    }
  }
}
/* sunlit top of each lobe as one bigger posterised patch */
function tAddLobeHi(Y, r, lb, p = 0.75, tooth = 2.6) {
  for (const [x, y, lrx, lry] of lb)
    if (r() < p)
      tPoly(
        [Y.hi],
        tMass(
          x - lrx * (0.1 + r() * 0.2),
          y - lry * (0.3 + r() * 0.15),
          lrx * (0.45 + r() * 0.2),
          lry * (0.3 + r() * 0.15),
          r,
          tooth,
          4,
        ),
      );
}
function tPaint(C, Y, P, lineA = 0.75) {
  C.globalCompositeOperation = 'source-over';
  C.fillStyle = P.f;
  C.fill(Y.all);
  C.globalCompositeOperation = 'source-atop';
  C.fillStyle = P.h;
  C.fill(Y.hi);
  C.globalCompositeOperation = 'destination-out';
  C.fill(Y.holes);
  C.globalCompositeOperation = 'source-atop';
  C.strokeStyle = P.l;
  C.lineWidth = 1.2;
  C.globalAlpha = lineA;
  C.stroke(Y.edge);
  C.globalAlpha = lineA * 0.8;
  C.stroke(Y.hi);
  C.globalAlpha = 1;
  C.globalCompositeOperation = 'source-over';
}
function tVeins(C, vein, P, a = 0.6) {
  C.globalCompositeOperation = 'source-atop';
  C.strokeStyle = P.l;
  C.lineWidth = 1.1;
  C.globalAlpha = a;
  C.stroke(vein);
  C.globalAlpha = 1;
  C.globalCompositeOperation = 'source-over';
}
/* short wavy dashes inside a crown (willow and shrub texture) */
function tDashes(C, r, P, n, x0, x1, y0, y1, l0, l1, a = 0.5) {
  C.globalCompositeOperation = 'source-atop';
  C.strokeStyle = P.l;
  C.globalAlpha = a;
  C.lineWidth = 1.1;
  C.beginPath();
  for (let i = 0; i < n; i++) {
    const x = lerp(x0, x1, r()),
      y = lerp(y0, y1, r()),
      l = lerp(l0, l1, r());
    C.moveTo(x, y);
    C.bezierCurveTo(
      x + (r() - 0.5) * 6,
      y + l / 3,
      x + (r() - 0.5) * 6,
      y + (2 * l) / 3,
      x + (r() - 0.5) * 4,
      y + l,
    );
  }
  C.stroke();
  C.globalAlpha = 1;
  C.globalCompositeOperation = 'source-over';
}
/* a broadleaf: stems, branches, one lobed crown */
function tBroad(T, C, r, P, o) {
  const cx = TW / 2 + (r() - 0.5) * (o.lean ?? 24),
    cy = (o.top + o.bot) / 2,
    ry = (o.bot - o.top) / 2,
    vein = new (T.Path || Path2D)(),
    { cl, lb } = tCrown(r, cx, cy, o.rx, ry, o),
    tops = tStems(T, vein, P, o.stems(cx, o.bot + (o.below ?? 10)));
  tBranches(T, vein, r, P, tops, cl);
  const Y = tLayer(T.Path);
  tAddMasses(Y, r, cl, o);
  tAddLobeHi(Y, r, lb, o.lobeHi ?? 0.75);
  tPaint(C, Y, P, o.lineA);
  tVeins(C, vein, P, o.veinA);
  T.drawImage(C.canvas, 0, 0);
}
/* a weeping tree: a rounded dome of leaf masses with a curtain of ragged strands hanging from it */
function tWeep(T, C, r, P, o) {
  const cx = TW / 2 + (r() - 0.5) * 16,
    vein = new (T.Path || Path2D)(),
    fy = o.forkY + r() * 30,
    fx = TW / 2 + (r() - 0.5) * 30,
    dcy = o.top + o.dome,
    surf = (u) => dcy - o.dome * Math.sqrt(Math.max(0, 1 - u * u));
  const specs = [[TW / 2, TH - 2, fx, fy, o.w0, o.w0 * 0.75, (r() - 0.5) * 20, (r() - 0.5) * 20, 0]];
  for (let i = 0; i < o.limbs; i++) {
    const u = o.limbs > 1 ? (i / (o.limbs - 1)) * 2 - 1 : 0;
    specs.push([fx, fy, cx + u * o.rx * 0.5, surf(u * 0.5) + 60, o.w0 * 0.55, 3, u * 34, u * 12, 1]);
  }
  const tops = tStems(T, vein, P, specs);
  // dome: masses in the upper half of an ellipse, a little taller than wide
  const pts = tScatter(r, o.n, o.rMin * 1.1, () => {
      const u = r() * 2 - 1,
        y = lerp(surf(u) + o.rMin, dcy + 30, r());
      return [cx + u * (o.rx - o.rMin), y, Math.abs(u)];
    }),
    cl = tMasses(r, pts, o.rMin, o.rMax, 1.3);
  tBranches(T, vein, r, P, tops, cl, 0.3);
  const Y = tLayer(T.Path);
  tAddMasses(Y, r, cl, { tooth: 3.2, edge: 0.4, hiP: 0.25, holeP: 0, sprigs: 1.5 });
  let lowest = 0;
  const ph = r() * 6.283,
    fq = 2.5 + r() * 2.5;
  for (let i = 0; i < o.strands; i++) {
    const u = (i / (o.strands - 1)) * 2 - 1 + (r() - 0.5) * 0.06,
      y0 = surf(u) + 40 + r() * 36,
      g = clamp(0.5 + 0.35 * Math.sin(u * fq + ph) + (r() - 0.5) * 0.55, 0, 1),
      len = Math.min(lerp(o.lenMin, o.lenMax, g) * (1 - u * u * o.taper), TH - 40 - y0),
      w = lerp(o.wMin, o.wMax, r()),
      x = clamp(cx + u * (o.rx - 16), w / 2 + 16, TW - w / 2 - 16),
      s = tStrand(x, y0, len, w, r, (r() - 0.5) * 10, 2.4);
    lowest = Math.max(lowest, y0 + len);
    tPoly([Y.all], s);
    if (r() < 0.35) tLine(Y.edge, s.slice(4, 4 + ((s.length / 2) | 0)));
    if (r() < (o.hiS ?? 0.3)) {
      const hy = y0 + len * (0.2 + r() * 0.3),
        hw = w * (0.22 + r() * 0.15);
      tPoly([Y.hi], tMass(x + (r() - 0.5) * w * 0.5, hy, hw, hw * (4 + r() * 3), r, 2.4, 4));
    }
    if (r() < o.gap)
      tPoly(
        [Y.holes],
        tStrand(x + w * 0.5, y0 + len * (0.55 + r() * 0.25), len * 0.35, 3 + r() * 5, r, 0, 1),
      );
  }
  tPaint(C, Y, P, o.lineA ?? 0.7);
  tDashes(C, r, P, o.dashes, cx - o.rx, cx + o.rx, o.top + 40, lowest - 50, 12, 50, o.dashA ?? 0.55);
  tVeins(C, vein, P, 0.45);
  T.drawImage(C.canvas, 0, 0);
}

/** Decorative relative relief. These levels do not encode work or real elevation. */
const LEVELS = 40;
const FILL = '#142333';
const INK = '#A7BFCD';

// Periodic linear noise retains sharp creases, unlike a smooth sine-wave offset.
function ridgeNoise(angle, count, seed) {
  const sample = (index) => {
    let h = Math.imul((((index % count) + count) % count) + seed, 374761393);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
  const position = (angle / (Math.PI * 2)) * count;
  const i = Math.floor(position),
    fraction = position - i;
  return sample(i) * (1 - fraction) + sample(i + 1) * fraction;
}

function shoreRadius(outline, center, x, y) {
  let radius = Infinity;
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i],
      b = outline[(i + 1) % outline.length];
    const ax = a.x - center.x,
      ay = a.y - center.y;
    const ex = b.x - a.x,
      ey = b.y - a.y,
      cross = x * ey - y * ex;
    if (Math.abs(cross) < 1e-10) continue;
    const alongRay = (ax * ey - ay * ex) / cross;
    const alongEdge = (ax * y - ay * x) / cross;
    if (alongRay > 0 && alongEdge >= -1e-8 && alongEdge <= 1 + 1e-8) radius = Math.min(radius, alongRay);
  }
  return radius;
}

/** Build a deep, faceted hillside from the displayed (possibly morphing) shore. */
function buildIslandContours(outline) {
  if (outline.length < 3) return { rings: [], extent: [], depth: 0 };
  let area = 0,
    cx = 0,
    cy = 0;
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i],
      b = outline[(i + 1) % outline.length];
    const cross = a.x * b.y - b.x * a.y;
    area += cross;
    cx += (a.x + b.x) * cross;
    cy += (a.y + b.y) * cross;
  }
  if (Math.abs(area) < 1e-8) return { rings: [], extent: [], depth: 0 };
  const center = { x: cx / (3 * area), y: cy / (3 * area) };
  const span = Math.sqrt(Math.abs(area) / 2),
    depth = span * 0.44;
  const tau = Math.PI * 2;
  // Include shore corners so resampling cannot cut across the original plateau.
  const angles = [
    ...Array.from({ length: 280 }, (_, i) => (i / 280) * tau),
    ...outline.map((p) => (Math.atan2(p.y - center.y, p.x - center.x) + tau) % tau),
  ]
    .sort((a, b) => a - b)
    .filter((a, i, values) => !i || a - values[i - 1] > 1e-8);
  const rays = angles.map((angle) => {
    const x = Math.cos(angle),
      y = Math.sin(angle),
      radius = shoreRadius(outline, center, x, y);
    const hill = ridgeNoise(angle, 7, 17),
      ridge = ridgeNoise(angle, 19, 53);
    const crag = ridgeNoise(angle, 47, 131),
      scree = ridgeNoise(angle, 109, 211);
    return { x, y, radius, hill, ridge, crag, scree, spread: 0 };
  });
  const rings = Array.from({ length: LEVELS }, (_, i) => {
    const level = i + 1,
      t = level / LEVELS;
    return {
      level: -level * 0.25,
      major: level % 8 === 0,
      z: -depth * t,
      points: rays.map((r) => {
        // Different shoulders open at different depths. Positive increments keep
        // every ring nested while alternating cliffs, shelves, and long gullies.
        const shoulder = 0.2 + r.hill * 0.5;
        const foothill = Math.max(0, (t - shoulder) / (1 - shoulder));
        const shelf = 0.65 + 0.55 * Math.sin(t * 8.5 + r.hill * 5 + r.ridge * 2);
        const slope = 0.28 + r.hill * 1.45 + r.ridge * 0.65 + r.crag * 0.4 + r.scree * 0.17;
        r.spread += ((span * 0.31) / LEVELS) * slope * (shelf + foothill * foothill * 1.2);
        return { x: center.x + r.x * (r.radius + r.spread), y: center.y + r.y * (r.radius + r.spread) };
      }),
    };
  });
  return {
    rings,
    depth,
    center,
    span,
    // Irregular shoulders can project beyond the bottom ring during an orbit.
    extent: [
      ...outline.map((p) => ({ ...p, z: 0 })),
      ...rings.flatMap((r) => r.points.map((p) => ({ ...p, z: r.z }))),
    ],
  };
}

function createIslandContourCache() {
  const entries = new Map();
  return (outline) => {
    let hash = 2166136261;
    for (const p of outline) {
      hash = Math.imul(hash ^ Math.round(p.x * 4), 16777619);
      hash = Math.imul(hash ^ Math.round(p.y * 4), 16777619);
    }
    const key = `${outline.length}/${hash >>> 0}`;
    const geometry = entries.get(key) ?? buildIslandContours(outline);
    entries.delete(key);
    entries.set(key, geometry);
    if (entries.size > 4) entries.delete(entries.keys().next().value);
    return geometry;
  };
}

function path(ctx, points) {
  ctx.beginPath();
  points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
}

function stroke(ctx, points, color, width = 0.7, dash = []) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.beginPath();
  points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.stroke();
  ctx.setLineDash([]);
}

/** Draw before the original top. Opaque terraces hide their rear contour lines. */
function drawIslandContours(
  ctx,
  geometry,
  project,
  { theme = {}, drawContour = globalThis.SpecimenEnvironment?.drawContourPath } = {},
) {
  const inheritedAlpha = ctx.globalAlpha ?? 1;
  ctx.save();
  ctx.lineJoin = 'miter';
  ctx.miterLimit = 2;
  const origin = project(0, 0, 0),
    unit = project(1, 0, 0);
  const zoom = Math.hypot(unit.x - origin.x, unit.y - origin.y);
  const dpr = Math.abs(ctx.getTransform?.().a ?? 1);
  let lastPeriod = ctx.getLineDash?.().length === 0 ? 0 : null,
    lastOffset = ctx.lineDashOffset;
  const setDash = (period, offset) => {
    if (period !== lastPeriod) {
      ctx.setLineDash?.(period ? [period * 0.58, period * 0.42] : []);
      lastPeriod = period;
    }
    if (offset !== lastOffset) {
      ctx.lineDashOffset = offset;
      lastOffset = offset;
    }
  };
  if (drawContour) setDash(0, 0);
  for (let i = geometry.rings.length - 1; i >= 0; i--) {
    const ring = geometry.rings[i],
      points = ring.points.map((p) => project(p.x, p.y, ring.z));
    const dash =
      globalThis.SpecimenEnvironment?.contourDashStyle(`island/${i}`, zoom, dpr) ??
      (() => {
        const period = 15 * Math.max(1e-12, zoom) * (0.8 + 0.4 * ((i * 0.754877666) % 1));
        return { period, phase: period * ((i * 0.618033989) % 1) };
      })();
    ctx.globalAlpha = inheritedAlpha;
    path(ctx, points);
    ctx.fillStyle = ring.major ? (theme.path ?? '#101E2C') : (theme.ground ?? FILL);
    ctx.fill();
    const devicePeriod = dash.period * dpr,
      x = Math.max(0, Math.min(1, (devicePeriod - 3) / 3));
    const t = x * x * (3 - 2 * x);
    const passes = [
      { solid: false, alpha: inheritedAlpha * t },
      { solid: true, alpha: inheritedAlpha * Math.max(0.32, Math.min(0.75, devicePeriod / 4)) * (1 - t) },
    ];
    for (const pass of passes) {
      if (pass.alpha < 0.01) continue;
      ctx.globalAlpha = pass.alpha;
      if (drawContour)
        drawContour(ctx, points, {
          theme,
          closed: true,
          color: ring.major ? '#A2B8C4B8' : '#8AA4B47D',
          // Shared drawContourPath interprets id as a request to fade again. Supply explicit passes instead.
          width: ring.major ? 1 : 0.55,
          id: drawContour === globalThis.SpecimenEnvironment?.drawContourPath ? undefined : `island/${i}`,
          contourId: `island/${i}`,
          zoom,
          dpr,
          origin,
          period: dash.period,
          phase: dash.phase,
          solid: pass.solid,
        });
      else {
        setDash(pass.solid ? 0 : dash.period, pass.solid ? 0 : dash.phase);
        ctx.strokeStyle = ring.major ? '#A2B8C4B8' : '#8AA4B47D';
        ctx.lineWidth = ring.major ? 1 : 0.55;
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function inside(point, polygon) {
  let hit = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i],
      b = polygon[j];
    if (a.y > point.y !== b.y > point.y && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x)
      hit = !hit;
  }
  return hit;
}

function intersects(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

const surveyState = new WeakMap();
const FLIP_HYSTERESIS = 0.14;

/** Fixed world anchors for the labelled rings: computed once per ring geometry, never per frame. */
function islandLabelAnchors(geometry) {
  let state = surveyState.get(geometry);
  if (state) return state.anchors;
  const tau = Math.PI * 2,
    center = geometry.center ?? { x: 0, y: 0 };
  const majors = geometry.rings.map((ring, index) => ({ ring, index })).filter((r) => r.ring.major);
  const anchors = majors.map(({ ring, index }, k) => {
    // Fixed bearing per level, staggered so labels never stack in one column.
    const target = Math.PI * 0.42 + k * 0.3;
    let best = 0,
      bestDelta = Infinity;
    ring.points.forEach((p, j) => {
      const angle = Math.atan2(p.y - center.y, p.x - center.x);
      const delta = Math.abs(((((angle - target) % tau) + tau + Math.PI) % tau) - Math.PI);
      if (delta < bestDelta) {
        bestDelta = delta;
        best = j;
      }
    });
    const n = ring.points.length;
    return {
      ring: index,
      vertex: best,
      level: ring.level,
      z: ring.z,
      point: ring.points[best],
      prev: ring.points[(best + n - 1) % n],
      next: ring.points[(best + 1) % n],
      flip: false,
    };
  });
  surveyState.set(geometry, { anchors, shown: false });
  return anchors;
}

/** Height labels ride fixed terrain points. They are hidden, never relocated, when covered. The
 * datum and scale flags stay false: nothing screen-placed is drawn for them. */
function drawIslandSurvey(ctx, geometry, outline, project, { width, height, exclusions = [] }) {
  const result = { labels: 0, datum: false, scale: false, placed: [] };
  if (!geometry.rings.length) return result;
  const anchors = islandLabelAnchors(geometry),
    state = surveyState.get(geometry);
  const top = outline.map((p) => project(p.x, p.y, 0));
  const rings = geometry.rings.map((r) => ({ ...r, screen: r.points.map((p) => project(p.x, p.y, r.z)) }));
  const outer = rings.at(-1).screen;
  const left = Math.min(...outer.map((p) => p.x)),
    right = Math.max(...outer.map((p) => p.x));
  // Hysteresis on the size gate so zooming across it does not flicker the whole set.
  state.shown = right - left >= (state.shown ? 140 : 160);
  if (!state.shown) return result;
  const occupied = [...exclusions];
  const room = (box) =>
    box.x > 12 &&
    box.x + box.w < width - 12 &&
    box.y > 12 &&
    box.y + box.h < height - 55 &&
    !occupied.some((b) => intersects(box, b));
  ctx.save();
  ctx.font = '10px ui-monospace, SFMono-Regular, Consolas, monospace';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  for (const anchor of anchors) {
    const i = anchor.ring,
      p = project(anchor.point.x, anchor.point.y, anchor.z);
    const a = project(anchor.prev.x, anchor.prev.y, anchor.z),
      b = project(anchor.next.x, anchor.next.y, anchor.z);
    const label = '−' + Math.abs(anchor.level).toFixed(2),
      w = ctx.measureText(label).width + 10;
    let angle = Math.atan2(b.y - a.y, b.x - a.x);
    // Keep text upright; only flip once the tangent is clearly past vertical.
    const limit = Math.PI / 2 + FLIP_HYSTERESIS;
    const wrap = (v) => {
      v %= Math.PI * 2;
      return v > Math.PI ? v - Math.PI * 2 : v < -Math.PI ? v + Math.PI * 2 : v;
    };
    let current = wrap(anchor.flip ? angle + Math.PI : angle);
    if (Math.abs(current) > limit) {
      anchor.flip = !anchor.flip;
      current = wrap(anchor.flip ? angle + Math.PI : angle);
    }
    angle = current;
    const bw = Math.abs(Math.cos(angle)) * w + Math.abs(Math.sin(angle)) * 12 + 6;
    const bh = Math.abs(Math.sin(angle)) * w + Math.abs(Math.cos(angle)) * 12 + 6;
    const box = { x: p.x - bw / 2, y: p.y - bh / 2, w: bw, h: bh };
    if (!room(box)) continue;
    // Hidden by the plateau or any higher terrace: skip, never hunt for another spot.
    if (inside(p, top) || rings.slice(0, i).some((r) => inside(p, r.screen))) continue;
    if (
      [
        { x: box.x, y: box.y },
        { x: box.x + bw, y: box.y },
        { x: box.x, y: box.y + bh },
        { x: box.x + bw, y: box.y + bh },
      ].some((corner) => inside(corner, top))
    )
      continue;
    occupied.push(box);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(angle);
    ctx.fillStyle = FILL;
    ctx.fillRect(-w / 2, -6, w, 12);
    ctx.textAlign = 'center';
    ctx.fillStyle = INK;
    ctx.fillText(label, 0, 0);
    ctx.restore();
    result.labels++;
    result.placed.push({ ring: i, vertex: anchor.vertex, x: p.x, y: p.y });
  }

  ctx.restore();
  return result;
}

function birdOpacity(time, offset = 0) {
  const phase = ((((time + offset) % 120000) + 120000) % 120000) / 120000;
  return 0.25 * (1 - Math.cos(phase * Math.PI * 2));
}

/** Seeded flock motion. Live birds keep their agent identity across updates. */
function createGardenFlock({ maxBirds = 96, trailLength = 28 } = {}) {
  const birds = new Map();
  const neighborOffsets = [
    [0, 0],
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];
  let lastTime = null,
    opacityTime = 0;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  function random(key) {
    let seed = 2166136261;
    for (const c of key) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }
  function make(key, treeId, orbiting) {
    const rand = random(key);
    const x = (rand() - 0.5) * 2,
      y = (rand() - 0.5) * 1.2;
    const bird = {
      key,
      treeId,
      rand,
      x,
      y,
      vx: (rand() - 0.5) * 0.4,
      vy: (rand() - 0.5) * 0.3,
      perched: false,
      orbiting,
      tx: x,
      ty: y,
      nextTurn: 0,
      returning: false,
      sample: 0,
      phase: rand() * 6.28,
      history: [],
      color: Math.floor(rand() * 3),
    };
    bird.fadeOffset = random(key + '/opacity')() * 120000;
    return bird;
  }
  function sync(entries) {
    const live = new Set();
    for (const entry of entries) {
      const agents = Array.isArray(entry.agents) ? entry.agents : null;
      const identities =
        agents ||
        Array.from({ length: Math.min(3, entry.count || 0) }, (_, i) => ({ id: `${entry.id}/${i}` }));
      for (const agent of identities) {
        if (!agents && live.size >= maxBirds) break;
        const key = agent.id;
        live.add(key);
        if (!birds.has(key)) birds.set(key, make(key, entry.id, !!agents));
        const bird = birds.get(key);
        bird.treeId = entry.id;
      }
    }
    for (const key of birds.keys()) if (!live.has(key)) birds.delete(key);
  }
  function advance(time, enabled, entries, selectedTreeId) {
    const dt = lastTime === null ? 0 : clamp((time - lastTime) / 1000, 0, 0.1);
    if (enabled && lastTime !== null) opacityTime += Math.max(0, time - lastTime);
    lastTime = time;
    if (!enabled || !dt) return;
    const remember = (bird) => {
      bird.sample += dt;
      if (bird.sample >= (bird.orbiting ? 0.09 : 0.06)) {
        bird.sample = 0;
        bird.history.push({ x: bird.x, y: bird.y });
        if (bird.history.length > (bird.orbiting ? Math.min(16, trailLength) : trailLength))
          bird.history.shift();
      }
    };
    // Nearby live birds repel each other even when their tree origins differ.
    const origins = new Map(entries.map((entry) => [entry.id, entry]));
    const livePositions = new Map(),
      cells = new Map(),
      cellSize = 28;
    for (const bird of birds.values())
      if (bird.orbiting) {
        const origin = origins.get(bird.treeId);
        if (!origin) continue;
        const radius = clamp(origin.width * 0.7, 16, 60);
        const position = {
          x: origin.x + bird.x * radius,
          y: origin.y - origin.height * 0.5 + bird.y * radius * 0.72,
        };
        livePositions.set(bird.key, position);
        const cell = `${Math.floor(position.x / cellSize)},${Math.floor(position.y / cellSize)}`;
        if (!cells.has(cell)) cells.set(cell, []);
        cells.get(cell).push(bird);
      }
    // History birds retain their seeded flocking; live birds roam and return home.
    const previousByTree = new Map();
    for (const bird of birds.values())
      if (!bird.orbiting) {
        const group = previousByTree.get(bird.treeId) || [];
        group.push({ ...bird });
        previousByTree.set(bird.treeId, group);
      }
    for (const bird of birds.values()) {
      if (bird.treeId === selectedTreeId) {
        // A damped pursuit recalls distant birds without teleporting them.
        const angle = time * 0.0018 + bird.phase;
        const radius = 0.9 + 0.18 * Math.sin(bird.phase * 3);
        const tx = Math.cos(angle) * radius,
          ty = Math.sin(angle) * radius * 0.8;
        bird.vx += ((tx - bird.x) * 12 + (-Math.sin(angle) * radius * 1.8 - bird.vx) * 6) * dt;
        bird.vy += ((ty - bird.y) * 12 + (Math.cos(angle) * radius * 1.44 - bird.vy) * 6) * dt;
        bird.x += bird.vx * dt;
        bird.y += bird.vy * dt;
        bird.nextTurn = 0;
        remember(bird);
        continue;
      }
      if (bird.orbiting) {
        if (time >= bird.nextTurn) {
          bird.returning = !bird.returning;
          const range = bird.returning ? 0.45 : 2.8;
          bird.tx = (bird.rand() - 0.5) * range * 2;
          bird.ty = (bird.rand() - 0.5) * range * 1.45;
          bird.nextTurn = time + 3000 + bird.rand() * 1900;
        }
        let ax = (bird.tx - bird.x) * 0.52 + Math.sin(time * 0.0007 + bird.phase) * 0.12;
        let ay = (bird.ty - bird.y) * 0.52 + Math.cos(time * 0.00059 + bird.phase) * 0.12;
        const position = livePositions.get(bird.key);
        if (position) {
          const cx = Math.floor(position.x / cellSize),
            cy = Math.floor(position.y / cellSize);
          let checked = 0;
          for (const [ox, oy] of neighborOffsets) {
            if (checked >= 24) break;
            const nearby = cells.get(`${cx + ox},${cy + oy}`) || [];
            const offset = nearby.length ? Math.floor((bird.phase / 6.28) * nearby.length) : 0;
            for (let i = 0; i < nearby.length && i < 4 && checked < 24; i++) {
              const other = nearby[(offset + i) % nearby.length];
              if (other === bird) continue;
              checked++;
              const at = livePositions.get(other.key);
              let dx = position.x - at.x,
                dy = position.y - at.y;
              if (dx === 0 && dy === 0) {
                dx = Math.cos(bird.phase - other.phase) * 0.01;
                dy = Math.sin(bird.phase - other.phase) * 0.01;
              }
              const distance = Math.hypot(dx, dy);
              if (distance > 0 && distance < 22) {
                const force = (1 - distance / 22) * 0.85;
                ax += (dx / distance) * force;
                ay += (dy / distance) * force;
              }
            }
          }
        }
        ax -= Math.max(0, Math.abs(bird.x) - 3.4) * Math.sign(bird.x) * 0.45;
        ay -= Math.max(0, Math.abs(bird.y) - 2.8) * Math.sign(bird.y) * 0.45;
        bird.vx = (bird.vx + ax * dt) * Math.exp(-0.32 * dt);
        bird.vy = (bird.vy + ay * dt) * Math.exp(-0.32 * dt);
        const speed = Math.hypot(bird.vx, bird.vy);
        if (speed > 1.7) {
          bird.vx *= 1.7 / speed;
          bird.vy *= 1.7 / speed;
        }
        bird.x = clamp(bird.x + bird.vx * dt, -4.2, 4.2);
        bird.y = clamp(bird.y + bird.vy * dt, -3.4, 3.4);
        remember(bird);
        continue;
      }
      if (time >= bird.nextTurn) {
        const excursion = bird.rand() > 0.82 ? 1.7 : 1.1;
        bird.tx = (bird.rand() - 0.5) * excursion * 2;
        bird.ty = (bird.rand() - 0.5) * 1.65;
        bird.nextTurn = time + 2400 + bird.rand() * 4400;
      }
      let ax = (bird.tx - bird.x) * 0.26,
        ay = (bird.ty - bird.y) * 0.26;
      let count = 0,
        cx = 0,
        cy = 0,
        vx = 0,
        vy = 0;
      for (const other of previousByTree.get(bird.treeId) || []) {
        if (other.key === bird.key) continue;
        const dx = bird.x - other.x,
          dy = bird.y - other.y,
          distance = Math.hypot(dx, dy);
        count++;
        cx += other.x;
        cy += other.y;
        vx += other.vx;
        vy += other.vy;
        if (distance < 0.42) {
          ax += (dx / (distance * distance + 0.02)) * 0.1;
          ay += (dy / (distance * distance + 0.02)) * 0.1;
        }
      }
      if (count) {
        ax += (cx / count - bird.x) * 0.025 + (vx / count - bird.vx) * 0.075;
        ay += (cy / count - bird.y) * 0.025 + (vy / count - bird.vy) * 0.075;
      }
      ax += Math.sin(time * 0.00039 + bird.phase + bird.y * 1.8) * 0.12;
      ay += Math.cos(time * 0.00047 + bird.phase + bird.x * 1.7) * 0.1;
      bird.vx = (bird.vx + ax * dt) * Math.exp(-0.2 * dt);
      bird.vy = (bird.vy + ay * dt) * Math.exp(-0.2 * dt);
      const speed = Math.hypot(bird.vx, bird.vy);
      if (speed > 0.8) {
        bird.vx *= 0.8 / speed;
        bird.vy *= 0.8 / speed;
      }
      bird.x = clamp(bird.x + bird.vx * dt, -2.1, 2.1);
      bird.y = clamp(bird.y + bird.vy * dt, -1.6, 1.6);
      remember(bird);
    }
  }
  function draw(ctx, entries, time, { enabled = true, trails = true, selectedTreeId = null } = {}) {
    sync(entries);
    advance(time, enabled, entries, selectedTreeId);
    const origins = new Map(entries.map((e) => [e.id, e]));
    const colors = ['#BCD4AA', '#A2C5DB', '#C3B4D4'];
    let segments = 0;
    ctx.save();
    const alpha = ctx.globalAlpha;
    for (const bird of birds.values()) {
      const origin = origins.get(bird.treeId);
      if (!origin) continue;
      const radius = clamp(origin.width * 0.7, 16, 60);
      const at = (p) => ({
        x: origin.x + p.x * radius,
        y: origin.y - origin.height * 0.5 + p.y * radius * 0.72,
      });
      const highlighted = bird.treeId === selectedTreeId;
      const color = highlighted ? '#FFF0B0' : colors[bird.color],
        head = at(bird);
      bird.screen = head;
      bird.opacity = highlighted ? 1 : birdOpacity(opacityTime, bird.fadeOffset);
      const birdAlpha = alpha * bird.opacity;
      ctx.setLineDash([3, 4]);
      ctx.lineDashOffset = 0;
      let trailDistance = 0;
      if (trails && bird.orbiting && bird.history.length > 1) {
        const first = at(bird.history[0]);
        ctx.beginPath();
        ctx.moveTo(first.x, first.y);
        for (let i = 1; i < bird.history.length; i++) {
          const point = at(bird.history[i]);
          ctx.lineTo(point.x, point.y);
          segments++;
        }
        ctx.lineTo(head.x, head.y);
        ctx.strokeStyle = color;
        ctx.globalAlpha = birdAlpha * 0.42;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      } else if (trails)
        for (let i = 1; i < bird.history.length; i++) {
          const a = at(bird.history[i - 1]),
            b = at(bird.history[i]);
          ctx.lineDashOffset = -trailDistance;
          trailDistance += Math.hypot(b.x - a.x, b.y - a.y);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.strokeStyle = color;
          ctx.globalAlpha = birdAlpha * (0.025 + Math.pow(i / bird.history.length, 1.7) * 0.3);
          ctx.lineWidth = 0.7 + (i / bird.history.length) * 0.4;
          ctx.stroke();
          segments++;
        }
      ctx.setLineDash([]);
      ctx.lineDashOffset = 0;
      ctx.save();
      ctx.translate(head.x, head.y);
      ctx.rotate(Math.atan2(bird.vy * 0.72, bird.vx));
      const size = bird.orbiting
        ? clamp(origin.width * 0.07, 2.7, 4.5)
        : clamp(origin.width * 0.055, 1.5, 3.1);
      ctx.globalAlpha = birdAlpha;
      ctx.fillStyle = color;
      if (highlighted) {
        ctx.shadowColor = '#FFD978';
        ctx.shadowBlur = 9;
      }
      ctx.beginPath();
      ctx.moveTo(size * 1.7, 0);
      ctx.lineTo(-size, -size * 0.72);
      ctx.lineTo(-size * 0.4, 0);
      ctx.lineTo(-size, size * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    return { birds: birds.size, segments, cap: maxBirds };
  }
  return {
    draw,
    clear() {
      birds.clear();
      lastTime = null;
      opacityTime = 0;
    },
    state: () =>
      [...birds.values()].map(
        ({ key, treeId, x, y, vx, vy, perched, screen, history, opacity, fadeOffset }) => ({
          key,
          treeId,
          x,
          y,
          vx,
          vy,
          perched,
          screen,
          opacity,
          fadeOffset,
          trailPoints: history.length,
        }),
      ),
  };
}

const weather = (() => {
  /** Seeded geometry and a shared arrival clock. No image assets or animation loop. */
  const ARRIVAL_DURATION_MS = 14000;
  const CLOUD_PALETTE = Object.freeze({
    background: '#23538B',
    coral: '#FA947F',
    peach: '#FFC798',
    blue: '#8A9FEB',
    cyan: '#8CDCDD',
    violet: '#C5A8EB',
    rain: '#FFD2A4',
    lightning: '#B6FFFF',
    trunk: '#232F59',
  });
  const TAU = Math.PI * 2;
  const ARRIVAL_SPEEDS = new Set([1, 2, 5, 10]);
  const OUTLINE_DIRECTIONS = Array.from({ length: 96 }, (_, index) => {
    const angle = (index / 96) * TAU;
    return { x: Math.cos(angle), y: Math.sin(angle) };
  });
  const clamp = (n) => Math.max(0, Math.min(1, n));
  const ease = (n) => {
    const t = clamp(n);
    return t * t * (3 - 2 * t);
  };

  function seededRandom(seed) {
    let h = 2166136261;
    for (const character of String(seed)) h = Math.imul(h ^ character.charCodeAt(0), 16777619);
    return () => {
      h += 0x6d2b79f5;
      let t = Math.imul(h ^ (h >>> 15), h | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** Radial outer boundary of circular lobes and contour nodes. */
  function outlineOf(circles, count = 96) {
    const directions =
      count === 96
        ? OUTLINE_DIRECTIONS
        : Array.from({ length: count }, (_, index) => {
            const angle = (index / count) * TAU;
            return { x: Math.cos(angle), y: Math.sin(angle) };
          });
    const radii = new Float64Array(count);
    for (const circle of circles) {
      const distance = Math.hypot(circle.x, circle.y);
      let first = 0,
        last = count - 1;
      if (distance > circle.r * (1 + 1e-12)) {
        // Only rays facing an external circle can extend the positive boundary.
        const angle = Math.atan2(circle.y, circle.x),
          span = Math.asin(circle.r / distance);
        first = Math.floor(((angle - span) / TAU) * count);
        last = Math.min(first + count - 1, Math.ceil(((angle + span) / TAU) * count));
      }
      for (let ray = first; ray <= last; ray++) {
        const index = ((ray % count) + count) % count;
        const { x: dx, y: dy } = directions[index];
        const along = circle.x * dx + circle.y * dy;
        const cross = circle.x * dy - circle.y * dx;
        const discriminant = circle.r * circle.r - cross * cross;
        if (discriminant >= 0) radii[index] = Math.max(radii[index], along + Math.sqrt(discriminant));
      }
    }
    return directions.map((direction, i) => ({ x: direction.x * radii[i], y: direction.y * radii[i] }));
  }

  function createCloud(seed = 'garden', { layers = 5, extrusion = 26 } = {}) {
    const random = seededRandom(seed);
    const count = Math.max(3, Math.min(6, Math.round(Number(layers) || 5)));
    const depth = Math.max(8, Math.min(40, Number(extrusion) || 26));
    const colors = ['coral', 'cyan', 'violet', 'peach', 'coral', 'blue'];
    const plates = Array.from({ length: count }, (_, index) => {
      const circles = [{ x: 0, y: 0, r: 41 }];
      const lobes = 5 + Math.floor(random() * 3),
        phase = random() * TAU;
      for (let i = 0; i < lobes; i++) {
        const angle = phase + (i / lobes) * TAU;
        const distance = 31 + random() * 14;
        circles.push({
          x: Math.cos(angle) * distance * 1.18,
          y: Math.sin(angle) * distance,
          r: 22 + random() * 17,
        });
      }
      return {
        outline: outlineOf(circles),
        x: Math.sin(index * 2.15) * 20 + (random() - 0.5) * 8,
        y: Math.cos(index * 1.9) * 12,
        z: 162 + index * 20,
        size: 1.15 - index * 0.09,
        thickness: depth * (0.85 + random() * 0.25),
        color: colors[index],
        phase: random() * TAU,
        hole: index === 0 || index === 2,
      };
    });
    const drops = Array.from({ length: 62 }, () => ({
      x: (random() - 0.5) * 114,
      y: (random() - 0.5) * 78,
      phase: random(),
      speed: 0.75 + random() * 0.45,
      length: 5 + random() * 7,
    }));
    const bolt = [{ x: 60, y: -18, z: 191 }];
    for (let i = 1; i <= 5; i++) bolt.push({ x: 60 + (random() - 0.5) * 18, y: -18, z: 191 - i * 10 });
    return { seed: String(seed), plates, drops, bolt };
  }

  /** Pure sampling supports pause, seek, replay and deterministic future live arrivals. */
  function sampleArrival(elapsedMs, { reducedMotion = false } = {}) {
    const t = Math.max(0, Number.isFinite(elapsedMs) ? elapsedMs : 0);
    if (reducedMotion)
      return {
        elapsed: t,
        phase: 'settled',
        cloud: 0,
        rain: 0,
        lightning: 0,
        disperse: 1,
        trunk: 1,
        branches: 1,
        crown: 1,
        active: false,
      };
    const disperse = ease((t - 11000) / 3000);
    return {
      elapsed: t,
      phase:
        t < 3000 ? 'Gather' : t < 5000 ? 'Rain' : t < 11000 ? 'Grow' : t < 14000 ? 'Disperse' : 'Settled',
      cloud: ease(t / 3000) * (1 - disperse),
      rain: ease((t - 3000) / 1500) * (1 - ease((t - 10000) / 2000)),
      // One gentle, local pulse. No full-screen flash or repeated strobe.
      lightning: ease((t - 6600) / 250) * (1 - ease((t - 6850) / 450)),
      disperse,
      trunk: ease((t - 3200) / 3300),
      branches: ease((t - 4700) / 4100),
      crown: ease((t - 6500) / 4500),
      active: t < ARRIVAL_DURATION_MS,
    };
  }

  /** Orthographic projection, with optional genuine yaw around a vertical axis. */
  function projectPoint(point, { x = 0, y = 0, scale = 1, yaw = -0.25 } = {}) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    return {
      x: x + (point.x * c - point.y * s) * scale,
      y: y + ((point.x * s + point.y * c) * 0.44 - (point.z || 0)) * scale,
    };
  }

  function path(ctx, points) {
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
  }

  /** Caller owns transforms, timing and clearing. Texture, if supplied, is code-generated. */
  function drawCloud(
    ctx,
    cloud,
    state,
    view = {},
    { texture = null, opacity = 1, growth = 'scale', lightning = 'fork' } = {},
  ) {
    if (state.cloud <= 0) return { plates: 0, drops: 0 };
    const project = (point) => projectPoint(point, view),
      unit = view.scale || 1;
    const previousAlpha = ctx.globalAlpha;
    ctx.save();
    ctx.lineCap = 'round';
    let drawnDrops = 0;
    if (state.rain > 0) {
      ctx.strokeStyle = CLOUD_PALETTE.rain;
      ctx.lineWidth = Math.max(0.5, 0.55 * unit);
      for (const drop of cloud.drops) {
        const f = ((state.elapsed / 1350) * drop.speed + drop.phase) % 1;
        const z = 151 * (1 - f);
        const a = project({ x: drop.x, y: drop.y, z });
        const b = project({ x: drop.x, y: drop.y, z: Math.min(151, z + drop.length) });
        ctx.globalAlpha = previousAlpha * opacity * state.rain * (0.28 + Math.sin(f * Math.PI) * 0.46);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        if (f > 0.94) {
          const p = project({ x: drop.x, y: drop.y, z: 0 });
          ctx.globalAlpha *= (1 - f) / 0.06;
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, unit * (2 + (f - 0.94) * 60), unit, 0, 0, TAU);
          ctx.stroke();
        }
        drawnDrops++;
      }
    }
    let drawnPlates = 0;
    cloud.plates.forEach((plate, index) => {
      const shape = growth === 'shape';
      const grow = shape ? plate.progress : ease((state.elapsed - index * 220) / (2100 + index * 100));
      if (grow <= 0) return;
      const offsetScale = shape ? 1 : grow;
      const spread = plate.size * (shape ? 1 : grow) * (1 + state.disperse * 0.2);
      const drift = state.disperse * (index % 2 ? 30 : -30);
      const rise = (1 - grow) * 22 - state.disperse * 20;
      const breathe = Math.sin(state.elapsed / 2800 + plate.phase) * 1.1 * state.cloud;
      const points = plate.outline.map((p) => ({
        x: p.x * spread + plate.x * offsetScale + drift,
        y: p.y * spread + plate.y * offsetScale,
        z: plate.z - rise + breathe,
      }));
      const top = points.map(project),
        bottom = points.map((p) => project({ ...p, z: p.z - plate.thickness * grow }));
      const alpha = opacity * state.cloud;
      // Front walls are continuous extruded strips, not a drop shadow or flat outline.
      // Their opacity and bottom rims make the volume readable through transparency.
      ctx.fillStyle = CLOUD_PALETTE[plate.color];
      const strips = [];
      let strip = [];
      for (let i = 0; i < top.length; i++) {
        const j = (i + 1) % top.length;
        if (top[j].x < top[i].x) {
          if (!strip.length) strip.push(i);
          strip.push(j);
        } else if (strip.length) {
          strips.push(strip);
          strip = [];
        }
      }
      if (strip.length) strips.push(strip);
      for (const indices of strips) {
        ctx.globalAlpha = previousAlpha * alpha * 0.58;
        path(ctx, [
          ...indices.map((i) => top[i]),
          ...indices
            .slice()
            .reverse()
            .map((i) => bottom[i]),
        ]);
        ctx.fill();
        ctx.save();
        ctx.clip();
        ctx.globalAlpha = previousAlpha * alpha * 0.12;
        ctx.fillStyle = '#18396B';
        ctx.fill();
        ctx.restore();
        ctx.globalAlpha = previousAlpha * alpha * 0.64;
        ctx.strokeStyle = CLOUD_PALETTE[plate.color];
        ctx.lineWidth = Math.max(0.65, unit * 0.8);
        ctx.beginPath();
        indices.forEach((i, n) =>
          n ? ctx.lineTo(bottom[i].x, bottom[i].y) : ctx.moveTo(bottom[i].x, bottom[i].y),
        );
        ctx.stroke();
        for (const i of [indices[0], indices.at(-1)]) {
          ctx.beginPath();
          ctx.moveTo(top[i].x, top[i].y);
          ctx.lineTo(bottom[i].x, bottom[i].y);
          ctx.stroke();
        }
      }
      path(ctx, top);
      const holeCenter = project({
        x: plate.x * offsetScale + drift + 13 * spread,
        y: plate.y * offsetScale + 3 * spread,
        z: plate.z - rise + breathe,
      });
      const hole = plate.hole && (!shape || grow >= 0.8);
      if (hole) {
        ctx.moveTo(holeCenter.x + 14 * spread * unit, holeCenter.y);
        ctx.ellipse(holeCenter.x, holeCenter.y, 14 * spread * unit, 7 * spread * unit, 0, 0, TAU);
      }
      ctx.fillStyle = CLOUD_PALETTE[plate.color];
      ctx.globalAlpha = previousAlpha * alpha * 0.48;
      ctx.fill('evenodd');
      if (texture) {
        ctx.save();
        ctx.clip('evenodd');
        const left = Math.min(...top.map((p) => p.x)),
          upper = Math.min(...top.map((p) => p.y));
        const width = Math.max(...top.map((p) => p.x)) - left,
          height = Math.max(...top.map((p) => p.y)) - upper;
        ctx.globalAlpha = previousAlpha * alpha * 0.15;
        ctx.drawImage(texture, left, upper, width, height);
        ctx.restore();
      }
      ctx.globalAlpha = previousAlpha * alpha * 0.86;
      ctx.strokeStyle = index % 2 ? CLOUD_PALETTE.cyan : CLOUD_PALETTE.peach;
      ctx.lineWidth = Math.max(0.6, unit * 0.7);
      ctx.stroke();
      if (hole) {
        const rx = 14 * spread * unit,
          ry = 7 * spread * unit,
          depth = plate.thickness * grow * unit;
        ctx.save();
        // Clip the shaft to its top opening. The far inner wall reveals the depth.
        ctx.beginPath();
        ctx.ellipse(holeCenter.x, holeCenter.y, rx, ry, 0, 0, TAU);
        ctx.clip();
        ctx.beginPath();
        ctx.ellipse(holeCenter.x, holeCenter.y, rx, ry, 0, Math.PI, TAU);
        ctx.lineTo(holeCenter.x + rx, holeCenter.y + depth);
        ctx.ellipse(holeCenter.x, holeCenter.y + depth, rx, ry, 0, 0, -Math.PI, true);
        ctx.closePath();
        ctx.fillStyle = CLOUD_PALETTE[plate.color];
        ctx.globalAlpha = previousAlpha * alpha * 0.68;
        ctx.fill();
        ctx.strokeStyle = CLOUD_PALETTE.peach;
        ctx.globalAlpha = previousAlpha * alpha * 0.55;
        ctx.lineWidth = Math.max(0.6, unit * 0.7);
        ctx.stroke();
        ctx.restore();
      }
      drawnPlates++;
    });
    if (lightning !== 'none' && state.lightning > 0) {
      ctx.globalAlpha = previousAlpha * opacity * state.lightning * 0.8;
      ctx.strokeStyle = CLOUD_PALETTE.lightning;
      ctx.lineWidth = Math.max(0.8, 1.15 * unit);
      const points = cloud.bolt.map(project);
      ctx.beginPath();
      points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      const fork = points[2];
      ctx.moveTo(fork.x, fork.y);
      ctx.lineTo(fork.x + 11 * unit, fork.y + 5 * unit);
      ctx.lineTo(fork.x + 17 * unit, fork.y + 15 * unit);
      ctx.stroke();
    }
    ctx.restore();
    return { plates: drawnPlates, drops: drawnDrops };
  }

  /** Bounded arrival queue; stable identifiers prevent repeats during dataset updates. */
  function createCloudArrivals({ cap = 3, cloudFactory = createCloud, onComplete = null } = {}) {
    const limit = Math.max(1, Math.min(3, Math.floor(Number(cap) || 3)));
    let seen = null,
      active = [],
      time = 0;
    return {
      sync(items, { animate = true, reset = false } = {}) {
        const ids = new Set(items.map((item) => item.id));
        if (reset || !seen || !animate) {
          active = [];
          seen = ids;
          return;
        }
        active = active.filter((item) => ids.has(item.id));
        const projects = new Set(active.map((item) => item.projectId));
        for (const item of items
          .slice()
          .sort(
            (a, b) =>
              (Number(b.priority) || 0) - (Number(a.priority) || 0) ||
              String(a.id).localeCompare(String(b.id)),
          )) {
          if (seen.has(item.id) || active.length >= limit || projects.has(item.projectId)) continue;
          active.push({
            id: item.id,
            projectId: item.projectId,
            start: time,
            cloud: cloudFactory(item.id),
          });
          projects.add(item.projectId);
        }
        seen = ids;
      },
      advance(deltaMs, { playing = true, hidden = false, reducedMotion = false, speed = 1 } = {}) {
        if (reducedMotion) {
          active = [];
          return;
        }
        if (!playing || hidden) return;
        time +=
          Math.max(0, Number.isFinite(deltaMs) ? deltaMs : 0) * (ARRIVAL_SPEEDS.has(speed) ? speed : 1);
        active = active.filter((item) => {
          if (time - item.start < ARRIVAL_DURATION_MS) return true;
          onComplete?.(item.id);
          return false;
        });
      },
      entries: () => active.map((item) => ({ ...item, state: sampleArrival(time - item.start) })),
      clear() {
        seen = null;
        active = [];
        time = 0;
      },
      settle() {
        active = [];
      },
      get active() {
        return active.length > 0;
      },
    };
  }

  return { createCloud, projectPoint };
})();
