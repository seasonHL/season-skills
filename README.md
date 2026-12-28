# season-skills

seasonHL 的原创 Agent Skill 库。一个仓库管理所有自研 Skill：源码即安装形态、零依赖校验与打包、按 `skill@version` 打 tag 自动发布到 GitHub Release。

## 技能目录

| Skill | 说明 | 版本 | 发布状态 |
|---|---|---|---|
| [voxel-mv-director](skills/voxel-mv-director/) | 体素动画导演：用 Three.js 体素场景与 Remotion 逐帧渲染，把故事、音乐、分镜、建模、表演、运镜串成原创三维体素动画、体素风 MV 与卡点短片 | 1.0.0 | SkillHub `400049` · 小红书审核中 |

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
│   └── pack.mjs         # 校验并打包到 dist/
├── skills/
│   └── voxel-mv-director/   # 唯一源码，目录本身可直接安装
│       ├── SKILL.md
│       ├── references/
│       ├── scripts/
│       └── assets/
└── .github/workflows/ci.yml
```

## 安装

仓库源码即安装形态，不需要先构建。推荐用符号链接，让本机安装目录始终指向仓库最新代码：

```bash
git clone git@github.com:seasonHL/season-skills.git ~/season-skills

ln -sfn ~/season-skills/skills/voxel-mv-director ~/.codex/skills/voxel-mv-director
ln -sfn ~/season-skills/skills/voxel-mv-director ~/.workbuddy/skills/voxel-mv-director
```

Windows 下可以用目录联接：`mklink /J "%USERPROFILE%\.codex\skills\voxel-mv-director" "...\season-skills\skills\voxel-mv-director"`；不想用链接就直接复制整个技能目录。

## 校验与打包

只依赖 Node.js >= 20，无第三方依赖：

```bash
npm run validate          # 校验全部 skill（也可 npm run validate -- voxel-mv-director）
npm run pack              # 打包全部 skill，输出到 dist/
npm run pack -- voxel-mv-director
```

`validate` 会检查：`SKILL.md` frontmatter（`name` / `version` / `description`）、`name` 与目录名一致、Markdown 本地链接存在、符号链接、单文件/总量大小、疑似密钥、非白名单扩展名（仅警告）以及技能自带 `scripts/test.js`（`node --test`）。

`pack` 会以严格模式再校验一遍（非白名单扩展名直接失败），并生成：

```text
dist/<name>-<version>.zip          顶层目录为 <name>/，可直接上传平台或挂到 Release
dist/<name>-<version>.zip.sha256
dist/build-report.json             文件清单、大小、校验结果
```

打包结果是确定性的：同一份源码重复打包得到完全相同的 zip 与 SHA-256。

## 添加新 Skill

1. 在 `skills/` 下新建目录，目录名与 `SKILL.md` frontmatter 的 `name` 保持一致（kebab-case）。
2. `SKILL.md` 至少包含 `name`、`version`、`description`；面向 SkillHub / 小红书时再补 `slug`、`displayName`。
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
