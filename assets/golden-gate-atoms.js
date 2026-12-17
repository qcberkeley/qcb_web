/*
  Quantum Golden Gate: neutral-atom stage.
  One population of atoms is re-sorted, section by section, into a sequence of
  formations. Each formation lives in a [data-form] slot in the page; slots in
  sections drift at their own parallax rate, dividers ride with the page.
  Atom i always takes the i-th point of each formation (points are ranked left
  to right), so every change reads as one coherent sweep across the screen.
*/

const motion = window.matchMedia('(prefers-reduced-motion: reduce)');

const WHITE = [0.89, 0.9, 0.95];
const GOLD = [0.937, 0.824, 0.596];
const ROSE = [0.957, 0.639, 0.769];
const MINT = [0.561, 0.89, 0.773];

const INTRO_HOLD = 0.3;
const INTRO_SORT = 2.35;
const SWEEP = 0.46;

const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
const smooth = (t) => t * t * (3 - 2 * t);
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* Collects points in design units (scale U, offset ox/oy) spaced `sp` px apart. */
function builder(sp, U = 1, ox = 0, oy = 0) {
  const pts = [];
  const seen = new Set();
  const cell = sp * 0.62;
  const col = (c, ...args) => (typeof c === 'function' ? c(...args) : c);

  const add = (ux, uy, c, a = 1, s = 1, dyn = null) => {
    const x = ux * U + ox;
    const y = uy * U + oy;
    if (!dyn) {
      const key = `${Math.round(x / cell)},${Math.round(y / cell)}`;
      if (seen.has(key)) return;
      seen.add(key);
    }
    pts.push({ x, y, c, a, s: s * sp * 1.5, dyn });
  };
  const line = (x0, y0, x1, y1, c, a = 1, s = 1, gap = 1) => {
    const n = Math.max(1, Math.round((Math.hypot(x1 - x0, y1 - y0) * U) / (sp * gap)));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      add(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, col(c, t), a, s);
    }
  };
  const curve = (fx, fy, t0, t1, c, a = 1, s = 1, gap = 1) => {
    const M = 1600;
    const step = sp * gap;
    let px = fx(t0);
    let py = fy(t0);
    let acc = 0;
    add(px, py, col(c, t0), a, s);
    for (let i = 1; i <= M; i++) {
      const t = t0 + ((t1 - t0) * i) / M;
      const x = fx(t);
      const y = fy(t);
      acc += Math.hypot(x - px, y - py) * U;
      if (acc >= step) {
        add(x, y, col(c, t), a, s);
        acc = 0;
      }
      px = x;
      py = y;
    }
  };
  const rect = (x0, y0, x1, y1, c, a, s, gap) => {
    line(x0, y0, x1, y0, c, a, s, gap);
    line(x1, y0, x1, y1, c, a, s, gap);
    line(x1, y1, x0, y1, c, a, s, gap);
    line(x0, y1, x0, y0, c, a, s, gap);
  };
  const ring = (cx, cy, r, c, a, s, gap) =>
    curve((t) => cx + Math.cos(t) * r, (t) => cy + Math.sin(t) * r, 0, Math.PI * 2, c, a, s, gap);
  const fill = (inside, x0, y0, x1, y1, c, a = 1, s = 1, gap = 1) => {
    const step = (sp * gap) / U;
    for (let y = y0; y <= y1; y += step) {
      for (let x = x0; x <= x1; x += step) if (inside(x, y)) add(x, y, col(c, x, y), a, s);
    }
  };
  return { pts, add, line, curve, rect, ring, fill };
}

/* ── Formations ──────────────────────────────────────────────────── */

function arrayPitch(w, h) {
  return Math.max(4.6, Math.min(w, h) * 0.445 / 52);
}

function genArray(w, h, sp, rand) {
  const r = Math.min(w, h) * 0.445;
  const pitch = arrayPitch(w, h);
  const B = builder(pitch);
  const n = Math.round(r / pitch);
  for (let j = -n; j <= n; j++) {
    for (let i = -n; i <= n; i++) {
      const radius2 = (i * i + j * j) / (n * n);
      if (radius2 > 1 || rand() >= 0.5) continue;
      // Fixed variations in collection efficiency and spot width across the field.
      const light = (0.43 + rand() * 0.78) * (1 - 0.24 * radius2);
      B.add(i * pitch, j * pitch, WHITE, light, 0.69 + 0.18 * rand() + 0.07 * radius2);
    }
  }
  return B.pts;
}

