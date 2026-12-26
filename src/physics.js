// Collisions sur boîtes alignées aux axes (AABB) et champ de navigation. Aucun rendu ici.
const STEP = 0.5;
const CLIMB = 0.55; // dénivelé admis entre deux cases : une marche de 0,4 m, jamais deux

const hits = (b, p, r, h) => b.on
  && p.x + r > b.x0 && p.x - r < b.x1 && p.z + r > b.z0 && p.z - r < b.z1
  && p.y + h > b.y0 + 1e-4 && p.y < b.y1 - 1e-4;

export class Physics {
  constructor() { this.boxes = []; }

  add(x, y, z, w, h, d, opts = {}) {
    const b = { x0: x - w / 2, x1: x + w / 2, y0: y, y1: y + h, z0: z - d / 2, z1: z + d / 2, on: true, nav: opts.nav !== false };
    this.boxes.push(b);
    return b;
  }

  blocked(p, r, h) { return this.boxes.some((b) => hits(b, p, r, h)); }

  // Déplace un corps {pos, vel, radius, height, grounded} axe par axe, avec montée de marche.
  move(body, dt) {
    const { pos, vel, radius: r, height: h } = body;
    const wasGrounded = body.grounded;
    body.hitWall = false;
    for (const [a, lo, hi] of [['x', 'x0', 'x1'], ['z', 'z0', 'z1']]) {
      const delta = vel[a] * dt;
      if (!delta) continue;
      pos[a] += delta;
      for (const b of this.boxes) {
        if (!hits(b, pos, r, h)) continue;
        const rise = b.y1 - pos.y;
        if (rise <= STEP && (wasGrounded || vel.y <= 0)) {
          const old = pos.y;
          pos.y = b.y1 + 1e-3;
          if (!this.blocked(pos, r, h)) continue;
          pos.y = old;
        }
        pos[a] = delta > 0 ? b[lo] - r - 1e-3 : b[hi] + r + 1e-3;
        vel[a] = 0;
        body.hitWall = true;
      }
    }
    body.grounded = false;
    const fall = vel.y * dt;
    pos.y += fall;
    for (const b of this.boxes) {
      if (!hits(b, pos, r, h)) continue;
      if (fall <= 0) { pos.y = b.y1; body.grounded = true; } else pos.y = b.y0 - h - 1e-3;
      vel.y = 0;
    }
    // Colle au sol en descendant un escalier.
    if (wasGrounded && !body.grounded && vel.y <= 0) {
      const old = pos.y;
      pos.y -= STEP;
      let top = -Infinity;
      for (const b of this.boxes) if (hits(b, pos, r, h)) top = Math.max(top, b.y1);
      if (top > -Infinity && top <= old + 1e-3) { pos.y = top; vel.y = 0; body.grounded = true; } else pos.y = old;
    }
  }

  // Premier impact du rayon : {t, nx, ny, nz} ou null. La direction doit être normalisée.
  ray(o, d, max) {
    let best = null; let bt = max;
    for (const b of this.boxes) {
      if (!b.on) continue;
      let t0 = 0; let t1 = bt; let axis = -1; let sign = 0; let ok = true;
      for (let i = 0; i < 3; i++) {
        const oo = i === 0 ? o.x : i === 1 ? o.y : o.z;
        const dd = i === 0 ? d.x : i === 1 ? d.y : d.z;
        const lo = i === 0 ? b.x0 : i === 1 ? b.y0 : b.z0;
        const hi = i === 0 ? b.x1 : i === 1 ? b.y1 : b.z1;
        if (Math.abs(dd) < 1e-9) { if (oo < lo || oo > hi) { ok = false; break; } continue; }
        let a = (lo - oo) / dd; let c = (hi - oo) / dd; let s = -1;
        if (a > c) { [a, c] = [c, a]; s = 1; }
        if (a > t0) { t0 = a; axis = i; sign = s; }
        if (c < t1) t1 = c;
        if (t0 > t1) { ok = false; break; }
      }
      if (ok && axis >= 0 && t0 < bt) { bt = t0; best = { t: t0, nx: axis === 0 ? sign : 0, ny: axis === 1 ? sign : 0, nz: axis === 2 ? sign : 0 }; }
    }
    return best;
  }

  clear(a, b) {
    const dx = b.x - a.x; const dy = b.y - a.y; const dz = b.z - a.z;
    const l = Math.hypot(dx, dy, dz) || 1;
    return !this.ray(a, { x: dx / l, y: dy / l, z: dz / l }, l - 0.05);
  }
}

