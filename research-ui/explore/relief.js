// Shared with liquilens.in: change it there, then run scripts/sync_explore.py.
// A field of published rows seen in perspective: one line for each row, as high as its figures. The caller reads the
// source and says what a row is; this file only draws. Every height is a published figure. Between two figures the line is
// a guide for the eye, and it never rises above or falls below both of them. What moves is the light, the view and the
// basin as a whole, never a figure: each keeps its distance from the level line.
//
// Further away than one line can be told from the next, every fifth line is drawn, then every twenty-fifth, so a long
// record stays a drawing. A dot marks a published figure, and is drawn only where the reader is near enough to see it.

// ------------------------------------------------------------------ the shape, without a browser

// The slope at each point of a curve that keeps to its points: flat at a turn, and never steep enough to overshoot.
export function slopes(x, y) {
  const last = x.length - 1, step = Array.from({ length: last }, (_, i) => (y[i + 1] - y[i]) / (x[i + 1] - x[i]));
  if (last === 1) return [step[0], step[0]];
  const out = Array(last + 1).fill(0);
  out[0] = step[0];
  out[last] = step[last - 1];
  for (let i = 1; i < last; i += 1) {
    const a = step[i - 1], b = step[i];
    if (a * b <= 0) continue;
    const near = x[i] - x[i - 1], far = x[i + 1] - x[i], one = 2 * far + near, two = far + 2 * near;
    out[i] = (one + two) / (one / a + two / b);
  }
  return out;
}

// The height of that curve at one place across.
export function between(x, y, slope, at) {
  let i = 0;
  while (i < x.length - 2 && at > x[i + 1]) i += 1;
  const wide = x[i + 1] - x[i], t = Math.max(0, Math.min(1, (at - x[i]) / wide)), s = 1 - t;
  return (1 + 2 * t) * s * s * y[i] + t * s * s * wide * slope[i] + t * t * (3 - 2 * t) * y[i + 1] - t * t * s * wide * slope[i + 1];
}

// rows: lists of figures, null where none was published. places: where each figure stands across, 0 to 1. A row with one
// figure or none has no line and is left out; kept says which rows are in.
export function shape(rows, places, across = 48) {
  const kept = rows.flatMap((row, n) => (row.filter(Number.isFinite).length > 1 ? [n] : []));
  const heights = new Float32Array(kept.length * across), held = new Uint8Array(kept.length);
  kept.forEach((n, r) => {
    const x = [], y = [];
    rows[n].forEach((value, i) => { if (Number.isFinite(value)) { x.push(places[i]); y.push(value); held[r] |= 1 << i; } });
    const slope = slopes(x, y);
    for (let c = 0; c < across; c += 1) heights[r * across + c] = between(x, y, slope, c / (across - 1));
  });
  return { kept, across, places, heights, held };
}

// ------------------------------------------------------------------ the view

const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const size = Math.hypot(...a) || 1; return [a[0] / size, a[1] / size, a[2] / size]; };

// From an eye to a point, through a lens of the given angle. into: the part of the canvas the view is composed for, as
// [left, top, width, height] in shares of the canvas; the drawing runs on past it to every edge.
export function sight(eye, to, angle, wide, tilt = 0, into = [0, 0, 1, 1]) {
  const back = unit(minus(eye, to)), side = unit(cross([Math.sin(tilt), Math.cos(tilt), 0], back)), up = cross(back, side);
  const [left, top, width, tall] = into, f = 1 / Math.tan(angle / 2), fx = f / (wide * width / tall) * width, fy = f * tall, near = .04, far = 60;
  const cx = 2 * (left + width / 2) - 1, cy = 1 - 2 * (top + tall / 2), p = (far + near) / (near - far), q = 2 * far * near / (near - far);
  const rows = [[...side, -dot(side, eye)], [...up, -dot(up, eye)], [...back, -dot(back, eye)]], view = new Float32Array(16);
  for (let c = 0; c < 4; c += 1) {
    const x = rows[0][c], y = rows[1][c], z = rows[2][c];
    view[c * 4] = fx * x - cx * z;
    view[c * 4 + 1] = fy * y - cy * z;
    view[c * 4 + 2] = p * z + (c === 3 ? q : 0);
    view[c * 4 + 3] = -z;
  }
  return view;
}
// Where a point of the drawing stands on the canvas, in shares of it, and how far away it is.
export function project(view, x, y, z) {
  const far = view[3] * x + view[7] * y + view[11] * z + view[15];
  return [((view[0] * x + view[4] * y + view[8] * z + view[12]) / far + 1) / 2, (1 - (view[1] * x + view[5] * y + view[9] * z + view[13]) / far) / 2, far];
}

// ------------------------------------------------------------------ the drawing