function genBridge(w, h, sp) {
  const U = Math.min(w / 1010, h / 470);
  const B = builder(sp, U, 0, 41 * U);
  const cable = (x) => 18 - 244 * (x / 280) ** 2;
  const side = (ax) => 52 - 278 * ((470 - ax) / 190) ** 1.7;
  const towerLine = mix(GOLD, WHITE, 0.1);

  for (const sx of [-280, 280]) {
    [[150, 60, 19], [60, -20, 17], [-20, -100, 15], [-100, -170, 13], [-170, -226, 11]].forEach(([y0, y1, hw]) => {
      B.line(sx - hw, y0, sx - hw, y1, towerLine);
      B.line(sx + hw, y0, sx + hw, y1, towerLine);
      B.line(sx - hw, y1, sx + hw, y1, towerLine);
      B.rect(sx - hw + 6, y1 + 9, sx + hw - 6, y0 - 9, GOLD, 0.4, 0.75);
    });
    B.rect(sx - 26, 150, sx + 26, 166, GOLD, 0.75);
    B.line(sx - 7, -233, sx + 7, -233, GOLD);
    B.add(sx, -248, ROSE, 1, 1.35);
  }

  const cableCol = (x) => mix(ROSE, GOLD, smooth(Math.min(1, Math.abs(x) / 280)));
  for (const off of [0, 4.5]) B.curve((t) => t, (t) => cable(t) + off, -280, 280, cableCol, 1, 1, 0.9);
  for (const sgn of [-1, 1]) {
    for (const off of [0, 4.5]) {
      B.curve((t) => sgn * t, (t) => side(t) + off, 280, 470, (t) => mix(GOLD, WHITE, ((t - 280) / 190) * 0.5), 1, 1, 0.9);
    }
  }

  for (const [x, y] of [[-150, cable(150)], [150, cable(150)], [-378, side(378)], [378, side(378)]]) {
    B.ring(x, y + 2, 9, GOLD, 1, 0.85, 0.8);
  }
  B.fill((x, y) => Math.hypot(x, y - 22) < 7, -7, 15, 7, 29, ROSE, 1, 0.9, 0.9);

  B.line(-505, 60, 505, 60, MINT, 0.95);
  B.line(-505, 74, 505, 74, MINT, 0.7);
  for (let x = -500; x < 500; x += 13) {
    B.line(x, 74, x + 6.5, 60, MINT, 0.42, 0.75);
    B.line(x + 6.5, 60, x + 13, 74, MINT, 0.42, 0.75);
  }

  for (let x = -273; x <= 273; x += 13) {
    if (Math.abs(Math.abs(x) - 280) < 14) continue;
    B.line(x, cable(x) + 7, x, 58, WHITE, 0.38, 0.7, 1.15);
  }
  for (const sgn of [-1, 1]) {
    for (let ax = 293; ax <= 462; ax += 13) B.line(sgn * ax, side(ax) + 7, sgn * ax, 58, WHITE, 0.38, 0.7, 1.15);
    const poly = [[456, 46], [486, 46], [500, 150], [448, 150]].map(([x, y]) => [x * sgn, y]);
    poly.forEach((p, k) => {
      const q = poly[(k + 1) % 4];
      B.line(p[0], p[1], q[0], q[1], WHITE, 0.5, 0.85);
    });
  }

  // Precessing spins: a particle, its precession cone and a moment arrow through it.
  for (const [cx, cy, L, c, dir, ph] of [[0, -142, 80, GOLD, 1, 0], [-402, -104, 38, ROSE, 1, 2.1], [394, -84, 34, MINT, -1, 4.2]]) {
    const th = 0.42;
    const flat = 0.3;
    const rim = cy - dir * L * Math.cos(th);
    B.ring(cx, cy, L * 0.2, c, 0.75, 0.8, 0.9);
    B.add(cx, cy, mix(WHITE, c, 0.4), 1.2, L > 50 ? 2.6 : 1.9);
    B.curve((t) => cx + Math.cos(t) * L * Math.sin(th), (t) => rim + Math.sin(t) * L * Math.sin(th) * flat,
      0, Math.PI * 2, c, 0.6, 0.8, 1.2);
    const spin = { cx, cy, L, th, flat, dir, ph };
    const n = Math.max(5, Math.round((L * 1.45 * U) / (sp * 0.7)));
    for (let i = 0; i <= n; i++) B.add(cx, cy, c, 1, 1, { ...spin, t: 'shaft', u: -0.45 + (1.45 * i) / n });
    for (let k = 1; k <= 4; k++) {
      for (const side of [-1, 1]) B.add(cx, cy, c, 1, 1, { ...spin, t: 'head', k, side });
    }
  }
  B.add(-438, -82, ROSE, 0.9, 1.1);
  B.add(412, -28, MINT, 0.9, 1.1);
  // A tilted, grazing orbit as on the event mark.
  const orbitX = t => Math.cos(t) * 451;
  const orbitY = t => -34 + Math.sin(t) * 162 - Math.cos(t) * 91;
  B.curve(orbitX, orbitY, 0, Math.PI * 2, t => mix(ROSE, MINT, .5 + .5 * Math.sin(t)), 0.58, 0.74, 1.75);
  for (const t of [0.45, 2.28, 4.36, 5.9]) B.add(orbitX(t), orbitY(t), t < 3 ? MINT : ROSE, 1.1, 1.55);
  B.line(-505, 168, 505, 168, MINT, 0.35, 0.72, 1.65);
  for (const x of [-378, -150, 0, 150, 378]) {
    B.ring(x, 67, x ? 14 : 19, ROSE, 1.16, 1, .8);
    B.add(x, 67, WHITE, 1, 1.05);
  }
  return B.pts;
}

function dynBridge(f, T) {
  const { U, oy, step } = f.meta;
  for (const { i, d } of f.dyn) {
    const phi = d.ph + T * 1.15;
    const vx = Math.sin(d.th) * Math.cos(phi) * d.L;
    const vy = -d.dir * Math.cos(d.th) * d.L + Math.sin(d.th) * Math.sin(phi) * d.flat * d.L;
    let x = d.cx + vx;
    let y = d.cy + vy;
    if (d.t === 'shaft') {
      x = d.cx + vx * d.u;
      y = d.cy + vy * d.u;
    } else {
      const len = Math.hypot(vx, vy);
      const back = d.k * step;
      x -= (vx / len) * back + (vy / len) * d.side * back * 0.62;
      y -= (vy / len) * back - (vx / len) * d.side * back * 0.62;
    }
    f.lx[i] = x * U;
    f.ly[i] = y * U + oy;
    f.a[i] = 0.82 + 0.22 * Math.sin(phi);
  }
}

