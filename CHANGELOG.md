# Changelog

所有原创 Skill 的版本变更记录。格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循 SemVer。

## 视频剪辑与动效技能

### [1.0.0] - 2026-12-29

- 新增 `auto-talk-edit` 和 `vertical-video-recut`，提供独立剪辑表、原声拼接、竖屏取景、HTML 字幕和可选磨皮。
- 新增 `browser-demo-video` 与 `ui-motion-craft`，提供离线网页样例、录制与字幕流程、动效时序及裁切计算。
- 新增 `beat-motion-director`、`iso-line-motion` 和 `product-explode`，包含拍点分析、线稿渲染和分件时间轴。
- 新增 `video-director`，支持不安装其他技能时输出逐镜审片清单，也可按明确指定的技能目录选用工具。
- 八个包均独立声明运行条件，不携带个人工作区配置、模型和历史工程。新增逐包验证脚本 `scripts/verify-portable.py`。

## voxel-mv-director

### [1.0.0] - 2026-12-28

- 首次发布：体素动画导演技能，覆盖故事/分镜、Three.js 体素场景与角色、动作与运镜、天气粒子、Remotion 导出与成片校验。
- 适配平台白名单：脚本使用 `.js`（ESM），Remotion 入口改写为 `entry.js`（`React.createElement`，不依赖 JSX），移除 `agents/openai.yaml` 与预览图。
- 已发布到 SkillHub（skillId `400049`），并提交到小红书 SkillHub（skill_id `116102`，version_id `125260`）。
