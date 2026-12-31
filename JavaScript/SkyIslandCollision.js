// SkyIslandGenerator: stylized floating islands with caves, ramps, lake and river beds.
// Plain JavaScript, no libraries. Works in browsers, Node, workers and game engines.
//
//   const island = SkyIslandGenerator.NewSkyIsland(7, true);   // seed, water
//
//   island.positions   Float32Array  x,y,z per vertex
//   island.normals     Float32Array  x,y,z per vertex
//   island.indices     Uint32Array   3 per triangle
//   island.groups      [{ material, start, count }]  ranges inside .indices
//                      material: "Grass" | "Rock" | "Cave" | "Riverbed"
//
// With water on, the lake and river beds are dug out but left empty.
// Use these to place your own water:
//   island.lake        { center, radius, shore }        center sits at water level
//   island.rivers      [{ path, widths, lip, flow }]    path runs along the water surface;
//                      lip = where it leaves the edge, flow = direction it falls away
// Also handy: island.caverns [{ floor, radius, height }], island.tunnels [[points]]
//
// Pivot is 0,0,0 at rim height. Default space is Unreal (X forward, Y right, Z up, cm).

(function (root) {
"use strict";

// ==================== settings (sizes in cm) ====================
const DEFAULTS = {
  space: "unreal",        // "unreal" (cm, Z up) | "three" (m, Y up) | "blender" (m, Z up)
  smoothShading: true,    // true = soft and rounded, false = chunky facets

  cavernCount: 3,         // caverns to dig (0 = solid island)
  cavernSize: 420,        // average cavern radius
  tunnelWidth: 320,       // tunnel and ramp width (height is about the same)
  rampAngle: 30,          // steepest ramp in degrees
  caveMouths: 2,          // openings in the cliff sides
  voronoiSize: 200,       // size of the Voronoi rock plates on cave walls
  voronoiDepth: 60,       // how deep the cracks go (0 = plain walls)

  lakeCount: 2,           // the first feeds the rivers; extra ones sit along a river
  riverCount: 2,          // each one runs off the edge
  lakeSize: 380,          // average lake radius
  riverWidth: 240,
  waterDepth: 70,

  radius: 2000,           // average island radius
  depth: 2600,            // approximate length of the hanging rock
  topHeight: 140,         // tallest possible bump on top
  coast: 0.3,             // outline wobble
  taper: 0.95, crags: 0.32, lumps: 0.22,    // upper slopes
  spikes: 0.75, strata: 0.6, layers: 9,     // jagged underside
  blendStart: 0.2, blendEnd: 0.45,          // where slopes turn into underside
  segments: 128, rings: 48,                 // detail of the island shell
  voxel: 0.22,                              // detail of caves and riverbeds, meters
};
const MATERIALS = ["Grass", "Rock", "Cave", "Riverbed"];
const CM = 0.01, TAU = Math.PI * 2;

// ==================== small math helpers ====================
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = x => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mod = (a, n) => ((a % n) + n) % n;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(a[0], a[1], a[2]);
const unit = a => mul(a, 1 / (len(a) || 1));
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

function firstOf(tries, make) {
  for (let i = 0; i < tries; i++) { const made = make(); if (made) return made; }
  return null;
}

// Same random numbers as Python's random.Random(seed), so cave layouts
// match the Blender version of this generator.
class PyRandom {
  constructor(seed) {
    seed = Math.abs(seed);
    const key = [seed >>> 0], high = Math.floor(seed / 4294967296);
    if (high) key.push(high >>> 0);
    const s = this.s = new Uint32Array(624);
    s[0] = 19650218;
    for (let i = 1; i < 624; i++) s[i] = Math.imul(1812433253, s[i - 1] ^ (s[i - 1] >>> 30)) + i;
    let i = 1, j = 0;
    for (let k = 624; k; k--) {
      s[i] = (s[i] ^ Math.imul(s[i - 1] ^ (s[i - 1] >>> 30), 1664525)) + key[j] + j;
      if (++i >= 624) { s[0] = s[623]; i = 1; }
      if (++j >= key.length) j = 0;
    }
    for (let k = 623; k; k--) {
      s[i] = (s[i] ^ Math.imul(s[i - 1] ^ (s[i - 1] >>> 30), 1566083941)) - i;
      if (++i >= 624) { s[0] = s[623]; i = 1; }
    }
    s[0] = 0x80000000;
    this.i = 624;
  }
  int() {
    const s = this.s;
    if (this.i >= 624) {
      for (let k = 0; k < 624; k++) {
        const y = (s[k] & 0x80000000) | (s[(k + 1) % 624] & 0x7fffffff);
        s[k] = s[(k + 397) % 624] ^ (y >>> 1) ^ (y & 1 ? 0x9908b0df : 0);
      }
      this.i = 0;
    }
    let y = s[this.i++];
    y ^= y >>> 11; y ^= (y << 7) & 0x9d2c5680; y ^= (y << 15) & 0xefc60000; y ^= y >>> 18;
    return y >>> 0;
  }
  random() { return ((this.int() >>> 5) * 67108864 + (this.int() >>> 6)) / 9007199254740992; }
  uniform(a, b) { return a + (b - a) * this.random(); }
}

function hash3(x, y, z, w) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683) ^ Math.imul(w, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return (h ^ (h >>> 16)) >>> 0;
}
function gradientNoise(x, y, z) {                 // smooth noise, about -1..1
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const u = smooth(0, 1, fx), v = smooth(0, 1, fy), w = smooth(0, 1, fz);
  const g = (a, b, c) => {
    const h = hash3(ix + a, iy + b, iz + c, 1) & 15, p = fx - a, q = fy - b, r = fz - c;
    const s = h < 8 ? p : q, t = h < 4 ? q : h === 12 || h === 14 ? p : r;
    return (h & 1 ? -s : s) + (h & 2 ? -t : t);
  };
  return lerp(lerp(lerp(g(0, 0, 0), g(1, 0, 0), u), lerp(g(0, 1, 0), g(1, 1, 0), u), v),
              lerp(lerp(g(0, 0, 1), g(1, 0, 1), u), lerp(g(0, 1, 1), g(1, 1, 1), u), v), w);
}
function voronoiEdge(x, y, z, seed) {             // second nearest minus nearest: 0 on a cell border
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  let near = 9, second = 9;
  for (let a = ix - 1; a <= ix + 1; a++) for (let b = iy - 1; b <= iy + 1; b++) for (let c = iz - 1; c <= iz + 1; c++) {
    const h = hash3(a, b, c, seed);
    const dx = a + (h & 1023) / 1023 - x, dy = b + ((h >>> 10) & 1023) / 1023 - y, dz = c + ((h >>> 20) & 1023) / 1023 - z;
    const d = dx * dx + dy * dy + dz * dz;
    if (d < near) { second = near; near = d; } else if (d < second) second = d;
  }
  return Math.sqrt(second) - Math.sqrt(near);
}

// ==================== island shell ====================
// Internally everything is right-handed, Z up, in meters.
// A mesh here is { P: [x,y,z,...], T: [a,b,c,...], M: [material per triangle] }.
function islandShell(seed, o) {
  const { radius, depth, segments, rings } = o;
  const rand = (x, y) => {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1103515245);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
  const noise = (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y), u = smooth(0, 1, x - ix), v = smooth(0, 1, y - iy);
    return lerp(lerp(rand(ix, iy), rand(ix + 1, iy), u), lerp(rand(ix, iy + 1), rand(ix + 1, iy + 1), u), v);
  };
  const fbm = (x, y) => (noise(x, y) * 4 + noise(x * 2 + 17, y * 2 + 17) * 2 + noise(x * 4 + 41, y * 4 + 41)) / 7;
  const noise3 = (x, y, z) => {
    const iz = Math.floor(z);
    return lerp(noise(x + iz * 37, y + iz * 59), noise(x + iz * 37 + 37, y + iz * 59 + 59), smooth(0, 1, z - iz));
  };
  const ridge = (x, y) => 1 - Math.abs(2 * fbm(x, y) - 1);

  const rim = a => radius * (1 + o.coast * (2 * fbm(Math.cos(a) * 1.6 + 50, Math.sin(a) * 1.6 + 50) - 1));
  const topZ = (x, y, t) => o.topHeight * fbm(x / radius * 2 + 90, y / radius * 2 + 90) * (1 - smooth(0.7, 1, t));
  const profile = (t, rough = 1) => 0.22 * (1 - t ** 10) + 0.78 * (1 - t) ** 1.5 * rough;

  // Upper slopes: works down in height and asks "how wide is the rock here?"
  const slope = (a, s) => {
    const z = -depth * s;
    const width = (1 - s) ** o.taper * (1 - 0.25 * smooth(0.12, 0.5, s) * (1 - s));
    let r = lerp(rim(a), radius, smooth(0.1, 0.9, s)) * width;
    const nx = r * Math.cos(a) / radius, ny = r * Math.sin(a) / radius, nz = z / radius;
    const big = 1 - Math.abs(2 * noise3(nx * 2.6 + 130, ny * 2.6 + 130, nz * 0.9 + 9) - 1);
    const small = noise3(nx * 6 + 210, ny * 6 + 210, nz * 3.5 + 20);
    r *= 1 + (o.crags * (big - 0.6) + o.lumps * (small - 0.5)) * smooth(0, 0.15, s);
    return [r * Math.cos(a), r * Math.sin(a), z];
  };
  // Jagged underside: asks "how deep is the rock here?", which makes the hanging spikes
  const underside = (a, t) => {
    const x = t * rim(a) * Math.cos(a), y = t * rim(a) * Math.sin(a);
    const n = ridge(x / radius * 3 + 130, y / radius * 3 + 130);
    const d = profile(t, lerp(1, 0.35 + 1.1 * n ** 2, o.spikes)) * o.layers;
    const stepped = Math.floor(d) + smooth(0.25, 0.75, d - Math.floor(d));
    return [x, y, -depth * lerp(d, stepped, o.strata) / o.layers];
  };
  const rock = (a, s, t) => {
    const w = smooth(o.blendStart, o.blendEnd, s);
    return w <= 0 ? slope(a, s) : w >= 1 ? underside(a, t) : mix(slope(a, s), underside(a, t), w);
  };

  const P = [], T = [], M = [];
  const f32 = Math.fround;                               // same precision as Blender, so caves match
  const push = p => P.push(f32(p[0] * CM), f32(-p[1] * CM), f32(p[2] * CM));
  push([0, 0, topZ(0, 0, 0)]);
  for (let i = 1; i <= rings; i++) {                      // center out to the rim
    const t = Math.sin(i / rings * Math.PI / 2);
    for (let k = 0; k < segments; k++) {
      const a = k / segments * TAU, x = t * rim(a) * Math.cos(a), y = t * rim(a) * Math.sin(a);
      push([x, y, i === rings ? 0 : topZ(x, y, t)]);
    }
  }
  for (let i = 1; i < rings; i++) {                       // rim down to the tip
    const t = Math.sin((rings - i) / rings * Math.PI / 2);
    for (let k = 0; k < segments; k++) push(rock(k / segments * TAU, profile(t), t));
  }
  push(rock(0, 1, 0));

  const ringCount = rings * 2 - 1, last = P.length / 3 - 1;
  const id = (r, s) => 1 + r * segments + s % segments;
  for (let s = 0; s < segments; s++) {
    T.push(0, id(0, s + 1), id(0, s)); M.push(0);
    for (let r = 0; r < ringCount - 1; r++) {
      const a = id(r, s), b = id(r, s + 1), c = id(r + 1, s), d = id(r + 1, s + 1);
      T.push(a, b, c, b, d, c);
      M.push(r < rings - 1 ? 0 : 1, r < rings - 1 ? 0 : 1);
    }
    T.push(last, id(ringCount - 1, s), id(ringCount - 1, s + 1)); M.push(1);
  }
  return { P, T, M };
}