function genSphere(w, h, sp) {
  const r = Math.min(w, h) * 0.38;
  const tilt = 0.38;
  const B = builder(sp);
  const n = Math.max(300, Math.min(1500, Math.round((4 * Math.PI * r * r) / (sp * 2.4) ** 2)));
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n;
    const rad = Math.sqrt(1 - y * y);
    const x = Math.cos(i * golden) * rad;
    const z = Math.sin(i * golden) * rad;
    B.add(x * r, -y * r, mix(WHITE, MINT, 0.42 - 0.4 * y), 0.5, 0.8, { t: 'surf', x, y, z });
  }
  B.ring(0, 0, r, WHITE, 0.5, 0.8, 1.2);
  B.curve((t) => Math.cos(t) * r, (t) => Math.sin(t) * r * Math.sin(tilt), 0, Math.PI * 2, GOLD, 1, 1, 1.15);
  const th = 0.85;
  B.curve((t) => Math.cos(t) * r * Math.sin(th), (t) => -r * Math.cos(th) * Math.cos(tilt) + Math.sin(t) * r * Math.sin(th) * Math.sin(tilt),
    0, Math.PI * 2, ROSE, 0.72, 0.86, 1.35);
  B.line(0, -r * 1.22, 0, r * 1.22, WHITE, 0.3, 0.7, 1.8);
  for (const sgn of [-1, 1]) B.ring(0, sgn * r * Math.cos(tilt), sp * 1.8, MINT, 0.9, 0.8, 0.8);
  const steps = Math.round(r / (sp * 0.9));
  for (let i = 1; i <= steps; i++) B.add(0, 0, ROSE, 1.15, 1.3, { t: 'vec', u: i / steps });
  for (let k = 0; k < 12; k++) B.add(0, 0, ROSE, 1, 0.85, { t: 'tip', ang: (k / 12) * Math.PI * 2 });
  return B.pts;
}

function dynSphere(f, T) {
  const r = f.meta.r;
  const tilt = 0.38;
  const ca = Math.cos(tilt);
  const sa = Math.sin(tilt);
  const spin = T * 0.22;
  const cs = Math.cos(spin);
  const ss = Math.sin(spin);
  const th = 0.85;
  const phi = T * 0.7;
  const v = [Math.sin(th) * Math.cos(phi), Math.cos(th), Math.sin(th) * Math.sin(phi)];
  const proj = (X, Y, Z) => [X * r, -(Y * ca - Z * sa) * r, Z * ca + Y * sa];
  const tip = proj(v[0], v[1], v[2]);
  for (const { i, d } of f.dyn) {
    if (d.t === 'surf') {
      const X = d.x * cs - d.z * ss;
      const Z = d.x * ss + d.z * cs;
      const [x, y, depth] = proj(X, d.y, Z);
      const k = (depth + 1) / 2;
      f.lx[i] = x;
      f.ly[i] = y;
      f.a[i] = 0.09 + 0.71 * k * k;
      f.sz[i] = f.meta.base * (1.3 - 0.8 * k + 0.62 * k * k);
    } else if (d.t === 'vec') {
      f.lx[i] = tip[0] * d.u;
      f.ly[i] = tip[1] * d.u;
    } else {
      f.lx[i] = tip[0] + Math.cos(d.ang) * f.meta.tipR;
      f.ly[i] = tip[1] + Math.sin(d.ang) * f.meta.tipR;
    }
  }
}

function genRings(w, h, sp) {
  const rho = Math.min(w, h) * 0.29;
  const B = builder(sp);
  const steps = Math.round((Math.PI * 2 * rho) / (sp * 0.95));
  for (const which of [0, 1]) {
    for (let k = 0; k < steps; k++) {
      const ang = (k / steps) * Math.PI * 2;
      for (let b = 0; b < 8; b++) {
        const strand = ang * 3 + b * Math.PI / 4;
        const c = mix(which ? MINT : ROSE, GOLD, 0.16 * (1 + Math.cos(strand)));
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        B.add(rho * (which - 0.5 + ca), rho * sa, c, 1, 0.8, { which, ca, sa, radial: Math.cos(strand), axial: Math.sin(strand) });
      }
    }
  }
  return B.pts;
}

function dynRings(f, T) {
  const { rho, tube } = f.meta;
  const om = 0.67 + 0.42 * Math.sin(T * 0.32);
  const co = Math.cos(om);
  const so = Math.sin(om);
  const tl = 0.65 + 0.19 * Math.sin(T * 0.23);
  const ct = Math.cos(tl);
  const st = Math.sin(tl);
  const reach = rho * 1.7;
  for (const { i, d } of f.dyn) {
    const rr = rho + tube * d.radial;
    const off = tube * d.axial;
    const { ca, sa } = d;
    let X;
    let Y;
    let Z;
    if (d.which === 0) {
      X = -rho / 2 + rr * ca;
      Y = rr * sa;
      Z = off;
    } else {
      X = rho / 2 + rr * ca;
      Y = off;
      Z = rr * sa;
    }
    const X1 = X * co + Z * so;
    const Z1 = -X * so + Z * co;
    const Y2 = Y * ct - Z1 * st;
    const Z2 = Y * st + Z1 * ct;
    const k = clamp01((Z2 / reach + 1) / 2);
    f.lx[i] = X1;
    f.ly[i] = -Y2;
    f.a[i] = 0.19 + 0.88 * k * k;
    f.sz[i] = f.meta.base * (0.89 + 0.43 * k);
  }
}

