import * as T from "three";
import { smooth } from "./score.js";
export function atmosphere({ S, C, night, wind, sun, fill, hemi, rand, r }) {
  const cold = new T.Color(0x91baff),
    warm = new T.Color(0xfff0c9);
  const haze = new T.Color(0xb4e6fa),
    dusk = new T.Color(0x23335a);
  const m = new T.Object3D();
  function weather(count, snow) {
    const drops = Array.from({ length: count }, () => [
      rand(-20, 20),
      r(),
      rand(-13, 9),
      rand(0.64, 1.42),
    ]);
    const a = new T.InstancedMesh(
      new T.BoxGeometry(),
      new T.MeshBasicMaterial({
        color: snow ? 0xf3fdff : 0xc1e4ff,
        transparent: true,
        depthWrite: false,
      }),
      count,
    );
    a.frustumCulled = false;
    S.add(a);
    return (t, level, w) => {
      a.visible = level > 0.001;
      if (!a.visible) return;
      a.count = Math.ceil(count * level);
      a.material.opacity = (snow ? 0.86 : 0.41) * Math.min(1, level * 4);
      for (let i = 0; i < a.count; i++) {
        const [x, y, z, v] = drops[i],
          u = (y + t * (snow ? 0.108 : 0.967) * v) % 1;
        m.position.set(
          x + w * (u * 2 + (snow ? 0.74 * Math.sin(t + x) : 0)),
          9 - u * 10,
          z,
        );
        m.rotation.set(0, snow ? t + x : 0, snow ? z + t : 0.2 * w);
        if (snow) m.scale.setScalar(0.03 * v);
        else m.scale.set(0.009, 0.226 * v, 0.009);
        if (m.position.distanceToSquared(C.position) < 2.25)
          m.scale.setScalar(0);
        m.updateMatrix();
        a.setMatrixAt(i, m.matrix);
      }
      a.instanceMatrix.needsUpdate = true;
    };
  }
  const rain = weather(5200, false),
    snow = weather(3800, true);
  return ({ env, seconds }, distance) => {
    const n = (night.value = env.night);
    wind.value = env.wind;
    sun.intensity = (3.69 - 3.35 * n) * (1 - 0.68 * env.rain);
    sun.color.copy(warm).lerp(cold, n);
    fill.color.set(0xffefd4).lerp(cold, n);
    fill.intensity = 1 - 0.42 * n;
    hemi.intensity = 1.37 - 1.04 * n;
    S.fog.color.copy(haze).lerp(dusk, n);
    S.fog.density =
      (0.031 - 0.019 * smooth((distance - 5) / 30)) *
      (1 + 0.62 * env.rain + 0.24 * env.snow);
    rain(seconds, env.rain, env.wind);
    snow(seconds, env.snow, env.wind);
  };
}
// Rasterize only the outlines of glyphs. The rendered object consists of solid 3D voxels.
export function lettering({ S, C, group }, plan) {
  const layer = new T.Scene();
  const root = group(layer);
  const key = new T.DirectionalLight(0xffeacb, 2.1);
  key.position.set(-2, 6, 3);
  layer.add(key, new T.HemisphereLight(0xddeeff, 0xffbdda, 1.72));
  const temp = new T.Object3D();
  const glyphGeo = new T.BoxGeometry();
  function glyph(ch, ink) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 52;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.font =
      '900 42px "PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(ch, 26, 26);
    const pixels = ctx.getImageData(0, 0, 52, 52).data;
    const blocks = [];
    for (let y = 0; y < 52; y++)
      for (let x = 0; x < 52; x++) {
        if (pixels[4 * (y * 52 + x) + 3] >= 97)
          blocks.push([x - 25.5, 25.5 - y]);
      }
    if (!blocks.length && !ch.trim()) return new T.Group();
    if (!blocks.length) throw Error("未能绘制文字 " + ch);
    const g = new T.Group();
    for (const side of [true, false]) {
      const mesh = new T.InstancedMesh(
        glyphGeo,
        new T.MeshLambertMaterial({
          color: side ? 0x622438 : ink,
          emissive: side ? 0x190617 : ink,
          emissiveIntensity: side ? 0.35 : 0.73,
        }),
        blocks.length,
      );
      blocks.forEach(([x, y], i) => {
        temp.position.set(x, y, side ? -2.6 : 0);
        temp.scale.set(side ? 2.4 : 1.01, side ? 2.4 : 1.01, side ? 4.8 : 1);
        temp.updateMatrix();
        mesh.setMatrixAt(i, temp.matrix);
      });
      g.add(mesh);
    }
    return g;
  }
  const cues = plan.titles.map((cue) => {
    const holder = group(root),
      letters = Array.from(cue.text, (ch) => glyph(ch, cue.color ?? "#fff2b8"));
    holder.add(...letters);
    return { cue, holder, letters };
  });
  return {
    layer,
    update: ({ frame, beat }) => {
      root.position.copy(C.position);
      root.quaternion.copy(C.quaternion);
      key.position.set(-2, 6, 3).applyQuaternion(C.quaternion);
      const depth = 1.2,
        h = depth * 2 * Math.tan((C.fov * Math.PI) / 360),
        w = h * C.aspect;
      for (let { cue, holder, letters } of cues) {
        holder.visible = frame >= cue.at && frame < cue.end;
        if (!holder.visible) continue;
        const n = letters.length,
          span = cue.end - cue.at,
          ramp = Math.min(span * 0.28, plan.fps * 0.28);
        holder.position.set(
          ((cue.x ?? 0.5) - 0.5) * w,
          (0.5 - (cue.y ?? 0.16)) * h,
          -depth,
        );
        holder.scale.setScalar(
          Math.min(((cue.size ?? 0.16) * h) / 48, (w * 0.84) / (48 * n)) *
            (1 + 0.032 * beat),
        );
        letters.forEach((g, i) => {
          const entrance = smooth((frame - cue.at - (ramp * i) / n) / ramp),
            leave = smooth((cue.end - frame) / ramp);
          g.position.set(
            (i - (n - 1) / 2) * 47,
            (1 - entrance) * -14 + 9 * (1 - leave),
            0,
          );
          g.scale.setScalar(Math.max(0.0001, entrance * leave));
          g.rotation.set(-0.13, 0.07 + (1 - entrance) * 1.24, 0);
        });
      }
    },
  };
}