const POINT = `#version 300 es
precision highp float;
in vec3 place; in vec3 mark; in vec2 slope;
uniform mat4 view; uniform vec3 scale;
out vec3 seen; out vec3 stood; out vec2 lean; out float far;
void main() { stood = place * scale; vec4 at = view * vec4(stood, 1.); seen = mark; lean = slope * scale.y / scale.xz; far = at.w; gl_Position = at; }`;
const FACE = `#version 300 es
precision highp float; precision highp int; precision highp usampler2D;
in vec3 seen; in vec3 stood; in vec2 lean; in float far;
uniform float chosen, sweep, wide, held, quiet, warm, thick; uniform vec3 paper, accent, warn, eye, lamp; uniform vec2 fog;
uniform float knots[8]; uniform int many; uniform usampler2D published;
out vec4 colour;
float drawn(float at, float half_, float grain) { float away = abs(fract(at - .5) - .5) / grain; return mix(clamp(half_ + .5 - away, 0., 1.), min(1., 2. * half_ * grain), smoothstep(.28, .62, grain)); }
void main() {
  float grain = max(length(vec2(dFdx(seen.x), dFdy(seen.x))), 1e-5), deep = clamp(log(grain * 5.) / log(5.), 0., 3.), low = pow(5., floor(deep)), part = smoothstep(.35, 1., fract(deep));
  float over = smoothstep(0., warm, seen.z), under = smoothstep(0., warm * 5., -seen.z), haze = 1. - smoothstep(fog.x, fog.y, far), light = exp(-pow((seen.x - sweep) / wide, 2.));
  vec3 ink = mix(mix(paper * .92, accent, .35 + .5 * under), warn, over);
  float row = max(drawn(seen.x / low, .5 * thick, grain / low) * (1. - part), drawn(seen.x / (low * 5.), .5 * thick, grain / (low * 5.)));
  float halo = exp(-abs(fract(seen.x / (low * 5.) - .5) - .5) / (grain / (low * 5.)) * .34 / thick);
  float slant = max(length(vec2(dFdx(seen.z), dFdy(seen.z))), 1e-6), level = (1. - smoothstep(.5 * thick, 1. + .5 * thick, abs(seen.z) / slant)) * smoothstep(.004, .03, slant);
  vec3 normal = normalize(vec3(-lean.x, 1., -lean.y)), toEye = normalize(eye - stood), half_ = normalize(toEye + normalize(lamp));
  float shine = pow(max(dot(normal, half_), 0.), 28.), rim = pow(1. - max(dot(normal, toEye), 0.), 2.5);
  vec3 made = ink * (row * (.44 + .50 * light + .16 * over) + halo * (.05 + .16 * light));
  float tall = smoothstep(0., 1., stood.y);
  made += mix(accent * .55, warn * .72, over) * (.045 + .13 * rim + .24 * shine + .16 * tall + .14 * light * (over * .8 + .25));
  made += paper * level * .62;
  if (grain < .2) {
    int one = int(floor(seen.x + .5)); uint has = texelFetch(published, ivec2(one & 1023, one >> 10), 0).r;
    float up = max(length(vec2(dFdx(seen.y), dFdy(seen.y))), 1e-5), across = (abs(fract(seen.x - .5) - .5)) / grain, dots = 0.;
    for (int i = 0; i < many; i += 1) if (((has >> uint(i)) & 1u) == 1u) dots = max(dots, 1. - smoothstep(1.3 * thick, 1.3 * thick + 1., length(vec2(across, (seen.y - knots[i]) / up))));
    made = mix(made, mix(paper, warn * 1.08, over), dots * .9 * (1. - smoothstep(.1, .2, grain)));
  }
  float near = abs(seen.x - chosen) / grain / thick;
  made += mix(accent, warn, over) * held * (clamp(1.7 - near, 0., 1.) + .30 * exp(-near * near / 90.));
  colour = vec4(made * haze * quiet, 1.);
}`;

function program(gl) {
  const made = gl.createProgram();
  for (const [kind, text] of [[gl.VERTEX_SHADER, POINT], [gl.FRAGMENT_SHADER, FACE]]) {
    const one = gl.createShader(kind);
    gl.shaderSource(one, text);
    gl.compileShader(one);
    gl.attachShader(made, one);
  }
  gl.linkProgram(made);
  return gl.getProgramParameter(made, gl.LINK_STATUS) ? made : null;
}

const token = (name, other) => {
  const said = /^#([0-9a-f]{6})$/i.exec(getComputedStyle(document.documentElement).getPropertyValue(name).trim())?.[1] || other;
  return [0, 2, 4].map((i) => parseInt(said.slice(i, i + 2), 16) / 255);
};