// ==================== fast ray, nearest and box queries ====================
class BVH {
  constructor({ P, T }) {
    this.P = P; this.T = T;
    const n = T.length / 3, mid = new Float64Array(n * 3), box = this.box = new Float64Array(n * 6);
    for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) {
      const a = P[T[t * 3] * 3 + k], b = P[T[t * 3 + 1] * 3 + k], c = P[T[t * 3 + 2] * 3 + k];
      box[t * 6 + k] = Math.min(a, b, c); box[t * 6 + 3 + k] = Math.max(a, b, c);
      mid[t * 3 + k] = (a + b + c) / 3;
    }
    const build = list => {
      const node = { b: [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity] };
      for (const t of list) for (let k = 0; k < 3; k++) {
        node.b[k] = Math.min(node.b[k], box[t * 6 + k]);
        node.b[3 + k] = Math.max(node.b[3 + k], box[t * 6 + 3 + k]);
      }
      if (list.length <= 6) { node.list = list; return node; }
      const size = [0, 1, 2].map(k => node.b[3 + k] - node.b[k]);
      const axis = size.indexOf(Math.max(...size));
      list.sort((a, b) => mid[a * 3 + axis] - mid[b * 3 + axis]);
      node.l = build(list.subarray(0, list.length >> 1));
      node.r = build(list.subarray(list.length >> 1));
      return node;
    };
    this.root = build(Uint32Array.from({ length: n }, (_, i) => i));
  }
  corner(t, k) { const i = this.T[t * 3 + k] * 3; return [this.P[i], this.P[i + 1], this.P[i + 2]]; }
  normal(t) {
    const a = this.corner(t, 0);
    return unit(cross(sub(this.corner(t, 1), a), sub(this.corner(t, 2), a)));
  }
  // Calls hit(distance, triangle); if it returns a number, the search is limited to that distance
  rays(from, dir, max, hit) {
    const inv = dir.map(d => 1 / d), { P, T } = this, stack = [this.root];
    while (stack.length) {
      const node = stack.pop(), b = node.b;
      let lo = 0, hi = max;
      for (let k = 0; k < 3; k++) {
        if (dir[k] === 0) { if (from[k] < b[k] || from[k] > b[3 + k]) hi = -1; continue; }
        const p = (b[k] - from[k]) * inv[k], q = (b[3 + k] - from[k]) * inv[k];
        lo = Math.max(lo, Math.min(p, q)); hi = Math.min(hi, Math.max(p, q));
      }
      if (lo > hi) continue;
      if (!node.list) { stack.push(node.l, node.r); continue; }
      for (const t of node.list) {
        const i = T[t * 3] * 3, j = T[t * 3 + 1] * 3, k = T[t * 3 + 2] * 3;
        const e1x = P[j] - P[i], e1y = P[j + 1] - P[i + 1], e1z = P[j + 2] - P[i + 2];
        const e2x = P[k] - P[i], e2y = P[k + 1] - P[i + 1], e2z = P[k + 2] - P[i + 2];
        const hx = dir[1] * e2z - dir[2] * e2y, hy = dir[2] * e2x - dir[0] * e2z, hz = dir[0] * e2y - dir[1] * e2x;
        const det = e1x * hx + e1y * hy + e1z * hz;
        if (Math.abs(det) < 1e-14) continue;
        const sx = from[0] - P[i], sy = from[1] - P[i + 1], sz = from[2] - P[i + 2];
        const u = (sx * hx + sy * hy + sz * hz) / det;
        if (u < 0 || u > 1) continue;
        const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
        const v = (dir[0] * qx + dir[1] * qy + dir[2] * qz) / det;
        if (v < 0 || u + v > 1) continue;
        const d = (e2x * qx + e2y * qy + e2z * qz) / det;
        if (d >= 0 && d <= max) { const limit = hit(d, t, det); if (limit !== undefined) max = limit; }
      }
    }
  }
  cast(from, dir, max = 1e9) {
    let best = null;
    this.rays(from, dir, max, (d, t) => { best = { dist: d, tri: t }; return d; });
    if (best) best.point = add(from, dir, best.dist);
    return best;
  }
  inside(p) {                                             // winding number, three votes
    let votes = 0;
    for (const dir of [[0.137, 0.291, 0.947], [-0.813, 0.371, 0.449], [0.413, -0.823, -0.389]]) {
      let wind = 0;
      this.rays(p, dir, 1e9, (d, t, det) => { wind += det < 0 ? 1 : -1; });
      if (wind > 0) votes++;
    }
    return votes >= 2;
  }
  nearest(p) {
    let best = Infinity, out = null;
    const gap = b => {
      let d = 0;
      for (let k = 0; k < 3; k++) { const e = Math.max(b[k] - p[k], 0, p[k] - b[3 + k]); d += e * e; }
      return d;
    };
    const visit = node => {
      if (gap(node.b) >= best) return;
      if (node.list) {
        for (const t of node.list) {
          const q = closestOnTriangle(p, this.corner(t, 0), this.corner(t, 1), this.corner(t, 2));
          const e = sub(q, p), d = dot(e, e);
          if (d < best) { best = d; out = { point: q, tri: t }; }
        }
      } else if (gap(node.l.b) < gap(node.r.b)) { visit(node.l); visit(node.r); }
      else { visit(node.r); visit(node.l); }
    };
    visit(this.root);
    out.dist = Math.sqrt(best);
    return out;
  }
  overlaps(box, at, found) {
    const stack = [this.root];
    const apart = (b, i) => {
      for (let k = 0; k < 3; k++) if (b[i + k] > box[at + 3 + k] || b[i + 3 + k] < box[at + k]) return true;
      return false;
    };
    while (stack.length) {
      const node = stack.pop();
      if (apart(node.b, 0)) continue;
      if (!node.list) stack.push(node.l, node.r);
      else for (const t of node.list) if (!apart(this.box, t * 6)) found(t);
    }
  }
}
function closestOnTriangle(p, a, b, c) {
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a), d1 = dot(ab, ap), d2 = dot(ac, ap);
  if (d1 <= 0 && d2 <= 0) return a;
  const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp);
  if (d3 >= 0 && d4 <= d3) return b;
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return add(a, ab, d1 / (d1 - d3));
  const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp);
  if (d6 >= 0 && d5 <= d6) return c;
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return add(a, ac, d2 / (d2 - d6));
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return add(b, sub(c, b), (d4 - d3) / (d4 - d3 + d5 - d6));
  const k = 1 / (va + vb + vc);
  return add(add(a, ab, vb * k), ac, vc * k);
}

