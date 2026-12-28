import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { score } from "../assets/starter/score.js";
import { board, check } from "./validate.js";
const plan = (name = "starter") =>
  JSON.parse(
    fs.readFileSync(
      new URL("../assets/" + name + "/take.json", import.meta.url),
      "utf8",
    ),
  );
test("两套示例和全片相机采样均有效", () => {
  for (const key of ["starter", "beacon"]) {
    const p = check(plan(key), ".");
    for (let f = 0; f < p.frames; f++) {
      const a = score(p, f),
        b = score(p, p.frames - 1 - f);
      assert.ok(
        [
          ...a.camera,
          ...b.camera,
          a.t,
          a.x,
          a.beat,
          ...Object.values(a.env),
        ].every(Number.isFinite),
      );
      assert.deepEqual(score(p, f), a);
    }
  }
});
test("切镜、动作重定时与卡点使用绝对帧", () => {
  const p = plan();
  p.hits = [18, 66, 168];
  p.motion = [
    [0, 0],
    [168, 6.1],
    [450, 15],
  ];
  assert.equal(score(p, 138.95).shot, p.shots[0]);
  assert.equal(score(p, 139).shot, p.shots[1]);
  assert.equal(score(p, 168).t, 6.1);
  assert.equal(score(p, 168).beat, 1);
  assert.ok(score(p, 169).beat < 1);
  assert.equal(score(p, 0).beat, 0);
  assert.match(board(p), /139–234/);
});
test("拒绝无效帧段、错序相机、非法音源、天气及空标题", () => {
  for (const error of [
    { hits: [0, 0] },
    { hits: [450] },
    { width: 721 },
    { frames: 200 },
    { climate: [] },
    { shots: [{ ...plan().shots[0], camera: [[1, 0, 1, 5, 0, 1, 0, 35]] }] },
    { music: { src: "../else.wav", startFrame: 0, gain: 1 } },
    { titles: [{ at: 1, end: 3, text: "" }] },
  ]) {
    assert.throws(() => check({ ...plan(), ...error }, "."));
  }
});
test("独立动作与自定义角色支持连续换镜", () => {
  const p = plan("beacon");
  for (const action of ["idle", "walk", "run", "wave", "look", "jump"]) {
    p.shots[0].action = action;
    assert.equal(score(check(p, "."), 60).x, 0);
  }
});