function genCampanile(w, h, sp) {
  const U = Math.min(h / 1220, w / 260);
  const B = builder(sp, U, 0, -412 * U);
  const C = mix(WHITE, GOLD, 0.3);

  B.rect(-78, 962, 78, 1000, C, 0.85);
  B.line(-60, 962, -60, 302, C);
  B.line(60, 962, 60, 302, C);
  B.line(-42, 950, -42, 312, C, 0.42, 0.75);
  B.line(42, 950, 42, 312, C, 0.42, 0.75);
  for (const [ya, yb] of [[905, 860], [790, 745], [675, 630], [560, 515], [445, 400]]) B.rect(-6, yb, 6, ya, GOLD, 0.6, 0.75);
  for (let y = 900; y > 320; y -= 58) {
    B.line(-58, y, -46, y, C, 0.25, 0.7);
    B.line(46, y, 58, y, C, 0.25, 0.7);
  }
  B.fill((x, y) => Math.abs(x) < 38 && y > 320 && y < 950, -38, 320, 38, 950, C, 0.2, 0.65, 1.7);
  B.fill((x, y) => Math.abs(x) > 44 && Math.abs(x) < 58 && y > 320 && y < 950, -58, 320, 58, 950, C, 0.12, 0.6, 2);

  B.line(-66, 302, 66, 302, GOLD);
  B.line(-66, 196, 66, 196, GOLD);
  B.line(-62, 302, -62, 196, C);
  B.line(62, 302, 62, 196, C);
  B.ring(0, 249, 34, GOLD, 1, 0.9, 0.85);
  B.fill((x, y) => Math.hypot(x, y - 249) < 22, -22, 227, 22, 271, GOLD, 0.16, 0.6, 1.6);
  for (let k = 0; k < 7; k++) {
    const r = 106 + k * 38;
    const gap = Math.asin(Math.min(1, 13 / (r * U)));
    B.curve(t => r * Math.cos(t), t => 249 + r * Math.sin(t), gap, 2 * Math.PI - gap,
      mix(ROSE, GOLD, k / 6), .65 - .077 * k, .85, 1.9);
  }
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    B.line(Math.sin(a) * 25, 249 - Math.cos(a) * 25, Math.sin(a) * 30, 249 - Math.cos(a) * 30, GOLD, 0.8, 0.75);
  }
  for (const [hand, len] of [['h', 15], ['m', 24]]) {
    const n = Math.max(2, Math.round((len * U) / (sp * 0.85)));
    for (let i = 1; i <= n; i++) B.add(0, 249, ROSE, 1, 0.85, { t: hand, u: (i / n) * len });
  }
  B.add(0, 249, ROSE, 1, 1.1);

  B.line(-72, 188, 72, 188, C);
  B.line(-60, 188, -60, 58, C);
  B.line(60, 188, 60, 58, C);
  for (const ax of [-26, 26]) {
    B.line(ax - 15, 172, ax - 15, 98, GOLD, 0.8);
    B.line(ax + 15, 172, ax + 15, 98, GOLD, 0.8);
    B.curve((t) => ax + Math.cos(t) * 15, (t) => 98 - Math.sin(t) * 15, 0, Math.PI, GOLD, 0.8);
    B.line(ax - 15, 172, ax + 15, 172, GOLD, 0.6);
  }
  B.line(-74, 58, 74, 58, C);
  B.line(-70, 46, 70, 46, C);
  for (const px of [-66, 66]) {
    B.line(px, 46, px, 22, GOLD, 0.8);
    B.add(px, 15, ROSE, 1, 1.1);
  }
  B.line(-56, 46, 0, -140, (t) => mix(GOLD, ROSE, t));
  B.line(56, 46, 0, -140, (t) => mix(GOLD, ROSE, t));
  B.fill((x, y) => y < 44 && y > -138 && Math.abs(x) < (54 * (y + 140)) / 186, -56, -140, 56, 46,
    (x, y) => mix(GOLD, ROSE, (46 - y) / 186), 0.22, 0.65, 1.6);
  for (const ax of [-26, 26]) {
    for (let y = 104; y <= 168; y += 9) B.line(ax - 12, y, ax + 12, y, WHITE, 0.14, 0.6, 1.6);
  }
  B.line(0, -140, 0, -165, ROSE);
  B.add(0, -174, ROSE, 1, 1.4);
  return B.pts;
}

const berkeley = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'America/Los_Angeles', hour: '2-digit', minute: '2-digit',
});

function dynClock(f) {
  const now = new Date();
  const minute = Math.floor(now.getTime() / 60000);
  if (minute === f.minute) return;
  f.minute = minute;
  const [hours, m] = berkeley.format(now).split(':').map(Number);
  const angles = { h: (((hours % 12) + m / 60) / 12) * Math.PI * 2, m: (m / 60) * Math.PI * 2 };
  const { U, cx, cy } = f.meta;
  for (const { i, d } of f.dyn) {
    const a = angles[d.t];
    f.lx[i] = cx + Math.sin(a) * d.u * U;
    f.ly[i] = cy - Math.cos(a) * d.u * U;
  }
}

function genFringes(w, h, sp, rand) {
  const B = builder(sp);
  const band = Math.min(h * 0.85, 170);
  const step = sp * 1.15;
  const period = Math.max(24, w / 48);
  const half = w / 2 - step;
  for (let y = -band / 2; y <= band / 2; y += step) {
    for (let x = -half; x <= half; x += step) {
      const z = x / (w * 0.26);
      const sinc = z === 0 ? 1 : Math.sin(Math.PI * z) / (Math.PI * z);
      const env = 0.22 + 0.78 * sinc * sinc;
      const p = Math.cos((Math.PI * x) / period) ** 4 * env * Math.exp(-((y / (band * 0.34)) ** 2));
      if (p > 0.06 && rand() < 0.35 + p) B.add(x, y, mix(WHITE, MINT, Math.min(1, p * 1.4)), 0.3 + 0.7 * Math.sqrt(p), 0.8);
    }
  }
  return B.pts;
}

/* Gate letters as strokes in a [-1, 1] box. */
const GLYPHS = {
  H: [[-1, -1, -1, 1], [1, -1, 1, 1], [-1, 0, 1, 0]],
  X: [[-1, -1, 1, 1], [1, -1, -1, 1]],
  Z: [[-1, -1, 1, -1], [1, -1, -1, 1], [-1, 1, 1, 1]],
  0: [[-0.7, -1, 0.7, -1], [0.7, -1, 0.7, 1], [0.7, 1, -0.7, 1], [-0.7, 1, -0.7, -1]],
  ψ: [[0, -1.2, 0, 1], [-0.85, -0.85, -0.85, -0.1], [-0.85, -0.1, -0.35, 0.3], [-0.35, 0.3, 0.35, 0.3],
    [0.35, 0.3, 0.85, -0.1], [0.85, -0.1, 0.85, -0.85]],
};