// ==================== caverns, ramps and cave mouths ====================
function planCaves(seed, o, bvh) {
  const rng = new PyRandom(seed * 7919 + 13);
  const size = o.cavernSize * CM, width = o.tunnelWidth * CM, radius = o.radius * CM;
  const steep = Math.tan(o.rampAngle * Math.PI / 180), wall = 1.2;   // thinnest rock, meters
  let rooms = [], paths = [];
  const floorOf = q => [q.x, q.y, q.z];

  const solid = (p, gap) => {
    const hit = bvh.nearest(p);
    return dot(sub(hit.point, p), bvh.normal(hit.tri)) > 0 && hit.dist >= gap;
  };
  const roomFits = q => {
    for (let n = 0; n < 12; n++) for (const [k, up] of [[0.95, 0], [1, 0.35], [0.5, 1]]) {
      const a = n * Math.PI / 6;
      if (!solid([q.x + q.radius * k * Math.cos(a), q.y + q.radius * k * Math.sin(a), q.z + q.height * up], wall)) return false;
    }
    return true;
  };
  const tunnelFits = (path, skip, nearExit = 0) => {
    for (const p of path.slice(0, Math.max(0, path.length - nearExit)))
      if (!solid(add(p, [0, 0, width / 2]), width / 2 + wall * 0.6)) return false;
    for (const p of path) for (const q of rooms) {        // do not break into other caverns
      if (skip.includes(q)) continue;
      if (Math.hypot(p[0] - q.x, p[1] - q.y) < q.radius + width / 2 + 0.5
          && p[2] < q.z + q.height + 0.8 && p[2] + width > q.z - 0.8) return false;
    }
    return true;
  };
  const line = points => {
    const out = [points[0]];
    for (let i = 1; i < points.length; i++) {
      const n = Math.max(1, Math.floor(len(sub(points[i], points[i - 1])) / 0.5));
      for (let k = 1; k <= n; k++) out.push(mix(points[i - 1], points[i], k / n));
    }
    return out;
  };
  // Tunnels must leave a cavern in clearly different directions, or one digs away the other's ramp
  const doorFree = (room, d) => paths.every(path => [path, path.slice().reverse()].every(p => {
    if (Math.hypot(p[0][0] - room.x, p[0][1] - room.y) > 1e-6) return true;
    const e = p[p.length - 1], away = unit([e[0] - room.x, e[1] - room.y, 0]), side = unit([d[0], d[1], 0]);
    return dot(away, side) < 0.57;                        // at least 55 degrees apart
  }));
  // Flat inside each cavern, one steady ramp between them
  const link = (a, b) => {
    const pa = floorOf(a), pb = floorOf(b), flat = [pb[0] - pa[0], pb[1] - pa[1], 0];
    const gap = len(flat) - 0.8 * (a.radius + b.radius);
    if (gap < 1.5 || Math.abs(pb[2] - pa[2]) > steep * gap) return null;
    const d = unit(flat);
    if (!doorFree(a, d)) return null;
    return line([pa, add(pa, d, a.radius * 0.8), add(pb, d, -b.radius * 0.8), pb]);
  };
  // From a cavern floor up through the grass
  const rampUp = room => {
    const a = rng.uniform(0, TAU), d = [Math.cos(a), Math.sin(a), 0];
    const start = floorOf(room), foot = add(start, d, room.radius * 0.8);
    const run = -room.z / (steep * rng.uniform(0.8, 1));
    const exit = add(add(foot, d, run), [0, 0, -room.z]);
    for (const side of [-1, 0, 1]) {                      // stay on the grass, away from the rim
      const q = add(add(exit, [-d[1], d[0], 0], side * width), d, 1.5);
      if (!solid([q[0], q[1], -1], 0.9)) return null;
    }
    if (!doorFree(room, d)) return null;
    const path = line([start, foot, exit, add(exit, unit(sub(exit, foot)), 5)]);
    const climb = path.filter(p => p[2] > -width - wall).length;
    return tunnelFits(path, [room], climb) ? path : null;
  };
  // From a cavern out through the cliff
  const mouth = room => {
    const a = rng.uniform(0, TAU), d = [Math.cos(a), Math.sin(a), rng.uniform(-0.1, 0.8) * steep];
    const start = floorOf(room), foot = add(start, [d[0], d[1], 0], room.radius * 0.8), dir = unit(d);
    const hit = bvh.cast(add(foot, [0, 0, width / 2]), dir, 40);
    if (!hit || hit.dist <= 2 || hit.dist >= 13 || hit.point[2] > -width - 0.5) return null;
    if (!doorFree(room, d)) return null;
    const path = line([start, foot, add(foot, dir, hit.dist + 4)]);
    return tunnelFits(path, [room], Math.floor((4 + width) / 0.5) + 2) ? path : null;
  };

  for (let wanted = o.cavernCount; wanted > 0; wanted--) {  // drop a cavern if they cannot all fit
    for (let attempt = 0; attempt < 60; attempt++) {
      rooms = []; paths = [];
      for (let n = 0; n < wanted; n++) {
        const placed = firstOf(150, () => {
          const rad = size * rng.uniform(0.75, 1.2);
          const h = Math.min(rad * 0.95, 1.2 * width) * rng.uniform(0.95, 1.2);
          const z = n === 0 ? -(h + rng.uniform(1.8, 3)) : rooms[n - 1].z - rng.uniform(1, 3.5);
          const reach = radius * 0.6 * Math.sqrt(rng.random()), a = rng.uniform(0, TAU);
          const room = { x: reach * Math.cos(a), y: reach * Math.sin(a), z, radius: rad, height: h };
          if (!roomFits(room) || rooms.some(q =>
            Math.hypot(room.x - q.x, room.y - q.y) < rad + q.radius + 1 && z + h + 1 > q.z)) return null;
          if (n) {
            const path = link(rooms[n - 1], room);
            if (!path || !tunnelFits(path, [rooms[n - 1]])) return null;
            paths.push(path);
          }
          rooms.push(room);
          return room;
        });
        if (!placed) break;
      }
      if (rooms.length < wanted) continue;
      const up = firstOf(80, () => rampUp(rooms[0]));
      if (!up) continue;
      paths.push(up);
      for (let n = 0; n < o.caveMouths; n++) {
        for (const q of [rooms[mod(wanted - 1 - n, wanted)], ...rooms]) {
          const out = firstOf(40, () => mouth(q));
          if (out) { paths.push(out); break; }
        }
      }
      return { rooms, paths };
    }
  }
  return { rooms: [], paths: [] };
}

