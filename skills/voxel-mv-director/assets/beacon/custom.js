import * as T from "three";
import { puppet } from "./rig.js";
export function setup(stage) {
  const { S, B, batch, group, box, rand, pick } = stage;
  const pearl = 0xfff4d9,
    tip = 0x234058;
  const gull = puppet(stage, [
    {
      key: "chest",
      boxes: [
        [0, 0, 0, 0.42, 0.26, 0.28, pearl],
        [-0.26, 0.07, 0, 0.17, 0.075, 0.24, tip],
      ],
    },
    {
      key: "head",
      parent: "chest",
      at: [0.19, 0.12, 0],
      boxes: [
        [0, 0, 0, 0.25, 0.23, 0.24, pearl],
        [0.18, -0.03, 0, 0.14, 0.065, 0.145, 0xff9226],
        [0.047, 0.026, 0, 0.052, 0.056, 0.248, 0x231a27],
      ],
    },
    ...[-1, 1].flatMap((i) => [
      {
        key: "wing" + i,
        parent: "chest",
        at: [0, 0.1, i * 0.1],
        boxes: [[0, 0, 0.19 * i, 0.3, 0.084, 0.4, pearl]],
      },
      {
        key: "feathers" + i,
        parent: "wing" + i,
        at: [0, 0, 0.39 * i],
        boxes: [
          [-0.05, 0, 0.16 * i, 0.249, 0.064, 0.33, pearl],
          [-0.12, 0, 0.37 * i, 0.18, 0.05, 0.11, tip],
        ],
      },
    ]),
  ]);
  for (let i = -18; i <= 18; i++)
    for (let j = -16; j <= 12; j++)
      B(
        i,
        -1.2 + rand(-0.08, 0.08),
        j,
        1,
        1.6,
        1,
        pick([0x068bbe, 0x155f99, 0x1378ab]),
      );
  batch("land", false);
  for (let i = 0; i < 260; i++)
    B(
      rand(-11, 11),
      rand(-0.3, -0.26),
      rand(-12, 5),
      rand(0.23, 0.69),
      0.016,
      0.044,
      0x9ee9ff,
    );
  batch("land", false);
  for (let i = 0; i < 98; i++)
    B(
      rand(-1.4, 1.4),
      rand(-0.64, 0.01),
      rand(-3.9, -1.8),
      0.65,
      1.02,
      0.63,
      pick([0x654963, 0x544966, 0x403955]),
    );
  for (let i = 0; i < 7; i++)
    B(
      0,
      0.26 + i * 0.54,
      -2.85,
      1.56 - i * 0.1,
      0.55,
      1.56 - i * 0.1,
      i % 2 ? 0xd54224 : pearl,
    );
  B(0, 3.84, -2.85, 1.5, 0.16, 1.5, tip);
  B(0, 4.79, -2.85, 1.45, 0.16, 1.45, tip);
  B(0, 4.94, -2.85, 1.08, 0.18, 1.08, 0xef3c23);
  B(0, 5.13, -2.85, 0.63, 0.22, 0.63, 0xef3c23);
  for (let x of [-0.5, 0.5])
    for (let z of [-0.5, 0.5]) B(x, 4.2, z - 2.85, 0.072, 1, 0.072, tip);
  batch("land");
  const lamp = box(group(), 0, 4.28, -2.85, 0.73, 0.74, 0.73, 0xffb739);
  lamp.material = lamp.material.clone();
  lamp.material.emissive = new T.Color(1, 0.55, 0.07);
  const light = new T.PointLight(0xffaf35, 12, 9);
  light.position.set(0, 4.4, -2.29);
  S.add(light);
  return ({ seconds: t, beat, x }) => {
    gull.reset();
    gull.root.position.set(
      x,
      1.64 + 0.27 * Math.sin(t * 3),
      0.48 + 0.49 * Math.cos(1.5 * t),
    );
    gull.root.rotation.set(
      0.21 * Math.sin(t * 4),
      -0.14 + 0.25 * Math.cos(1.5 * t),
      0.074 * Math.cos(t * 3),
    );
    gull.joints.head.rotation.z = 0.14 * Math.sin(4 * t) + beat * 0.21;
    for (const i of [-1, 1]) {
      gull.joints["wing" + i].rotation.x = i * 0.65 * Math.sin(t * 9);
      gull.joints["feathers" + i].rotation.x =
        i * 0.53 * Math.sin(t * 9 - 0.86);
    }
    light.intensity = 11 + 18 * beat;
    lamp.material.emissiveIntensity = 1.38 + beat * 2;
  };
}
