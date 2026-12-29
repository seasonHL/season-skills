# season-skills

seasonHL 的原创 Agent Skill 库。每个技能目录均可单独安装。仓库仅用 Node.js 校验和打包。推送 `skill@version` 标签会触发 GitHub Release。

## 技能目录

| Skill | 说明 | 版本 | 发布状态 |
|---|---|---|---|
| [voxel-mv-director](skills/voxel-mv-director/) | 体素动画导演用 Three.js 体素场景与 Remotion 逐帧渲染，把故事、音乐、分镜、建模、表演、运镜串成原创三维体素动画、体素风 MV 与卡点短片 | 1.0.0 | SkillHub `400049` · 小红书审核中 |
| [auto-talk-edit](skills/auto-talk-edit/SKILL.md) | 口播转写、补录选段、原声拼接与 SRT 检查 | 1.0.0 | 未发布 |
| [vertical-video-recut](skills/vertical-video-recut/SKILL.md) | 竖屏重构、逐段取景、动态字幕、轻磨皮与提示音 | 1.0.0 | 未发布 |
| [beat-motion-director](skills/beat-motion-director/SKILL.md) | 节拍候选、音乐听感、卡点分镜与逐帧复核 | 1.0.0 | 未发布 |
| [browser-demo-video](skills/browser-demo-video/SKILL.md) | 网页交互录制、平滑推拉、分句旁白与双格式字幕 | 1.0.0 | 未发布 |
| [ui-motion-craft](skills/ui-motion-craft/SKILL.md) | 交互动效、关键帧换算、圆形遮罩和焦点裁切 | 1.0.0 | 未发布 |
| [iso-line-motion](skills/iso-line-motion/SKILL.md) | 等距线稿、原创场景、静帧与带声或静音动画渲染 | 1.0.0 | 未发布 |
| [product-explode](skills/product-explode/SKILL.md) | 产品拆解位移、标注时序与 PPTX 结构检查 | 1.0.0 | 未发布 |
| [video-director](skills/video-director/SKILL.md) | 全片策划、逐镜审片清单与可选技能调度 | 1.0.0 | 未发布 |

## 独立使用

只复制需要的完整技能目录，或解压对应的 ZIP。让 Agent 阅读其中的 SKILL.md，按该技能的说明准备工具。可以单独安装任意一个技能。视频素材、录音、音色、模型和浏览器配置均由使用者掌握，放在技能目录之外。试跑示例时使用工作副本，避免把输出带进下一次打包。

| 技能 | 最少运行条件 | 可选能力 |
|---|---|---|
| auto-talk-edit | Python 3.9+、FFmpeg、ffprobe | 自动转写另需 whisper-cli 和模型，已有剪辑表可直接合成 |
| vertical-video-recut | Python 3.10–3.13、requirements.txt、FFmpeg、ffprobe | HTML 字幕用 Chromium 或 Chrome，磨皮按段开启 |
| beat-motion-director | Python 3.10+、NumPy、FFmpeg | 仅做分镜可直接读技法表 |
| browser-demo-video | Node.js 20+、playwright-core、Chromium 或 Chrome、FFmpeg、ffprobe | 后期用 Python 3.9+，可选 libass 烧录字幕或经授权的 F5-MLX 旁白 |
| ui-motion-craft | Python 3.9+ 标准库 | 不用计算器时可直接查阅 13 个动效示例 |
| iso-line-motion | Python 3.10–3.13、Skia、NumPy、中文字体 | 可用 uv 管理依赖，输出视频另需 FFmpeg |
| product-explode | 时间轴用 Node.js 20+，PPTX 检查用 Python 3.9+ | 两个入口独立，生成完整动画需场景和渲染工具 |
| video-director | 可直接阅读 | Node.js 20+ 可生成审片清单，显式传入已安装目录可匹配其他技能 |

## 仓库结构

```text
season-skills/
├── README.md
├── LICENSE
├── CHANGELOG.md
├── package.json
├── scripts/
│   ├── lib.mjs          # 校验、确定性 zip、工具函数
│   ├── validate.mjs     # 校验 frontmatter / 本地链接 / 密钥 / 符号链接 / 自检
│   ├── pack.mjs         # 校验并打包到 dist/
│   └── verify-portable.py  # 在临时目录逐包验证剪辑工具
├── skills/
│   └── <skill-name>/       # 每个子目录可独立安装
│       ├── SKILL.md
│       ├── references/
│       ├── scripts/
│       └── assets/
└── .github/workflows/ci.yml
```