// Distance to the empty space of the caves: negative inside, positive in rock
function caveField(seed, o, { rooms, paths }) {
  const w = o.tunnelWidth * CM / 2, cell = o.voronoiSize * CM, deep = o.voronoiDepth * CM;
  const plates = (x, y, z) => {                           // plates push in, cracks cut into the rock
    if (!deep) return 0;
    const t = smooth(0, 0.4, voronoiEdge(x / cell, y / cell, z / cell, seed));
    return deep * (0.6 - t);
  };
  const arch = [[w, 0], [w * 1.05, w * 0.9], [w * 0.75, w * 1.6], [0, w * 1.95]].map((a, i, all) => {
    const b = all[i + 1];
    if (!b) return null;
    const n = Math.hypot(b[1] - a[1], a[0] - b[0]);
    return [(b[1] - a[1]) / n, (a[0] - b[0]) / n, ((b[1] - a[1]) * a[0] + (a[0] - b[0]) * a[1]) / n];
  }).filter(Boolean);
  const tubes = paths.map(path => {
    const a = path[0], b = path[path.length - 1], flat = [b[0] - a[0], b[1] - a[1], 0], size = len(flat);
    const d = mul(flat, 1 / size), s = path.map(p => (p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]);
    return { a, d, size, s, z: path.map(p => p[2]) };
  });
  const along = (t, s) => {                               // tunnel floor height at distance s
    let i = 1;
    while (i < t.s.length - 1 && t.s[i] < s) i++;
    return lerp(t.z[i - 1], t.z[i], clamp01((s - t.s[i - 1]) / (t.s[i] - t.s[i - 1] || 1)));
  };
  // Tunnels that start or end in each cavern
  const doors = rooms.map(q => tubes.filter((t, i) => [paths[i][0], paths[i][paths[i].length - 1]]
    .some(p => Math.hypot(p[0] - q.x, p[1] - q.y) < 1e-6)));
  return (x, y, z) => {
    let best = Infinity, near = Infinity, bump = null;
    const join = (sides, floor) => {                      // floors stay flat and walkable
      near = Math.max(sides, floor);
      if (near > best + deep || near > 1.2 || near < -1.2) { best = Math.min(best, near); return; }
      if (bump === null) bump = plates(x, y, z);
      best = Math.min(best, Math.max(sides - bump, floor));
    };
    for (let i = 0; i < rooms.length; i++) {
      const q = rooms[i], dx = x - q.x, dy = y - q.y, dz = z - q.z, up = q.height / 1.25, r = Math.hypot(dx, dy) || 1e-6;
      if (r > q.radius * 1.3 + 2) { best = Math.min(best, 2); continue; }
      const wob = 1 + 0.16 * gradientNoise(dx / r * 1.7 + q.x, dy / r * 1.7 + q.y, dz / up * 1.2 + q.z);
      const rad = q.radius * wob, h = dz - up * 0.25;
      const k0 = Math.hypot(r / rad, h / up), k1 = Math.hypot(r / rad / rad, h / up / up);
      let floor = q.z;                                    // ramps rise from the cavern floor, no step
      for (const t of doors[i]) {
        const tx = x - t.a[0], ty = y - t.a[1], s = tx * t.d[0] + ty * t.d[1];
        const side = Math.abs(tx * t.d[1] - ty * t.d[0]);
        if (s > 0 && s < t.size) floor = Math.max(floor, along(t, s) - Math.max(0, side - w * 0.9));
      }
      join(k0 * (k0 - 1) / (k1 || 1), floor - z);
    }
    for (const t of tubes) {
      const dx = x - t.a[0], dy = y - t.a[1], s = dx * t.d[0] + dy * t.d[1];
      const side = Math.abs(dx * t.d[1] - dy * t.d[0]);
      if (side > w + 2 || s < -2 || s > t.size + 2) { best = Math.min(best, 2); continue; }
      const v = z - along(t, s);
      let shape = Math.max(-s, s - t.size);
      for (const e of arch) shape = Math.max(shape, side * e[0] + v * e[1] - e[2]);
      join(shape, -v);
    }
    return best;
  };
}