// Champ de distances partagé : un seul parcours en largeur guide tous les ennemis au sol.
export class NavField {
  constructor(physics, x0, z0, w, l) {
    Object.assign(this, { x0, z0, w, l });
    this.h = new Float32Array(w * l);
    this.dist = new Uint16Array(w * l);
    this.queue = new Int32Array(w * l);
    const m = 0.42;
    for (const b of physics.boxes) {
      if (!b.nav) continue;
      const i0 = Math.max(0, Math.floor(b.x0 - m - x0 + 0.5)); const i1 = Math.min(w - 1, Math.ceil(b.x1 + m - x0 - 0.5) - 1);
      const j0 = Math.max(0, Math.floor(b.z0 - m - z0 + 0.5)); const j1 = Math.min(l - 1, Math.ceil(b.z1 + m - z0 - 0.5) - 1);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) this.h[j * w + i] = Math.max(this.h[j * w + i], b.y1);
    }
  }

  cell(x, z) {
    const i = Math.floor(x - this.x0); const j = Math.floor(z - this.z0);
    return i < 0 || j < 0 || i >= this.w || j >= this.l ? -1 : j * this.w + i;
  }

  compute(x, z, limit = 90, y = 0) {
    const { w, l, h, dist, queue } = this;
    dist.fill(65535);
    let head = 0; let tail = 0;
    const push = (c, d) => { dist[c] = d; queue[tail++] = c; };
    let start = this.cell(x, z);
    if (start < 0) return;
    // Cible collée à un mur : partir de la case libre la plus proche, donc du bon côté du mur.
    if (h[start] - y > CLIMB) {
      let bd = 9;
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
        const c = this.cell(x + i, z + j);
        if (c < 0 || h[c] - y > CLIMB) continue;
        const d = Math.hypot(this.x0 + (c % w) + 0.5 - x, this.z0 + Math.floor(c / w) + 0.5 - z);
        if (d < bd) { bd = d; start = c; }
      }
    }
    push(start, 0);
    // Cible perchée sur une caisse : on vise aussi les cases voisines.
    if (h[start] > 0.5) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      const c = this.cell(x + i, z + j);
      if (c >= 0 && h[c] < 4 && dist[c] === 65535) push(c, 1);
    }
    while (head < tail) {
      const c = queue[head++]; const d = dist[c];
      if (d >= limit) continue;
      const i = c % w; const j = (c / w) | 0;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = i + di; const b = j + dj;
        if (a < 0 || b < 0 || a >= w || b >= l) continue;
        const n = b * w + a;
        if (dist[n] === 65535 && h[n] < 4 && h[c] - h[n] <= CLIMB) push(n, d + 1);
      }
    }
  }

  // Direction de descente du champ depuis (x, z) ; null si aucun chemin.
  // y = hauteur réelle du corps : près d'un mur, la case peut porter la hauteur du mur.
  dir(x, z, out, y = 0) {
    const c = this.cell(x, z);
    if (c < 0) return null;
    const { w, l, h, dist } = this;
    const i = c % w; const j = (c / w) | 0;
    const inside = h[c] - y > CLIMB; const base = inside ? y : Math.max(y, h[c]);
    let best = inside ? 65535 : dist[c]; let bi = 0; let bj = 0;
    const open = (a, b) => a >= 0 && b >= 0 && a < w && b < l && dist[b * w + a] < 65535 && h[b * w + a] - base <= CLIMB;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if ((!di && !dj) || !open(i + di, j + dj)) continue;
      if (di && dj && !(open(i + di, j) && open(i, j + dj))) continue;
      const v = dist[(j + dj) * w + i + di] + (di && dj ? 0.4 : 0);
      if (v < best) { best = v; bi = di; bj = dj; }
    }
    if (!bi && !bj) return null;
    const tx = this.x0 + i + bi + 0.5 - x; const tz = this.z0 + j + bj + 0.5 - z;
    const n = Math.hypot(tx, tz) || 1;
    out.x = tx / n; out.z = tz / n;
    return out;
  }

  // Case libre au niveau du sol la plus proche.
  free(x, z) {
    for (let r = 0; r < 12; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
      const c = this.cell(x + i, z + j);
      if (c >= 0 && this.h[c] < 0.1) return { x: x + i, z: z + j };
    }
    return { x, z };
  }
}
