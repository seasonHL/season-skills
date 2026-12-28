import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { execFileSync } from "node:child_process";
import { assert, check, probe, board } from "./validate.js";
const starter = fileURLToPath(new URL("../assets/starter", import.meta.url));
const {
  values: v,
  positionals: [cmd, folder, out, ...extra],
} = parseArgs({
  allowPositionals: true,
  options: Object.fromEntries(
    ["root", "gl", "frame", "range", "browser", "preset"].map((k) => [
      k,
      { type: "string" },
    ]),
  ),
});
async function main() {
  if (!cmd || cmd === "help")
    return console.log(
      "node voxel.js init|check|board|still|render DIR [--preset beacon] [OUTPUT] [--frame 150 | --range 0:29] [--root REMOTION_ROOT] [--gl angle|swangle]",
    );
  assert(folder && !extra.length, "请指定工程目录并检查多余参数");
  const dir = path.resolve(folder);
  if (cmd === "init") {
    assert(!fs.existsSync(dir), "已存在的路径不会被覆盖。请新建版本目录");
    assert(
      !v.preset || v.preset === "beacon",
      "内置替代示例为 --preset beacon",
    );
    fs.cpSync(starter, dir, {
      recursive: true,
      force: false,
      errorOnExist: true,
    });
    if (v.preset)
      fs.cpSync(path.resolve(starter, "../beacon"), dir, { recursive: true });
    fs.mkdirSync(path.join(dir, "public"));
    return console.log("已创建 " + dir + "，在其中安装 three 后可渲染");
  }
  const p = check(
    JSON.parse(fs.readFileSync(path.join(dir, "take.json"), "utf8")),
    dir,
  );
  if (cmd === "check")
    return console.log(
      "通过分镜和音源检查，" + p.shots.length + " 镜，" + p.frames + " 帧",
    );
  if (cmd === "board") {
    const result = board(p);
    if (!out) return process.stdout.write(result);
    return fs.writeFileSync(out, result, { flag: "wx" });
  }
  const still = cmd === "still";
  assert(still || cmd === "render", "未知命令");
  assert(
    out && out.endsWith(still ? ".png" : ".mp4"),
    "需要输出路径，静帧为 PNG，视频为 MP4",
  );
  const output = path.resolve(out);
  assert(!fs.existsSync(output), "已有输出不会被覆盖，请指定新文件名");
  const bounds = (v.range ?? "0:" + (p.frames - 1)).split(":").map(Number),
    n = Number(v.frame ?? 0);
  const validFrame = (f) => Number.isInteger(f) && f >= 0 && f < p.frames;
  assert(
    validFrame(n) &&
      bounds.length === 2 &&
      bounds.every(validFrame) &&
      bounds[1] >= bounds[0] &&
      (still ? !v.range : !v.frame),
    "检查帧号或区间，范围包含两端",
  );
  const roots = v.root
    ? [path.resolve(v.root)]
    : [dir, process.cwd(), path.join(os.homedir(), "remotion")];
  let runtime;
  for (const root of roots) {
    try {
      const req = createRequire(path.join(root, "package.json"));
      const bundler = req("@remotion/bundler"),
        render = req("@remotion/renderer");
      runtime = { bundler, render, root, version: req("remotion").VERSION };
      break;
    } catch {}
  }
  assert(
    runtime,
    "未找到 Remotion。指定 --root 或安装 remotion、@remotion/renderer、@remotion/bundler、react、react-dom",
  );
  const three = createRequire(path.join(dir, "package.json")).resolve("three");
  assert(three, "请安装 three");
  const { bundler, render, root, version } = runtime;
  const browserExecutable = v.browser ? path.resolve(v.browser) : undefined;
  process.chdir(root);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "voxel-render-"));
  const staging = path.join(tmp, still ? "frame.png" : "video.mp4");
  try {
    console.log("Remotion", version, "·", p.width + "×" + p.height);
    const url = await bundler.bundle({
      entryPoint: path.join(dir, "entry.js"),
      rootDir: root,
      publicDir: path.join(dir, "public"),
      enableCaching: false,
      outDir: path.join(tmp, "bundle"),
    });
    const options = {
      serveUrl: url,
      chromiumOptions: { gl: v.gl ?? "angle" },
      browserExecutable,
      timeoutInMilliseconds: 120000,
      logLevel: "error",
      onBrowserLog(msg) {
        if (msg.type === "error") console.error(msg.text);
      },
    };
    const composition = await render.selectComposition({
      ...options,
      id: "VoxelMV",
    });
    if (still)
      await render.renderStill({
        ...options,
        composition,
        frame: n,
        output: staging,
        imageFormat: "png",
      });
    else {
      let progress = -1;
      await render.renderMedia({
        ...options,
        composition,
        outputLocation: staging,
        codec: "h264",
        crf: 16,
        imageFormat: "jpeg",
        jpegQuality: 97,
        pixelFormat: "yuv420p",
        concurrency: 1,
        frameRange: bounds,
        onProgress({ progress: f }) {
          const i = Math.floor(f * 10);
          if (i > progress) {
            progress = i;
            console.log(i * 10 + "%");
          }
        },
      });
    }
    const { streams } = probe(staging),
      picture = streams.find((s) => s.codec_type === "video");
    assert(
      picture?.width === p.width && picture.height === p.height,
      "实际分辨率与配置不符",
    );
    if (!still) {
      const count = bounds[1] - bounds[0] + 1;
      assert(
        +picture.nb_frames === count &&
          Math.abs(+picture.duration - count / p.fps) < 0.002,
        "视频帧数或时长不符",
      );
      const audio = streams.find((s) => s.codec_type === "audio");
      assert(
        !p.music || (audio && Math.abs(+audio.duration - count / p.fps) < 0.1),
        "音轨缺失或时长不符",
      );
      execFileSync("ffmpeg", [
        "-v",
        "error",
        "-xerror",
        "-i",
        staging,
        "-f",
        "null",
        "-",
      ]);
      console.log(
        count + " 帧，音轨 " + (audio?.codec_name ?? "无") + "，完整解码通过",
      );
    }
    fs.mkdirSync(path.dirname(output), { recursive: true });
    fs.copyFileSync(staging, output, fs.constants.COPYFILE_EXCL);
    console.log(output);
  } finally {
    fs.rmSync(tmp, { force: true, recursive: true });
  }
}
main().catch((e) => {
  console.error(e.stack);
  process.exitCode = 1;
});