// ==================== lakes and rivers ====================
const SHORE = 48;
function planWater(seed, o, mesh) {
  const rng = new PyRandom(seed * 104729 + 71), bvh = new BVH(mesh);
  const size = o.lakeSize * CM, half = o.riverWidth * CM / 2, deep = o.waterDepth * CM, radius = o.radius * CM;

  // Height of the grass, or null over a cave opening or past the rim
  const ground = (x, y) => {
    const hit = bvh.cast([x, y, 20], [0, 0, -1]);
    return hit && mesh.M[hit.tri] === 0 ? hit.point[2] : null;
  };
  const roofOk = (x, y, bed) => {                         // enough rock below, so no cave floods
    const hit = bvh.cast([x, y, bed], [0, 0, -1]);
    return hit !== null && hit.dist > 0.5;
  };
  const rimDistance = d => {
    let lo = 0, hi = 0;
    for (; hi < radius * 2; hi += 0.25) if (ground(d[0] * hi, d[1] * hi) !== null) lo = hi;
    hi = lo + 0.25;
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) / 2;
      if (ground(d[0] * mid, d[1] * mid) !== null) lo = mid; else hi = mid;
    }
    return lo;
  };
  const makeLake = () => {
    const a = rng.uniform(0, TAU), reach = radius * 0.45 * Math.sqrt(rng.random());
    const x = reach * Math.cos(a), y = reach * Math.sin(a), base = size * rng.uniform(0.8, 1.2), off = rng.uniform(0, 50);
    const dirs = Array.from({ length: SHORE }, (_, k) => [Math.cos(k * TAU / SHORE), Math.sin(k * TAU / SHORE)]);
    const shore = dirs.map(([c, s]) => base * (1 + 0.35 * gradientNoise(c * 1.3 + off, s * 1.3, off)));
    let level = 99;
    for (let k = 0; k < SHORE; k++) for (const grow of [0, 0.6, 1.4]) {
      const z = ground(x + dirs[k][0] * (shore[k] + grow), y + dirs[k][1] * (shore[k] + grow));
      if (z === null) return null;
      level = Math.min(level, z);
    }
    level -= 0.15;
    for (let k = 0; k < SHORE; k++) for (const q of [0, 0.4, 0.8])
      if (!roofOk(x + dirs[k][0] * shore[k] * q, y + dirs[k][1] * shore[k] * q, level - deep * 1.2)) return null;
    return { x, y, level, shore };
  };
  const makeRiver = (lake, taken, pond) => {
    const a = rng.uniform(0, TAU);
    if (taken.some(b => Math.abs(mod(a - b + Math.PI, TAU) - Math.PI) < 1)) return null;
    const out = [Math.cos(a), Math.sin(a), 0], start = [lake.x, lake.y, 0], end = mul(out, rimDistance(out));
    const way = sub(end, start), span = len(way), turn = mul(unit([-way[1], way[0], 0]), rng.uniform(-0.3, 0.3) * span);
    const p1 = add(mix(start, end, 0.4), turn), p2 = add(end, out, -span * 0.35);
    const phase = rng.uniform(0, 6), bend = rng.uniform(0.6, 1.3), count = Math.max(12, Math.floor(span * 5));
    const raw = [];
    for (let k = 0; k <= count; k++) {
      const u = k / count, v = 1 - u, t = unit(mix(sub(p1, start), sub(end, p2), u));
      const p = [0, 1].map(i => start[i] * v ** 3 + p1[i] * 3 * u * v * v + p2[i] * 3 * u * u * v + end[i] * u ** 3);
      const sway = bend * Math.sin(u * 9 + phase) * Math.sin(u * Math.PI) ** 2;
      raw.push([p[0] - t[1] * sway, p[1] + t[0] * sway, 0]);
    }
    let first = 0;
    raw.forEach((p, k) => {
      const dx = p[0] - lake.x, dy = p[1] - lake.y;
      if (Math.hypot(dx, dy) < shoreAt(lake, Math.atan2(dy, dx)) * 0.85) first = k;
    });
    const path = [raw[first]];
    for (let k = first + 1, walk = 0; k < raw.length; k++) {   // even 0.4 m steps
      walk += len(sub(raw[k], raw[k - 1]));
      if (walk >= 0.4) { path.push(raw[k]); walk = 0; }
    }
    path[path.length - 1] = end;
    const n = path.length;
    if (n < 10) return null;
    const spot = rng.uniform(0.4, 0.6), bulge = pond ? size * rng.uniform(0.45, 0.65) : 0;
    const widths = [], sides = [];
    let levels = [], low = lake.level;
    for (let k = 0; k < n; k++) {
      const u = k / (n - 1), p = path[k], step = sub(path[Math.min(k + 1, n - 1)], path[Math.max(k - 1, 0)]);
      const t = unit(mix(step, mul(out, len(step)), Math.max(0, u * 5 - 4))), side = [-t[1], t[0], 0];
      const w = half * (1 + 0.25 * gradientNoise(p[0] * 0.35, p[1] * 0.35, 0.5))
        + bulge * Math.exp(-(((u - spot) * span / size) ** 2) * 1.5);
      const inside = len(sub(end, p)) > 2;
      for (const c of [-1, -0.5, 0, 0.5, 1]) {
        const q = add(p, side, c * (w + (Math.abs(c) === 1 ? 0.7 : 0))), z = ground(q[0], q[1]);
        if (z === null) { if (inside) return null; continue; }
        low = Math.min(low, z - 0.15);
        if (inside && !roofOk(q[0], q[1], low - deep)) return null;
      }
      widths.push(w); levels.push(low); sides.push(side);
    }
    for (let i = 0; i < 6; i++)                           // gentle downhill flow, never uphill
      levels = levels.map((z, k) => k && k < n - 1 ? (levels[k - 1] + z + levels[k + 1]) / 3 : z);
    return { path, widths, levels, sides, out, angle: a };
  };

  let best = { lake: null, rivers: [] };
  for (let i = 0; i < 40; i++) {
    const lake = firstOf(60, makeLake);
    if (!lake) continue;
    const rivers = [];
    for (let n = 0; n < o.riverCount; n++) {
      const river = firstOf(40, () => makeRiver(lake, rivers.map(q => q.angle), n < o.lakeCount - 1));
      if (river) rivers.push(river);
    }
    if (!best.lake || rivers.length > best.rivers.length) best = { lake, rivers };
    if (rivers.length >= o.riverCount) break;
  }
  return best;
}
function shoreAt(lake, angle) {
  const k = mod(angle, TAU) / TAU * SHORE, i = Math.floor(k);
  return lerp(lake.shore[i % SHORE], lake.shore[(i + 1) % SHORE], k - i);
}
const riverDepth = (o, u) => o.waterDepth * CM * (1 - 0.45 * Math.max(0, u * 4 - 3));  // shallower at the lip

// Distance to the space dug out for water, banks included
function waterField(o, { lake, rivers }) {
  const deep = o.waterDepth * CM;
  const bank = (h, table) => {                            // half width at height h above the water
    let i = 1;
    while (i < table.length - 1 && table[i][0] < h) i++;
    const [a, b] = [table[i - 1], table[i]];
    return lerp(a[1], b[1], (h - a[0]) / (b[0] - a[0]));
  };
  const lines = rivers.map(r => {
    const n = r.path.length, last = n - 1, pts = r.path.map((p, k) => [p[0], p[1], r.widths[k], r.levels[k], riverDepth(o, k / last)]);
    const e = pts[last];
    pts.push([e[0] + r.out[0] * 3, e[1] + r.out[1] * 3, e[2], e[3], e[4]]);   // cut clean through the rim
    return pts;
  });
  return (x, y) => {                                      // one lookup per column, then fast in z
    const dx = x - lake.x, dy = y - lake.y, r = Math.hypot(dx, dy), shore = shoreAt(lake, Math.atan2(dy, dx));
    const near = lines.map(pts => {
      let best = Infinity, hit = null;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i], ex = b[0] - a[0], ey = b[1] - a[1];
        const k = clamp01(((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey || 1));
        const d = Math.hypot(a[0] + ex * k - x, a[1] + ey * k - y) - lerp(a[2], b[2], k);
        if (d < best) { best = d; hit = [lerp(a[2], b[2], k), lerp(a[3], b[3], k), lerp(a[4], b[4], k)]; }
      }
      return [best + hit[0], ...hit];
    });
    return z => {
      let h = z - lake.level;
      let f = Math.max(-deep * 1.2 - h, h - 3, 0.75 * (r - bank(h, [
        [-deep * 1.2, shore * 0.55], [-deep * 0.7, shore * 0.85], [0, shore], [0.5, shore + 0.6], [3, shore + 1.6]])));
      for (const [c, w, level, d] of near) {
        h = z - level;
        f = Math.min(f, Math.max(-d - h, h - 3, 0.75 * (c - bank(h, [[-d, w * 0.6], [0, w], [0.5, w + 0.5], [3, w + 1.2]]))));
      }
      return f;
    };
  };
}

