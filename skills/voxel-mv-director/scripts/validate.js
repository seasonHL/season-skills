import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
export function assert(ok, message) {
  if (!ok) throw Error(message);
}
const number = Number.isFinite,
  int = Number.isInteger;
const color = (s) => /^#[0-9a-f]{6}$/i.test(s);
export function probe(p) {
  return JSON.parse(
    execFileSync(
      "ffprobe",
      ["-v", "error", "-show_streams", "-show_format", "-of", "json", p],
      { encoding: "utf8" },
    ),
  );
}
export function check(p, dir) {
  const {
    frames,
    fps,
    width,
    height,
    motion,
    shots,
    climate,
    titles,
    hits,
    music,
    cast,
  } = p;
  assert(
    [width, height].every((v) => int(v) && v > 0 && !(v % 2)),
    "宽高必须是正偶数",
  );
  assert(
    int(fps) && fps > 0 && int(frames) && frames > 0,
    "fps 和 frames 必须是正整数",
  );
  assert(typeof p.story === "string" && p.story.trim(), "请写明故事");
  assert(
    ["custom", "island"].includes(p.landscape) && [1, 3].includes(p.shutter),
    "场景用 island / custom，快门采样用 1 或 3",
  );
  assert(int(p.seed) && p.seed > 0 && p.seed < 2147483647, "随机种子超出范围");
  assert(
    cast &&
      ["skin", "hair", "coat", "scarf", "fur"].every((k) => color(cast[k])),
    "角色颜色用六位十六进制",
  );
  assert(
    ["bag", "hat", "traveler", "butterfly", "animal"].every(
      (k) => typeof cast[k] === "boolean",
    ),
    "检查角色开关",
  );
  const increasing = (xs, first, last, integers = true) =>
    Array.isArray(xs) &&
    xs.length &&
    xs[0] === first &&
    xs.every(
      (x, i) =>
        number(x) &&
        (!integers || int(x)) &&
        x <= last &&
        (!i || x > xs[i - 1]),
    );
  assert(
    increasing(
      motion.map((k) => k[0]),
      0,
      frames,
    ) &&
      motion.at(-1)[0] === frames &&
      motion.every((x) => x.length === 2 && number(x[1]) && x[1] >= 0),
    "motion 需从第 0 帧覆盖到结束边界，动作秒数非负",
  );
  assert(
    increasing(
      shots.map((k) => k.at),
      0,
      frames - 1,
    ),
    "镜头从 0 帧开始，依次递增",
  );
  for (const [i, shot] of shots.entries()) {
    const label = "镜头 " + (i + 1) + " ";
    assert(
      typeof shot.note === "string" && shot.note.trim(),
      label + "缺动作说明",
    );
    assert(
      ["chase", "idle", "walk", "run", "look", "wave", "jump"].includes(
        shot.action,
      ),
      label + "动作名无效",
    );
    if (shot.action !== "chase")
      assert(
        shot.path?.length === 2 && shot.path.every(number),
        label + "需要 path 起止横坐标",
      );
    assert(
      increasing(
        shot.camera.map((k) => k[0]),
        0,
        1,
        false,
      ) &&
        shot.camera.every(
          (a) =>
            a.length === 8 &&
            a.every(number) &&
            a[7] > 5 &&
            a[7] < 150 &&
            Math.hypot(a[1] - a[4], a[2] - a[5], a[3] - a[6]) > 0.08,
        ),
      label + "相机关键帧无效",
    );
    for (const k of ["focus", "yaw", "dof"])
      if (k in shot)
        assert(
          number(shot[k]) && (k === "yaw" || shot[k] >= 0),
          label + k + " 无效",
        );
  }
  assert(
    increasing(
      climate.map((k) => k.at),
      0,
      frames,
    ) &&
      climate.every(
        (k) =>
          ["night", "snow", "rain"].every(
            (a) => number(k[a]) && k[a] >= 0 && k[a] <= 1,
          ) && number(k.wind),
      ),
    "climate 从 0 帧开始，明暗与雨雪量取 0 到 1",
  );
  assert(
    Array.isArray(hits) &&
      hits.every(
        (f, i) => int(f) && f >= 0 && f < frames && (!i || f > hits[i - 1]),
      ),
    "hits 需填写升序、唯一、片内的整数帧",
  );
  assert(
    Array.isArray(titles) &&
      titles.every(
        (k) =>
          int(k.at) &&
          int(k.end) &&
          k.at >= 0 &&
          k.end <= frames &&
          k.end > k.at &&
          typeof k.text === "string" &&
          k.text.trim() &&
          (!k.color || color(k.color)) &&
          ["x", "y", "size"].every(
            (a) => !(a in k) || (number(k[a]) && k[a] > 0 && k[a] < 1),
          ),
      ),
    "检查文字、时段、颜色和构图",
  );
  if (music) {
    assert(
      typeof music.src === "string" &&
        music.src &&
        path.basename(music.src) === music.src &&
        !/[?#\\]/.test(music.src) &&
        int(music.startFrame) &&
        music.startFrame >= 0 &&
        number(music.gain) &&
        music.gain >= 0,
      "music 需要 public 下单个文件名、非负起帧及增益",
    );
    const src = path.join(dir, "public", music.src);
    assert(
      fs.existsSync(src) && fs.lstatSync(src).isFile(),
      "未找到本地音频 " + src,
    );
    const audio = probe(src),
      track = audio.streams.find((a) => a.codec_type === "audio");
    assert(
      track &&
        Number(track.duration ?? audio.format.duration) + 0.001 >=
          (music.startFrame + frames) / fps,
      "音轨太短或无法识别。先检查裁切位置和音源时长",
    );
  }
  return p;
}
export function board(p) {
  const row = (x) => String(x).replaceAll("|", "／").replaceAll("\n", " ");
  const format = (k) =>
    k.slice(1, 4).join(",") +
    " → " +
    k.slice(4, 7).join(",") +
    " (" +
    k[7] +
    "°)";
  const lines = [
    "# 分镜表",
    "",
    p.story,
    "",
    p.width +
      "×" +
      p.height +
      " · " +
      p.fps +
      " fps · " +
      p.frames +
      " 帧。时间区间左闭右开。",
    "",
    "| 镜号 | 秒 | 帧 | 表演 | 相机起止与视角 | 动作与叙事 | 选定重音帧 |",
    "|---|---|---|---|---|---|---|",
  ];
  p.shots.forEach((s, i) => {
    const b = p.shots[i + 1]?.at ?? p.frames;
    lines.push(
      "| " +
        [
          i + 1,
          (s.at / p.fps).toFixed(3) + "–" + (b / p.fps).toFixed(3),
          s.at + "–" + b,
          s.action,
          s.camera.map(format).join(" / "),
          s.note,
          p.hits.filter((f) => f >= s.at && f < b).join(", "),
        ]
          .map(row)
          .join(" | ") +
        " |",
    );
  });
  return lines.join("\n") + "\n";
}