function circuitGeometry(w, h, sp) {
  const half = (w * 0.94) / 2;
  const gap = Math.min(h * 0.27, 56);
  const pitch = (2 * half) / 9;
  const box = Math.min(Math.max(sp * 7, gap * 0.72), pitch * 0.72);
  return { half, gap, pitch, box };
}

/* Quantum teleportation: |ψ⟩ on the top qubit is rebuilt on the bottom one
   from a shared Bell pair and two classical bits. */
function genCircuit(w, h, sp) {
  const B = builder(sp);
  const { half, gap, pitch, box } = circuitGeometry(w, h, sp);
  const gh = box * 0.25;
  const X = (c) => -half + (c + 0.5) * pitch;
  const Y = (q) => (q - 1) * gap;
  const clear = box / 2 + sp;
  const ketEdge = gh * 2.4;

  const glyph = (key, cx, cy, c) => {
    for (const [ax, ay, bx, by] of GLYPHS[key]) B.line(cx + ax * gh * 0.8, cy + ay * gh, cx + bx * gh * 0.8, cy + by * gh, c, 1.05, 0.8, 0.85);
  };
  const ket = (key, cx, cy, c) => {
    B.line(cx - gh * 1.5, cy - gh * 1.25, cx - gh * 1.5, cy + gh * 1.25, WHITE, 0.8, 0.8, 0.85);
    glyph(key, cx, cy, c);
    B.line(cx + gh * 1.2, cy - gh * 1.25, cx + gh * 1.9, cy, WHITE, 0.8, 0.8, 0.85);
    B.line(cx + gh * 1.9, cy, cx + gh * 1.2, cy + gh * 1.25, WHITE, 0.8, 0.8, 0.85);
  };
  const gate = (key, cx, cy, c) => {
    B.rect(cx - box / 2, cy - box / 2, cx + box / 2, cy + box / 2, c, 0.5, 0.72);
    glyph(key, cx, cy, c);
  };
  const meter = (cx, cy) => {
    const r = box * 0.3;
    B.rect(cx - box / 2, cy - box / 2, cx + box / 2, cy + box / 2, WHITE, 0.5, 0.72);
    B.curve((t) => cx + Math.cos(t) * r, (t) => cy + box * 0.2 - Math.sin(t) * r, 0, Math.PI, WHITE, 0.95, 0.8, 0.9);
    B.line(cx, cy + box * 0.2, cx + box * 0.2, cy - box * 0.22, WHITE, 0.95, 0.8, 0.9);
  };
  const cnot = (cx, control, target) => {
    const r = box * 0.3;
    const yt = Y(target);
    B.add(cx, Y(control), MINT, 1.2, 1.9);
    B.ring(cx, yt, r, MINT, 1, 0.8, 0.85);
    B.line(cx - r, yt, cx + r, yt, MINT, 1, 0.8, 0.85);
    B.line(cx, Y(control), cx, yt + Math.sign(target - control) * r, MINT, 1, 0.8, 0.85);
  };
  const wire = (q, x0, x1) => B.line(x0, Y(q), x1, Y(q), WHITE, 0.34, 0.7);
  const classical = (x0, y0, x1, y1) => {
    const o = sp * 0.75;
    for (const s of [-1, 1]) {
      const dx = x0 === x1 ? s * o : 0;
      const dy = y0 === y1 ? s * o : 0;
      B.line(x0 + dx, y0 + dy, x1 + dx, y1 + dy, WHITE, 0.3, 0.65);
    }
  };

  ket('ψ', X(0), Y(0), ROSE);
  ket('0', X(0), Y(1), WHITE);
  ket('0', X(0), Y(2), WHITE);
  ket('ψ', X(8), Y(2), ROSE);

  wire(0, X(0) + ketEdge, X(4) - clear);
  wire(0, X(4) + clear, X(5) - clear);
  wire(1, X(0) + ketEdge, X(1) - clear);
  wire(1, X(1) + clear, X(5) - clear);
  wire(2, X(0) + ketEdge, X(6) - clear);
  wire(2, X(6) + clear, X(7) - clear);
  wire(2, X(7) + clear, X(8) - ketEdge);

  gate('H', X(1), Y(1), GOLD);
  cnot(X(2), 1, 2);
  cnot(X(3), 0, 1);
  gate('H', X(4), Y(0), GOLD);
  meter(X(5), Y(0));
  meter(X(5), Y(1));

  classical(X(5) + box / 2, Y(1), X(6), Y(1));
  classical(X(6), Y(1), X(6), Y(2) - box / 2);
  classical(X(5) + box / 2, Y(0), X(7), Y(0));
  classical(X(7), Y(0), X(7), Y(2) - box / 2);
  B.add(X(6), Y(1), WHITE, 1, 1.5);
  B.add(X(7), Y(0), WHITE, 1, 1.5);
  gate('X', X(6), Y(2), ROSE);
  gate('Z', X(7), Y(2), ROSE);
  return B.pts;
}

const KINDS = {
  bridge: { gen: genBridge, k: 0.55, drift: -0.07, dyn: dynBridge },
  array: { gen: genArray, k: 0.5, drift: 0.05 },
  sphere: { gen: genSphere, k: 0.42, drift: -0.08, dyn: dynSphere },
  campanile: { gen: genCampanile, k: 0.38, drift: 0.05, dyn: dynClock },
  rings: { gen: genRings, k: 0.5, drift: -0.06, dyn: dynRings },
  fringes: { gen: genFringes, divider: true },
  circuit: { gen: genCircuit, divider: true },
};