// ==================== turning a field into a mesh (surface nets) ====================
// column(x, y) returns a function of z. Negative means inside the shape.
function meshField(column, lo, hi, step, smoothing) {
  const nx = Math.ceil((hi[0] - lo[0]) / step) + 1, ny = Math.ceil((hi[1] - lo[1]) / step) + 1, nz = Math.ceil((hi[2] - lo[2]) / step) + 1;
  const F = new Float32Array(nx * ny * nz), at = (i, j, k) => (i * ny + j) * nz + k;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const f = column(lo[0] + i * step, lo[1] + j * step);
    for (let k = 0; k < nz; k++) {
      const edge = !i || !j || !k || i === nx - 1 || j === ny - 1 || k === nz - 1;
      F[at(i, j, k)] = edge ? 1 : f(lo[2] + k * step) || 1e-6;
    }
  }
  // Fill corners that touch only diagonally, so the surface never pinches
  const off = Array.from({ length: 8 }, (_, c) => at(c & 1, (c >> 1) & 1, c >> 2));
  const faces = [[0, 1, 3, 2], [4, 5, 7, 6], [0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5]];
  for (let changed = true, pass = 0; changed && pass < 30; pass++) {
    changed = false;
    for (let i = 0; i < nx - 1; i++) for (let j = 0; j < ny - 1; j++) for (let k = 0, b = at(i, j, 0); k < nz - 1; k++, b++) {
      let bits = 0;
      for (let c = 0; c < 8; c++) if (F[b + off[c]] < 0) bits |= 1 << c;
      if (bits === 0 || bits === 255) continue;
      const fill = c => { F[b + off[c]] = -1e-3; bits |= 1 << c; changed = true; };
      for (const q of faces) {
        const [p0, p1, p2, p3] = q.map(c => (bits >> c) & 1);
        if (p0 === p2 && p1 === p3 && p0 !== p1) fill(p0 ? q[1] : q[0]);
      }
      for (let c = 0; c < 4; c++) {
        const pair = (1 << c) | (1 << (7 - c));
        if (bits === pair) fill(c ^ 1); else if ((bits ^ 255) === pair) fill(c);
      }
    }
  }
  const P = [], T = [], cellId = new Int32Array(F.length).fill(-1);
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let i = 0; i < nx - 1; i++) for (let j = 0; j < ny - 1; j++) for (let k = 0; k < nz - 1; k++) {
    const b = at(i, j, k);
    let n = 0, x = 0, y = 0, z = 0;
    for (const [c, d] of edges) {
      const p = F[b + off[c]], q = F[b + off[d]];
      if (p < 0 === q < 0) continue;
      const t = p / (p - q);
      x += lerp(c & 1, d & 1, t); y += lerp((c >> 1) & 1, (d >> 1) & 1, t); z += lerp(c >> 2, d >> 2, t); n++;
    }
    if (!n) continue;
    cellId[b] = P.length / 3;
    P.push(lo[0] + (i + x / n) * step, lo[1] + (j + y / n) * step, lo[2] + (k + z / n) * step);
  }
  const [X, Y, Z] = [ny * nz, nz, 1];
  for (let b = 0; b < F.length; b++) if (cellId[b] >= 0) {
    const s = F[b] < 0;
    for (const [e, u, v] of [[X, Y, Z], [Y, Z, X], [Z, X, Y]]) {
      if (F[b + e] < 0 === s) continue;
      const q = [cellId[b - u - v], cellId[b - v], cellId[b], cellId[b - u]];
      if (!s) q.reverse();
      T.push(q[0], q[1], q[2], q[0], q[2], q[3]);
    }
  }
  relax(P, T, smoothing);
  return { P, T };
}
function relax(P, T, times) {
  const n = P.length / 3;
  for (let pass = 0; pass < times; pass++) {
    const S = new Float64Array(P.length), C = new Uint16Array(n);
    for (let t = 0; t < T.length; t += 3) for (let k = 0; k < 3; k++) {
      const a = T[t + k], b = T[t + (k + 1) % 3];
      C[a]++;
      for (let c = 0; c < 3; c++) S[a * 3 + c] += P[b * 3 + c];
    }
    for (let i = 0; i < n; i++) if (C[i]) for (let c = 0; c < 3; c++) P[i * 3 + c] = lerp(P[i * 3 + c], S[i * 3 + c] / C[i], 0.5);
  }
}

// ==================== carving: solid A minus shape B ====================
// Every crossing point is shared by the triangles around it, so no cracks can open.
// If floating point trips it up, the cutter is nudged by a hair and it tries again.
function carve(A, B, slot) {
  let problem;
  for (let attempt = 0; attempt < 8; attempt++) {
    const rng = new PyRandom(attempt + 1), nudge = 2e-5 * 3 ** attempt;
    try { return tryCarve(A, { P: B.P.map(v => v + rng.uniform(-nudge, nudge)), T: B.T }, slot); }
    catch (e) { if (!e.carve) throw e; problem = e; }
  }
  throw new Error("SkyIslandGenerator: could not carve this island (" + problem.message + ")");
}
const carveError = text => Object.assign(new Error(text), { carve: true });