// lay(r, u, height) says where a figure stands: the row's place in kept, its place across, its height -> [x, y, z].
// Returns null where the browser cannot draw it; the caller then says so in words.
export function relief(canvas, made, { lay, warm = 2 }) {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, powerPreference: "low-power" });
  if (!gl) return null;
  const { across, heights, places, held } = made, many = made.kept.length, size = many * across;
  const place = new Float32Array(size * 3), mark = new Float32Array(size * 3), slope = new Float32Array(size * 2), index = new Uint32Array((many - 1) * (across - 1) * 6);
  for (let r = 0, i = 0; r < many; r += 1) for (let c = 0; c < across; c += 1, i += 1) {
    const u = c / (across - 1), at = lay(r, u, heights[i]);
    place[i * 3] = at[0]; place[i * 3 + 1] = at[1]; place[i * 3 + 2] = at[2];
    mark[i * 3] = r; mark[i * 3 + 1] = u; mark[i * 3 + 2] = heights[i];
  }
  // How steep the water is along and across, for the light on it. Rows run along x and figures along z, or the other way.
  for (let r = 0, i = 0; r < many; r += 1) for (let c = 0; c < across; c += 1, i += 1) {
    const e = (c < across - 1 ? i + 1 : i) * 3, w = (c ? i - 1 : i) * 3, n = (r < many - 1 ? i + across : i) * 3, s = (r ? i - across : i) * 3;
    const ux = place[e] - place[w], uy = place[e + 1] - place[w + 1], uz = place[e + 2] - place[w + 2], vx = place[n] - place[s], vy = place[n + 1] - place[s + 1], vz = place[n + 2] - place[s + 2];
    const up = vz * ux - vx * uz || 1e-6;
    slope[i * 2] = (uy * -vz + vy * uz) / -up;
    slope[i * 2 + 1] = (uy * vx - vy * ux) / -up;
  }
  for (let r = 0, k = 0; r < many - 1; r += 1) for (let c = 0; c < across - 1; c += 1) {
    const a = r * across + c, b = a + across;
    index[k++] = a; index[k++] = b; index[k++] = a + 1; index[k++] = a + 1; index[k++] = b; index[k++] = b + 1;
  }
  const inks = { paper: token("--research-text", "f2f1ec"), accent: token("--research-accent", "abc7ff"), warn: token("--research-warn", "ebc58d") };
  let where = null, fine = 1;
  function setUp() {
    const run = program(gl);
    if (!run) return false;
    gl.useProgram(run);
    for (const [name, wide, from] of [["place", 3, place], ["mark", 3, mark], ["slope", 2, slope]]) {
      const slot = gl.getAttribLocation(run, name);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, from, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot, wide, gl.FLOAT, false, 0, 0);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
    const tall = Math.ceil(many / 1024), has = new Uint8Array(1024 * tall);
    has.set(held);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8UI, 1024, tall, 0, gl.RED_INTEGER, gl.UNSIGNED_BYTE, has);
    for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, key, gl.NEAREST);
    gl.enable(gl.DEPTH_TEST);
    where = Object.fromEntries(["view", "scale", "chosen", "sweep", "wide", "held", "quiet", "warm", "thick", "paper", "accent", "warn", "eye", "lamp", "fog", "knots", "many"].map((name) => [name, gl.getUniformLocation(run, name)]));
    for (const [name, value] of Object.entries(inks)) gl.uniform3fv(where[name], value);
    gl.uniform1f(where.warm, warm);
    gl.uniform1i(where.many, places.length);
    gl.uniform1fv(where.knots, new Float32Array(8).map((_, i) => places[i] ?? -9));
    return true;
  }
  if (!setUp()) return null;
  canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); where = null; });
  canvas.addEventListener("webglcontextrestored", () => { setUp(); });

  // now: { view, eye, scale, chosen, sweep, wide, held, quiet, lamp, fog }. chosen and sweep count rows as kept does. scale
  // draws the whole field wider or narrower, higher or lower: every figure by the same share, so none passes another.
  function draw(now) {
    if (!where) return;
    // Two device pixels to a point at most, fewer on a very large window, and fewer still where frames come late (coarser).
    const width = canvas.clientWidth, tall = canvas.clientHeight, ratio = Math.min(2, devicePixelRatio || 1, Math.sqrt(5e6 / Math.max(1, width * tall))) * fine;
    const w = Math.max(1, Math.round(width * ratio)), h = Math.max(1, Math.round(tall * ratio));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(where.view, false, now.view);
    for (const name of ["chosen", "sweep", "wide", "held", "quiet"]) gl.uniform1f(where[name], now[name]);
    gl.uniform1f(where.thick, Math.max(1, ratio * .8));
    gl.uniform3fv(where.scale, now.scale);
    gl.uniform3fv(where.eye, now.eye);
    gl.uniform3fv(where.lamp, now.lamp);
    gl.uniform2fv(where.fog, now.fog);
    gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_INT, 0);
  }
  return { draw, coarser: () => { fine = Math.max(.5, fine * .75); return fine > .5; } };
}