/* Ranks points left to right, pads to N with invisible spares, packs typed arrays. */
function pack(pts, N, rand, sp) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }
  const all = pts.slice(0, N);
  while (all.length < N) {
    all.push({ x: minX + rand() * (maxX - minX), y: minY + rand() * (maxY - minY), c: WHITE, a: 0, s: sp * 1.2, dyn: null });
  }
  all.sort((p, q) => Math.floor(p.x / 12) - Math.floor(q.x / 12) || p.y - q.y);
  const f = {
    lx: new Float32Array(N), ly: new Float32Array(N),
    cr: new Float32Array(N), cg: new Float32Array(N), cb: new Float32Array(N),
    a: new Float32Array(N), sz: new Float32Array(N), dyn: [],
  };
  all.forEach((p, i) => {
    f.lx[i] = p.x;
    f.ly[i] = p.y;
    [f.cr[i], f.cg[i], f.cb[i]] = p.c;
    f.a[i] = p.a;
    f.sz[i] = p.s;
    if (p.dyn) f.dyn.push({ i, d: p.dyn });
  });
  return f;
}

/* ── Renderer ────────────────────────────────────────────────────── */

const VS = `
attribute vec2 p; attribute vec3 c; attribute float a; attribute float s;
uniform vec2 res; uniform float dpr;
varying vec3 vc; varying float va;
void main() {
  vec2 q = p / res * 2.0 - 1.0;
  gl_Position = vec4(q.x, -q.y, 0.0, 1.0);
  gl_PointSize = 3.25 * s * dpr;
  vc = c; va = a;
}`;
const FS = `
precision mediump float;
varying vec3 vc; varying float va;
void main() {
  vec2 d = (gl_PointCoord - 0.5) * 3.25;
  float r2 = dot(d, d);
  float core = exp(-18.0 * r2);
  float skirt = 0.105 * exp(-1.85 * r2);
  vec3 halo = vc * vc;
  gl_FragColor = vec4((vc * core + halo * skirt) * va, va * (core + skirt));
}`;
const NOISE_VS = `attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }`;
const NOISE_FS = `
precision highp float;
uniform float seed;
void main() {
  float n = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.005837)) + seed));
  n = n * n * 0.022;
  gl_FragColor = vec4(vec3(n), n);
}`;

function glRenderer(canvas) {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false, depth: false });
  if (!gl) return null;
  const program = (vs, fs) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      gl.attachShader(p, sh);
    }
    gl.linkProgram(p);
    return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
  };
  const atoms = program(VS, FS);
  const noise = program(NOISE_VS, NOISE_FS);
  if (!atoms || !noise) return null;

  const buf = gl.createBuffer();
  const tri = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, tri);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = (name) => gl.getAttribLocation(atoms, name);
  const attrs = [['p', 2, 0], ['c', 3, 2], ['a', 1, 5], ['s', 1, 6]].map(([n, size, off]) => [loc(n), size, off]);
  const uRes = gl.getUniformLocation(atoms, 'res');
  const uDpr = gl.getUniformLocation(atoms, 'dpr');
  const uSeed = gl.getUniformLocation(noise, 'seed');
  const nP = gl.getAttribLocation(noise, 'p');
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);

  return (data, count, w, h, dpr, seed) => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.useProgram(noise);
    gl.bindBuffer(gl.ARRAY_BUFFER, tri);
    attrs.forEach(([l]) => gl.disableVertexAttribArray(l));
    gl.enableVertexAttribArray(nP);
    gl.vertexAttribPointer(nP, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1f(uSeed, seed);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disableVertexAttribArray(nP);

    gl.useProgram(atoms);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    for (const [l, size, off] of attrs) {
      gl.enableVertexAttribArray(l);
      gl.vertexAttribPointer(l, size, gl.FLOAT, false, 28, off * 4);
    }
    gl.uniform2f(uRes, w, h);
    gl.uniform1f(uDpr, dpr);
    gl.drawArrays(gl.POINTS, 0, count);
  };
}

function canvasRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  return (data, count, w, h, dpr) => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < count; i++) {
      const o = i * 7;
      const a = data[o + 5];
      if (a < 0.02) continue;
      const s = data[o + 6] * 0.24;
      ctx.globalAlpha = Math.min(1, a);
      ctx.fillStyle = `rgb(${(data[o + 2] * 255) | 0},${(data[o + 3] * 255) | 0},${(data[o + 4] * 255) | 0})`;
      ctx.fillRect(data[o] - s, data[o + 1] - s, s * 2, s * 2);
    }
    ctx.globalAlpha = 1;
  };
}

/* ── Stage ───────────────────────────────────────────────────────── */