function tryCarve(A, B, slot) {
  const nA = A.P.length / 3, tA = A.T.length / 3, tB = B.T.length / 3;
  const P = Array.from(A.P).concat(Array.from(B.P));
  const T = Array.from(A.T).concat(Array.from(B.T, v => v + nA));
  const BIG = 2 ** 26, key = (a, b) => a < b ? a * BIG + b : b * BIG + a;

  // Which side is d of plane abc? Points are sorted first, so neighbors always agree.
  const side = (a, b, c, d) => {
    let s = 1;
    if (a > b) { [a, b] = [b, a]; s = -s; } if (c > d) { [c, d] = [d, c]; s = -s; }
    if (a > c) { [a, c] = [c, a]; s = -s; } if (b > d) { [b, d] = [d, b]; s = -s; }
    if (b > c) { [b, c] = [c, b]; s = -s; }
    a *= 3; b *= 3; c *= 3; d *= 3;
    const ax = P[a] - P[d], ay = P[a + 1] - P[d + 1], az = P[a + 2] - P[d + 2];
    const bx = P[b] - P[d], by = P[b + 1] - P[d + 1], bz = P[b + 2] - P[d + 2];
    const cx = P[c] - P[d], cy = P[c + 1] - P[d + 1], cz = P[c + 2] - P[d + 2];
    return (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx) >= 0 ? 1 : -1) * s;
  };
  const volume = (t, p) => {
    const a = T[t * 3] * 3, b = T[t * 3 + 1] * 3, c = T[t * 3 + 2] * 3; p *= 3;
    const u = [P[a] - P[p], P[a + 1] - P[p + 1], P[a + 2] - P[p + 2]];
    return dot(u, cross([P[b] - P[p], P[b + 1] - P[p + 1], P[b + 2] - P[p + 2]], [P[c] - P[p], P[c + 1] - P[p + 1], P[c + 2] - P[p + 2]]));
  };

  const points = new Map(), onEdge = new Map(), cuts = new Map(), seam = new Set();
  const pierce = (a, b, t) => {                           // edge ab through triangle t: point id or -1
    if (a > b) [a, b] = [b, a];
    const [i, j, k] = [T[t * 3], T[t * 3 + 1], T[t * 3 + 2]];
    if (side(i, j, k, a) === side(i, j, k, b)) return -1;
    const s = side(a, b, i, j);
    if (s !== side(a, b, j, k) || s !== side(a, b, k, i)) return -1;
    const name = a + "," + b + "," + t;
    let id = points.get(name);
    if (id === undefined) {
      const va = volume(t, a), vb = volume(t, b), f = va === vb ? 0.5 : clamp01(va / (va - vb));
      id = P.length / 3;
      for (let c = 0; c < 3; c++) P.push(lerp(P[a * 3 + c], P[b * 3 + c], f));
      points.set(name, id);
      const e = key(a, b);
      if (!onEdge.has(e)) onEdge.set(e, []);
      onEdge.get(e).push([a, f, id]);
    }
    return id;
  };
  const note = (t, a, b) => { if (!cuts.has(t)) cuts.set(t, []); cuts.get(t).push([a, b]); };
  const treeA = new BVH(A), treeB = new BVH(B);
  for (let b = 0; b < tB; b++) treeA.overlaps(treeB.box, b * 6, a => {
    const u = b + tA, hits = [];
    for (let k = 0; k < 3; k++) {
      const p = pierce(T[a * 3 + k], T[a * 3 + (k + 1) % 3], u), q = pierce(T[u * 3 + k], T[u * 3 + (k + 1) % 3], a);
      if (p >= 0) hits.push(p);
      if (q >= 0) hits.push(q);
    }
    if (!hits.length) return;
    if (hits.length !== 2) throw carveError("degenerate crossing");
    note(a, hits[0], hits[1]); note(u, hits[0], hits[1]);
    seam.add(key(hits[0], hits[1]));
  });
  for (const list of onEdge.values()) list.sort((p, q) => p[1] - q[1]);

  // Split every crossed triangle along its cuts
  const parts = [[], []], mats = [];
  for (let t = 0; t < tA + tB; t++) {
    const which = t < tA ? 0 : 1, c = [T[t * 3], T[t * 3 + 1], T[t * 3 + 2]];
    const out = cuts.has(t) ? splitTriangle(P, c, cuts.get(t), onEdge, key) : c;
    for (const v of out) parts[which].push(v);
    if (!which) for (let i = 0; i < out.length; i += 3) mats.push(A.M[t]);
  }

  // Patches bounded by the cut are entirely in or out, so test one point of each
  const outT = [], outM = [];
  parts.forEach((list, which) => {
    const other = which ? treeA : treeB, patch = patches(list, key, seam);
    const best = new Map();
    for (let t = 0; t < patch.length; t++) {
      const [a, b, c] = [0, 1, 2].map(k => { const i = list[t * 3 + k] * 3; return [P[i], P[i + 1], P[i + 2]]; });
      const area = len(cross(sub(b, a), sub(c, a)));
      if (!best.has(patch[t]) || best.get(patch[t]).area < area)
        best.set(patch[t], { area, p: mul(add(add(a, b), c), 1 / 3) });
    }
    for (const q of best.values()) q.keep = other.inside(q.p) === !!which;
    for (let t = 0; t < patch.length; t++) if (best.get(patch[t]).keep) {
      const [a, b, c] = [list[t * 3], list[t * 3 + 1], list[t * 3 + 2]];
      if (which) outT.push(a, c, b); else outT.push(a, b, c);
      outM.push(which ? slot : mats[t]);
    }
  });

  const half = new Set();                                 // closed surface: every edge used once each way
  for (let t = 0; t < outT.length; t++) {
    const a = outT[t], b = outT[t - t % 3 + (t + 1) % 3], k = a * BIG + b;
    if (half.has(k)) throw carveError("overlapping faces");
    half.add(k);
  }
  for (const k of half) if (!half.has((k % BIG) * BIG + Math.floor(k / BIG))) throw carveError("open edge");

  // Remove loose crumbs, then pack the vertices
  const piece = patches(outT, key, null), count = new Map();
  for (const p of piece) count.set(p, (count.get(p) || 0) + 1);
  const biggest = Math.max(...count.values()), used = new Map(), R = { P: [], T: [], M: [] };
  piece.forEach((p, t) => {
    if (count.get(p) < biggest * 0.02) return;
    for (let k = 0; k < 3; k++) {
      const v = outT[t * 3 + k];
      if (!used.has(v)) { used.set(v, used.size); R.P.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); }
      R.T.push(used.get(v));
    }
    R.M.push(outM[t]);
  });
  return R;
}
// Label triangles that connect without crossing the seam
function patches(list, key, seam) {
  const n = list.length / 3, up = Int32Array.from({ length: n }, (_, i) => i), open = new Map();
  const find = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) {
    const e = key(list[t * 3 + k], list[t * 3 + (k + 1) % 3]);
    if (seam && seam.has(e)) continue;
    if (open.has(e)) up[find(t)] = find(open.get(e)); else open.set(e, t);
  }
  return Array.from(up, (_, i) => find(i));
}
function splitTriangle(P, c, segments, onEdge, key) {
  // Flatten to 2D, keeping the triangle counterclockwise
  const at = v => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], o = at(c[0]);
  const n = cross(sub(at(c[1]), o), sub(at(c[2]), o)), ax = unit(sub(at(c[1]), o)), ay = cross(unit(n), ax);
  const flat = new Map();
  const xy = v => { if (!flat.has(v)) { const d = sub(at(v), o); flat.set(v, [dot(d, ax), dot(d, ay)]); } return flat.get(v); };
  const area2 = (a, b, d) => { const [p, q, r] = [xy(a), xy(b), xy(d)]; return (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); };

  const next = new Map(), join = (a, b) => { if (!next.has(a)) next.set(a, new Set()); next.get(a).add(b); };
  const ring = [];
  for (let k = 0; k < 3; k++) {
    const a = c[k], list = onEdge.get(key(a, c[(k + 1) % 3])) || [];
    const ids = list.map(q => q[2]);
    ring.push(a, ...(list.length && list[0][0] !== a ? ids.reverse() : ids));
  }
  ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; join(a, b); join(b, a); });
  for (const [a, b] of segments) { join(a, b); join(b, a); }

  // Walk around every region of the drawing
  const order = new Map();
  for (const [a, set] of next) {
    const p = xy(a);
    order.set(a, [...set].sort((u, v) => Math.atan2(xy(u)[1] - p[1], xy(u)[0] - p[0]) - Math.atan2(xy(v)[1] - p[1], xy(v)[0] - p[0])));
  }
  const seen = new Set(), regions = [], holes = [], rim = new Set(ring);
  for (const [a, list] of order) for (const b of list) {
    if (seen.has(a + "," + b)) continue;
    const loop = [];
    let u = a, v = b;
    while (!seen.has(u + "," + v)) {
      seen.add(u + "," + v); loop.push(u);
      const around = order.get(v), i = around.indexOf(u);
      [u, v] = [v, around[(i - 1 + around.length) % around.length]];
    }
    let s = 0;
    loop.forEach((p, i) => { const q = xy(p), r = xy(loop[(i + 1) % loop.length]); s += q[0] * r[1] - q[1] * r[0]; });
    if (s > 0) regions.push({ loop, s }); else if (!loop.some(p => rim.has(p))) holes.push(loop);
  }
  for (const hole of holes) {                             // a cut that never reaches the triangle's border
    const p = xy(hole[0]);
    const home = regions.filter(r => !r.loop.includes(hole[0]) && insideLoop(p, r.loop.map(xy))).sort((a, b) => a.s - b.s)[0];
    if (!home) throw carveError("lost hole");
    let best = null;
    const walls = [home.loop, hole].flatMap(l => l.map((a, i) => [a, l[(i + 1) % l.length]]));
    home.loop.forEach((a, i) => hole.forEach((b, j) => {
      const d = Math.hypot(xy(a)[0] - xy(b)[0], xy(a)[1] - xy(b)[1]);
      if (best && best.d <= d) return;
      if (walls.some(([u, v]) => u !== a && u !== b && v !== a && v !== b
        && area2(a, b, u) > 0 !== area2(a, b, v) > 0 && area2(u, v, a) > 0 !== area2(u, v, b) > 0)) return;
      best = { d, i, j };
    }));
    if (!best) throw carveError("blocked hole");
    const turn = hole.slice(best.j).concat(hole.slice(0, best.j));
    home.loop.splice(best.i + 1, 0, ...turn, hole[best.j], home.loop[best.i]);
  }

  // Cut each region into triangles, best-shaped corner first
  const out = [];
  let total = 0;
  for (const { loop } of regions) {
    const l = loop.slice();
    while (l.length > 3) {
      let best = -1, score = -Infinity;
      for (let i = 0; i < l.length; i++) {
        const a = l[(i + l.length - 1) % l.length], b = l[i], d = l[(i + 1) % l.length], s = area2(a, b, d);
        if (a === d) continue;
        const [p, q, r] = [xy(a), xy(b), xy(d)];
        const longest = Math.max(Math.hypot(p[0] - q[0], p[1] - q[1]), Math.hypot(q[0] - r[0], q[1] - r[1]), Math.hypot(r[0] - p[0], r[1] - p[1]));
        let shape = s / (longest * longest || 1);
        if (shape <= 1e-9) shape -= 10;                   // flat corners only as a last resort
        else if (l.some(v => v !== a && v !== b && v !== d && area2(a, b, v) >= 0 && area2(b, d, v) >= 0 && area2(d, a, v) >= 0)) continue;
        if (shape > score) { score = shape; best = i; }
      }
      if (best < 0) throw carveError("stuck region");
      const tri = [l[(best + l.length - 1) % l.length], l[best], l[(best + 1) % l.length]];
      out.push(...tri); total += Math.abs(area2(...tri));
      l.splice(best, 1);
    }
    out.push(...l); total += Math.abs(area2(...l));
  }
  const full = area2(...c);
  if (Math.abs(total - full) > 1e-6 + full * 1e-3) throw carveError("crossing cuts");
  return out;
}
function insideLoop(p, loop) {
  let odd = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const [a, b] = [loop[i], loop[j]];
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) odd = !odd;
  }
  return odd;
}