## 安装

仓库源码即安装形态，不需要先构建。下面以体素动画为例，使用符号链接跟随仓库更新。

```bash
git clone git@github.com:seasonHL/season-skills.git ~/season-skills

ln -sfn ~/season-skills/skills/voxel-mv-director ~/.codex/skills/voxel-mv-director
ln -sfn ~/season-skills/skills/voxel-mv-director ~/.workbuddy/skills/voxel-mv-director
```

Windows 下可以用目录联接 `mklink /J "%USERPROFILE%\.codex\skills\voxel-mv-director" "...\season-skills\skills\voxel-mv-director"`。不想用链接就直接复制整个技能目录。

## 校验与打包

基础校验和打包使用 Node.js 20+，不依赖第三方包。

```bash
npm run validate          # 校验全部 skill（也可 npm run validate -- voxel-mv-director）
npm run pack              # 打包全部 skill，输出到 dist/
npm run pack -- voxel-mv-director
```

`validate` 会检查 `SKILL.md` frontmatter（`name` / `version` / `description`）、`name` 与目录名一致、Markdown 本地链接存在、符号链接、单文件/总量大小、疑似密钥、非白名单扩展名（仅警告）以及技能自带 `scripts/test.js`（`node --test`）。

`pack` 会以严格模式再校验一遍（非白名单扩展名直接失败），输出目录结构如下。

```text
dist/<name>-<version>.zip          顶层目录为 <name>/，可直接上传平台或挂到 Release
dist/<name>-<version>.zip.sha256
dist/build-report.json             文件清单、大小、校验结果
```

同一份源码重复打包得到完全相同的 zip 与 SHA-256。

### 验证独立运行

先完整打包，再在独立 Python 3.12 环境按需运行下列检查。需 Node.js 20+、npm、FFmpeg、ffprobe、中文字体和 Chrome。测试会在临时目录安装锁定的 playwright-core 并录制随包离线页面。npm 没有缓存时会下载依赖。已有 Playwright 管理的 Chromium 时可省略 `--channel chrome`。系统 FFmpeg 缺少 libass 时可设置 `FFMPEG_LIBASS` 或省略 `--burn`。

```sh
npm run pack
python3 -m pip install -r skills/vertical-video-recut/requirements.txt skia-python==144.1
python3 scripts/verify-portable.py --channel chrome --burn
```

检查器逐个解压新增的八个技能，核对散列、常见本机路径与凭据特征、脚本语法和核心输出。测试使用合成素材，不读取真实账号、个人录音或外部工程。它不会测试 Whisper 听写精度、可选语音模型或 PowerPoint 放映。单独打包会重建 dist，运行此检查前请使用完整打包。

## 添加新 Skill

1. 在 `skills/` 下新建目录，目录名与 `SKILL.md` frontmatter 的 `name` 保持一致（kebab-case）。
2. 新增技能使用顶层 `name`、`description`，在 `metadata` 内声明 `version`、`slug` 和 `displayName`，参考 [口播自动剪辑](skills/auto-talk-edit/SKILL.md)。仓库脚本也兼容旧技能的顶层版本字段。
3. 为了兼容小红书 SkillHub 白名单，源码尽量只使用 `.md/.js/.json/.py/.txt/...`，不要提交 `.mjs/.jsx/.yaml/.jpg` 等文件。
4. 如果技能带自测脚本，放在 `scripts/test.js`（`node --test` 可直接跑）。
5. 跑 `npm run validate && npm run pack`，在 README 的目录表里加一行，更新 `CHANGELOG.md`。
6. 提交、打 tag 推送：

```bash
git tag voxel-mv-director@1.0.0
git push origin main --tags
```

## 发布

- **GitHub Release**：推送 `skill@version` 形式的 tag 后，`.github/workflows/ci.yml` 会先校验、再打包，并把 zip 与 `.sha256` 挂到对应的 Release。
- **SkillHub（社区）**：`redskillhub-upload publish` 或 `skillhub publish`，发布对象是 `skills/<name>/` 目录或 `dist/<name>-<version>.zip`。
- **小红书 SkillHub**：使用 `redskillhub-upload` CLI，在确认卡上核对信息并明确确认后提交；提交前不要把包上传到公开位置。

## License

[MIT](LICENSE) © 2026 seasonHL