function initStage() {
  const canvas = document.getElementById('atom-stage');
  const slots = [...document.querySelectorAll('[data-form]')];
  if (!canvas || !slots.length) return;
  const render = glRenderer(canvas) || canvasRenderer(canvas);

  let vw = 0;
  let vh = 0;
  let dpr = 1;
  let N = 0;
  let forms = [];
  let intro = null;
  let atom = null;
  let data = null;
  let builtFor = '';
  let shields = [];
  let reduced = motion.matches;
  let s = window.scrollY;
  let prev = performance.now();
  const introStart = prev;
  let introDone = s > 0 || reduced;

  const desktop = () => vw >= 1024;

  function rectOf(el) {
    const r = el.getBoundingClientRect();
    return { x: r.left, y: r.top + window.scrollY, w: r.width, h: r.height };
  }

  function build() {
    const sp = Math.max(2.65, Math.min(4.55, vw / 310));
    const rand = mulberry32(0x9a7e);
    const raw = slots.map((el) => {
      const kind = KINDS[el.dataset.form];
      const rect = rectOf(el);
      const h = kind.divider ? rect.h : Math.min(rect.h, vh * 0.8);
      return { el, kind, rect, h, pts: kind.gen(rect.w, h, sp, rand) };
    });
    const heroRect = raw[0].rect;
    const introPts = genArray(heroRect.w, heroRect.h, sp, rand);
    const pitch = arrayPitch(heroRect.w, heroRect.h);
    N = Math.max(introPts.length, ...raw.map((r) => r.pts.length));

    forms = raw.map(({ el, kind, rect, h, pts }) => {
      const f = pack(pts, N, rand, sp);
      const size = Math.min(rect.w, h);
      Object.assign(f, { el, kind, rect, meta: {}, caption: el.querySelector('.caption') });
      if (kind.gen === genBridge) {
        const U = Math.min(rect.w / 1010, h / 470);
        f.meta = { U, oy: 41 * U, step: (sp * 0.85) / U };
      } else if (kind.gen === genArray) {
        f.meta = { r: size * 0.445 };
      } else if (kind.gen === genCircuit) {
        const { gap, box } = circuitGeometry(rect.w, h, sp);
        f.meta = { r: gap + box / 2 };
      } else if (kind.gen === genSphere) {
        f.meta = { r: size * 0.38, base: sp * 1.2, tipR: sp * 2.2 };
      } else if (kind.gen === genRings) {
        f.meta = { rho: size * 0.29, tube: size * .026, base: sp * 1.2 };
      } else if (kind.gen === genCampanile) {
        const U = Math.min(h / 1220, rect.w / 260);
        f.meta = { U, cx: 0, cy: (249 - 412) * U };
      }
      if (kind.dyn) kind.dyn(f, 0);
      return f;
    });
    intro = pack(introPts, N, rand, sp);
    Object.assign(intro, { el: raw[0].el, kind: raw[0].kind, rect: heroRect });

    atom = {
      delay: new Float32Array(N), introDelay: new Float32Array(N), arc: new Float32Array(N),
      xFirst: new Uint8Array(N), phase: new Float32Array(N), freq: new Float32Array(N),
    };
    for (let i = 0; i < N; i++) {
      atom.delay[i] = SWEEP * (i / N) + rand() * 0.045;
      // Address entire columns together, then offset adjacent rows slightly.
      const row = intro.ly[i] / pitch;
      atom.introDelay[i] = SWEEP * (0.5 + intro.lx[i] / Math.min(heroRect.w, heroRect.h)) + Math.abs(row % 8) * .009;
      atom.arc[i] = (rand() - 0.5) * 0.34;
      atom.xFirst[i] = Math.round(row) & 1;
      atom.phase[i] = rand() * Math.PI * 2;
      atom.freq[i] = 0.5 + rand() * 1.3;
    }
    data = new Float32Array(N * 7);
    timeline();
  }

  function timeline() {
    shields = [...document.querySelectorAll('.section:not(.layout-stack) .col, .layout-stack .col > *, .hero .col, .facts')].map(rectOf);
    const maxS = Math.max(0, document.documentElement.scrollHeight - vh);
    forms.forEach((f) => {
      f.rect = rectOf(f.el);
      const anchor = desktop() && f.el.dataset.frame && f.el.parentElement.querySelector(f.el.dataset.frame);
      const mid = anchor ? (f.rect.y + rectOf(anchor).y + rectOf(anchor).h) / 2 : f.rect.y + f.rect.h / 2;
      f.c = Math.min(maxS, Math.max(0, mid - vh / 2 - (f.kind.divider ? 0 : 32)));
      f.before = f.kind.divider ? vh * 0.07 : vh * 0.2;
      f.after = desktop() || f.kind.divider ? f.before : vh * 0.29;
    });
    if (intro) intro.rect = forms[0].rect;
    forms[0].c = 0;
    forms[0].after = vh * 0.12;
    for (let j = 1; j < forms.length; j++) {
      const a = forms[j - 1];
      const b = forms[j];
      const room = b.c - a.c;
      // A nearby divider shortens only the adjoining side of each hold.
      const k = clamp01((room - vh * 0.25) / (a.after + b.before));
      a.after *= k;
      b.before *= k;
    }
  }

  function resize() {
    lastS = -1;
    vw = window.innerWidth;
    vh = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    const key = slots.map((el) => {
      const r = el.getBoundingClientRect();
      return `${Math.round(r.width)}x${Math.round(r.height)}`;
    }).join('|');
    if (key !== builtFor) {
      builtFor = key;
      build();
    } else {
      timeline();
    }
  }

  function place(f) {
    const r = f.rect;
    const cx = r.x + r.w / 2;
    const docCy = r.y + r.h / 2;
    if (f.kind.divider || reduced) return { cx, cy: docCy - s, sc: 1 };
    const off = docCy - s - vh / 2;
    const centred = Math.abs(cx - vw / 2) < vw * 0.08;
    const k = desktop() ? Number(f.el.dataset.k || f.kind.k) : 0.94;
    const drift = desktop() && !centred ? -Math.abs(f.kind.drift) * Math.sign(cx - vw / 2) : 0;
    return { cx: cx + off * drift, cy: vh / 2 + off * k, sc: 1 - Math.min(0.14, (Math.abs(off) / vh) * 0.14) };
  }

  function segment() {
    for (let j = 0; j < forms.length; j++) {
      const f = forms[j];
      const end = j === forms.length - 1 ? Infinity : f.c + f.after;
      if (s > end) continue;
      const start = j === 0 ? -Infinity : f.c - f.before;
      if (s >= start) return { a: f, b: null, u: 0 };
      const prevF = forms[j - 1];
      const from = prevF.c + prevF.after;
      return { a: prevF, b: f, u: clamp01((s - from) / Math.max(1, start - from)) };
    }
    return { a: forms[forms.length - 1], b: null, u: 0 };
  }

  function tween(u, d) {
    if (reduced) return u < 0.5 ? 0 : 1;
    return smooth(clamp01((u - d) / (1 - SWEEP - 0.045)));
  }

  function frame(now) {
    const T = reduced ? 0 : now / 1000;
    const { a: A, b: B, u } = segment();
    const tweezer = B && (A.kind.gen === genArray || B.kind.gen === genArray);
    if (!reduced) {
      if (A.kind.dyn) A.kind.dyn(A, T);
      if (B && B.kind.dyn) B.kind.dyn(B, T);
    }
    const pa = place(A);
    const pb = B ? place(B) : null;
    const elapsed = (now - introStart) / 1000;
    const introP = clamp01((elapsed - INTRO_HOLD) / INTRO_SORT + u);
    if (reduced || A !== forms[0] || introP >= 1) introDone = true;
    const pi = introDone ? null : place(intro);
    if (reduced) for (const f of forms) if (f.kind.dyn === dynClock) dynClock(f);
    for (const f of forms) {
      if (!f.caption) continue;
      const progress = reduced ? Math.round(u) : u;
      const weight = f === A ? 1 - progress : f === B ? progress : 0;
      const opacity = smooth(clamp01((weight - 0.75) * 4));
      f.caption.style.opacity = opacity;
      f.caption.style.visibility = opacity ? 'visible' : 'hidden';
      if (!opacity) continue;
      const pos = f === A ? pa : pb;
      const dx = pos.cx - f.rect.x - f.rect.w / 2;
      const dy = pos.cy - (f.rect.y + f.rect.h / 2 - s) + f.meta.r * pos.sc;
      f.caption.style.transform = `translate(${dx}px, ${dy}px)`;
    }
    const scroll = window.scrollY;
    const visible = shields.filter(rect => rect.y + rect.h > scroll - 40 && rect.y < scroll + vh + 40);
    let count = 0;

    for (let i = 0; i < N; i++) {
      let x = pa.cx + A.lx[i] * pa.sc;
      let y = pa.cy + A.ly[i] * pa.sc;
      let r = A.cr[i];
      let g = A.cg[i];
      let b = A.cb[i];
      let al = A.a[i];
      let sz = A.sz[i];

      if (B) {
        const t = tween(u, atom.delay[i]);
        const bx = pb.cx + B.lx[i] * pb.sc;
        const by = pb.cy + B.ly[i] * pb.sc;
        if (tweezer) {
          const lead = ease(clamp01(t / 0.55));
          const follow = ease(clamp01((t - 0.45) / 0.55));
          const nx = x + (bx - x) * (atom.xFirst[i] ? lead : follow);
          y += (by - y) * (atom.xFirst[i] ? follow : lead);
          x = nx;
        } else {
          const dx = bx - x;
          const dy = by - y;
          const bend = Math.sin(Math.PI * t) * atom.arc[i];
          x += dx * t - dy * bend;
          y += dy * t + dx * bend;
        }
        r += (B.cr[i] - r) * t;
        g += (B.cg[i] - g) * t;
        b += (B.cb[i] - b) * t;
        sz += (B.sz[i] - sz) * t;
        const release = 4 * t * (1 - t);
        sz *= 1 + .56 * release;
        al = (al + (B.a[i] - al) * t) * (1 - .38 * release);
      }

      if (pi) {
        const t = clamp01((introP - atom.introDelay[i]) / (1 - SWEEP - 0.08));
        const ix = pi.cx + intro.lx[i] * pi.sc;
        const iy = pi.cy + intro.ly[i] * pi.sc;
        const lead = smooth(clamp01(t / 0.55));
        const follow = smooth(clamp01((t - 0.45) / 0.55));
        x = ix + (x - ix) * (atom.xFirst[i] ? lead : follow);
        y = iy + (y - iy) * (atom.xFirst[i] ? follow : lead);
        r = intro.cr[i] + (r - intro.cr[i]) * t;
        g = intro.cg[i] + (g - intro.cg[i]) * t;
        b = intro.cb[i] + (b - intro.cb[i]) * t;
        sz = intro.sz[i] + (sz - intro.sz[i]) * t;
        const capture = Math.max(0, 1 - Math.abs(t - .87) * 8);
        al = (intro.a[i] + (al - intro.a[i]) * t) * (1 + .55 * capture);
        sz *= 1 + .25 * capture;
      }

      if (al < .015 || y < -sz || y > vh + sz) continue;
      // Keep in-flight atoms off the type, including while the stage catches up to a fling.
      for (const rect of visible) {
        const dy = y + scroll - rect.y;
        const distance = Math.max(-dy, dy - rect.h, rect.x - x, x - rect.x - rect.w);
        if (distance < 20) al *= .045 + .955 * smooth(clamp01((distance + 6) / 26));
      }
      if (!reduced) al *= 0.91 + 0.13 * Math.sin(T * atom.freq[i] + atom.phase[i]);
      const o = count++ * 7;
      data[o] = x;
      data[o + 1] = y;
      data[o + 2] = r;
      data[o + 3] = g;
      data[o + 4] = b;
      data[o + 5] = al;
      data[o + 6] = sz;
    }
    render(data, count, vw, vh, dpr, reduced ? 0 : Math.floor(T * 9) % 31 * .073);
  }

  let lastS = -1;
  let lastMinute;
  function loop(now) {
    const dt = Math.min(0.1, (now - prev) / 1000);
    prev = now;
    const target = window.scrollY;
    s = reduced ? target : s + (target - s) * (1 - Math.exp(-dt * 18));
    const minute = Math.floor(Date.now() / 60000);
    if (!reduced || Math.abs(s - lastS) > 0.5 || minute !== lastMinute) {
      frame(now);
      lastS = s;
      lastMinute = minute;
    }
    requestAnimationFrame(loop);
  }

  window.addEventListener('resize', resize);
  motion.addEventListener('change', () => {
    reduced = motion.matches;
    lastS = -1;
    if (reduced) forms.forEach(f => f.kind.dyn?.(f, 0));
  });
  new ResizeObserver(() => {
    if (forms.length) resize();
  }).observe(document.body);
  resize();
  requestAnimationFrame(loop);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initStage, { once: true });
} else {
  initStage();
}
