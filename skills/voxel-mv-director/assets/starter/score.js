// Frame numbers are absolute, cuts are half-open, choreography time is in seconds.
export const clamp = (x) => Math.max(0, Math.min(1, x));
export const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const lerp = (a, b, p) => a + (b - a) * p;
function span(points, f, getAt = (x) => x[0]) {
  const n = points.findIndex((p) => getAt(p) > f);
  if (n < 0) return [points.at(-1), points.at(-1), 0];
  if (!n) return [points[0], points[0], 0];
  const a = points[n - 1],
    b = points[n];
  return [a, b, (f - getAt(a)) / (getAt(b) - getAt(a))];
}
export function score(plan, frame) {
  const { shots, motion, climate, hits, fps, frames } = plan;
  const [shot, next] = span(shots, frame, (x) => x.at);
  const end = shot === next ? frames : next.at;
  const progress = clamp((frame - shot.at) / (end - shot.at));
  const [p, q, w] = span(shot.camera, progress);
  const camera = p.slice(1).map((x, i) => lerp(x, q[i + 1], smooth(w)));
  const [a, b, v] = span(motion, frame);
  const [u, z, h] = span(climate, frame, (x) => x.at);
  const env = Object.fromEntries(
    ["night", "rain", "snow", "wind"].map((k) => [
      k,
      lerp(u[k], z[k], smooth(h)),
    ]),
  );
  let beat = 0;
  for (const f of hits) {
    if (f > frame) break;
    beat = Math.max(beat, Math.exp((-13 * (frame - f)) / fps));
  }
  const t = lerp(a[1], b[1], v);
  let x;
  if (shot.action === "chase") {
    const slow = clamp((t - 7.77) / 1.18);
    x = -9.5 + 2.12 * (Math.min(t, 7.77) + 1.18 * (slow - (slow * slow) / 2));
  } else x = lerp(shot.path[0], shot.path[1], progress);
  return {
    shot,
    frame,
    seconds: frame / fps,
    local: (frame - shot.at) / fps,
    progress,
    t,
    x,
    camera,
    env,
    beat,
  };
}
