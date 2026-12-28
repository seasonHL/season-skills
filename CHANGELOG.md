# Changelog

所有原创 Skill 的版本变更记录。格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循 SemVer。

## voxel-mv-director

### [1.0.0] - 2026-12-28

- 首次发布：体素动画导演技能，覆盖故事/分镜、Three.js 体素场景与角色、动作与运镜、天气粒子、Remotion 导出与成片校验。
- 适配平台白名单：脚本使用 `.js`（ESM），Remotion 入口改写为 `entry.js`（`React.createElement`，不依赖 JSX），移除 `agents/openai.yaml` 与预览图。
- 已发布到 SkillHub（skillId `400049`），并提交到小红书 SkillHub（skill_id `116102`，version_id `125260`）。