// ==================== output ====================
function finish(mesh, o) {
  const { P, T, M } = mesh, names = MATERIALS, count = T.length / 3;
  const order = names.map(() => []);
  for (let t = 0; t < count; t++) order[M[t]].push(t);
  // Vertices are split where materials meet (hard line) and shared elsewhere (smooth)
  const pos = [], nor = [], idx = [], groups = [];
  order.forEach((list, m) => {
    if (!list.length) return;
    const ids = new Map(), start = idx.length;
    for (const t of list) {
      const v = [T[t * 3], T[t * 3 + 1], T[t * 3 + 2]], p = v.map(i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]);
      const face = unit(cross(sub(p[1], p[0]), sub(p[2], p[0])));
      for (let k = 0; k < 3; k++) {
        let id = o.smoothShading ? ids.get(v[k]) : undefined;
        if (id === undefined) {
          id = pos.length / 3; ids.set(v[k], id);
          pos.push(...p[k]); nor.push(0, 0, 0);
        }
        const angle = Math.acos(Math.max(-1, Math.min(1, dot(unit(sub(p[(k + 1) % 3], p[k])), unit(sub(p[(k + 2) % 3], p[k]))))));
        for (let c = 0; c < 3; c++) nor[id * 3 + c] += face[c] * angle;
        idx.push(id);
      }
    }
    groups.push({ material: names[m], start, count: idx.length - start });
  });
  const positions = new Float32Array(pos.length), normals = new Float32Array(nor.length), turn = toSpace(o.space);
  for (let i = 0; i < pos.length; i += 3) {
    positions.set(turn([pos[i], pos[i + 1], pos[i + 2]], true), i);
    normals.set(turn(unit([nor[i], nor[i + 1], nor[i + 2]]), false), i);
  }
  return { positions, normals, indices: Uint32Array.from(idx), groups };
}
function toSpace(space) {
  // Unreal is left-handed: flipping Y also gives the triangle order Unreal expects
  if (space === "unreal") return ([x, y, z], point) => point ? [x * 100, -y * 100, z * 100] : [x, -y, z];
  if (space === "three") return ([x, y, z]) => [x, z, -y];
  if (space === "blender") return p => p;
  throw new Error(`SkyIslandGenerator: unknown space "${space}". Use "unreal", "three" or "blender".`);
}

// ==================== public classes ====================
class SkyIsland {
  constructor(seed, water, data) { Object.assign(this, { seed, water }, data); }

  get triangleCount() { return this.indices.length / 3; }

  // Text of an .obj file, which nearly every 3D program can open
  toOBJ() {
    const out = [`# SkyIsland seed ${this.seed}`, "o SkyIsland"], f = x => +x.toFixed(4);
    for (const [tag, list] of [["v", this.positions], ["vn", this.normals]])
      for (let i = 0; i < list.length; i += 3) out.push(`${tag} ${f(list[i])} ${f(list[i + 1])} ${f(list[i + 2])}`);
    for (const g of this.groups) {
      out.push("usemtl SkyIsland_" + g.material);
      for (let i = g.start; i < g.start + g.count; i += 3)
        out.push("f " + [0, 1, 2].map(k => { const v = this.indices[i + k] + 1; return `${v}//${v}`; }).join(" "));
    }
    return out.join("\n") + "\n";
  }
}

class SkyIslandGenerator {
  /**
   * Build a complete sky island. The same seed always gives the same island.
   * @param {number}  seed     any whole number
   * @param {boolean} water    true = dig lake and river beds (the water itself is up to you)
   * @param {object}  options  optional overrides, see SkyIslandGenerator.DEFAULTS
   * @returns {SkyIsland}
   */
  static NewSkyIsland(seed = 7, water = true, options = {}) {
    if ((seed | 0) !== seed)
      throw new TypeError("SkyIslandGenerator: seed must be a whole number that fits in a 32-bit int");
    for (const name of Object.keys(options))
      if (!(name in DEFAULTS)) throw new TypeError(`SkyIslandGenerator: unknown option "${name}"`);
    const o = { ...DEFAULTS, ...options }, turn = toSpace(o.space), unitScale = o.space === "unreal" ? 100 : 1;

    let mesh = islandShell(seed, o), caves = { rooms: [], paths: [] }, plan = { lake: null, rivers: [] };
    if (o.cavernCount > 0) {
      caves = planCaves(seed, o, new BVH(mesh));
      if (caves.rooms.length) {
        const field = caveField(seed, o, caves), pad = o.voronoiDepth * CM + 1, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
        const grow = (p, r, h) => [[p[0] - r, p[1] - r, p[2]], [p[0] + r, p[1] + r, p[2] + h]].forEach(q => q.forEach((v, k) => {
          lo[k] = Math.min(lo[k], v - pad); hi[k] = Math.max(hi[k], v + pad);
        }));
        for (const q of caves.rooms) grow([q.x, q.y, q.z], q.radius * 1.2, q.height);
        for (const path of caves.paths) for (const p of path) grow(p, o.tunnelWidth * CM / 2, o.tunnelWidth * CM);
        mesh = carve(mesh, meshField((x, y) => z => field(x, y, z), lo, hi, o.voxel, 4), 2);
      }
    }
    if (water) {
      plan = planWater(seed, o, mesh);
      if (plan.lake) {
        const reach = [[plan.lake.x, plan.lake.y, Math.max(...plan.lake.shore)]];
        for (const r of plan.rivers) r.path.forEach((p, k) => reach.push([p[0], p[1], r.widths[k] + (k > r.path.length - 3 ? 3 : 0)]));
        const lo = [0, 1].map(k => Math.min(...reach.map(q => q[k] - q[2])) - 2.5), hi = [0, 1].map(k => Math.max(...reach.map(q => q[k] + q[2])) + 2.5);
        const low = Math.min(plan.lake.level, ...plan.rivers.map(r => Math.min(...r.levels)));
        lo.push(low - o.waterDepth * CM * 1.2 - 0.6); hi.push(plan.lake.level + 3.6);
        mesh = carve(mesh, meshField(waterField(o, plan), lo, hi, o.voxel, 3), 3);
      }
    }

    const place = p => turn(p, true);
    return new SkyIsland(seed, water, {
      ...finish(mesh, o),
      caverns: caves.rooms.map(q => ({ floor: place([q.x, q.y, q.z]), radius: q.radius * unitScale, height: q.height * unitScale })),
      tunnels: caves.paths.map(path => path.map(place)),
      lake: plan.lake && {
        center: place([plan.lake.x, plan.lake.y, plan.lake.level]),
        radius: Math.max(...plan.lake.shore) * unitScale,
        shore: plan.lake.shore.map((r, k) => place([
          plan.lake.x + Math.cos(k * TAU / SHORE) * r, plan.lake.y + Math.sin(k * TAU / SHORE) * r, plan.lake.level])),
      },
      rivers: plan.rivers.map(r => {
        const path = r.path.map((p, k) => place([p[0], p[1], r.levels[k]]));
        return { path, widths: r.widths.map(w => w * 2 * unitScale), lip: path[path.length - 1], flow: turn(r.out, false) };
      }),
    });
  }
}
SkyIslandGenerator.DEFAULTS = Object.freeze(DEFAULTS);
SkyIslandGenerator.SkyIsland = SkyIsland;

root.SkyIslandGenerator = SkyIslandGenerator;
if (typeof module !== "undefined" && module.exports) module.exports = SkyIslandGenerator;
})(typeof globalThis !== "undefined" ? globalThis : this);