---
name: vertical-video-recut
description: 把带原声的口播素材重剪为 9 比 16 的竖屏短片。适合横转竖、逐段重新取景、关键词动效字幕、轻磨皮和同步提示音。单纯转写或无包装的粗剪无需启用。
metadata:
  slug: vertical-video-recut
  displayName: 竖屏重剪与包装
  version: "1.0.0"
---

# 竖屏重剪与包装

先看原片、上一版和本次修改目标。保留已有原片、配音与历史版本。逐段标注说话人、手势、演示区域和可切的停顿。没有逐词时间轴时先听查或用现有转写工具得到候选时间，复听句首尾再定剪点。

## 运行

使用 Python 3.10–3.13、FFmpeg 和 ffprobe。FFmpeg 需要 libx264 与 AAC。使用单独的 Python 虚拟环境，在技能根目录运行。浏览器负责绘制字形，需安装覆盖目标语言的字体。已有 Chrome 时可跳过安装 Chromium，在渲染命令后加 `--channel chrome`。试跑使用空的 work 目录和合成测试图，正式剪辑换成实际素材。

```sh
python3 -m pip install -r requirements.txt
python3 -m playwright install chromium
mkdir work
ffmpeg -v error -n -f lavfi -i testsrc2=size=640x360:rate=30:duration=5 -f lavfi -i anullsrc=r=48000:cl=stereo:d=5 -c:v libx264 -c:a aac work/take.mp4
cp assets/timeline.json work/timeline.json
python3 scripts/recut.py work/timeline.json work/portrait.mp4
ffprobe -v error -show_entries stream=codec_name,width,height,nb_frames,duration work/portrait.mp4
ffmpeg -v error -xerror -i work/portrait.mp4 -f null -
```

将 [示例时间轴](assets/timeline.json) 复制到项目，替换源文件、取景位置和字幕。示例用一段至少 4 秒的带声视频 take.mp4，结果是 102 帧、3.4 秒。无须其他技能、网络页面或字幕滤镜。使用新输出名，失败后保留诊断所需的文件，重试时换用新输出名。

## 编排

- `width` 为至少 180 的 18 倍数，常用 720 或 1080。`fps` 为 1 到 120 的目标整数帧率。每个 cut 的 src 相对时间轴文件，start 为原片秒，frames 为保留的目标帧数。顺序拼接，成片帧号从 0 开始。按累计帧数换算音频边界，保留原声并混成 48 kHz 单声道。按节奏精简口误和停顿，别截掉换气和尾音。
- `focus` 是画面中关注点的水平比例，默认 0.5，先等比铺满再沿水平方向取景，竖直居中。先抽查眼睛、手势和屏幕边界。主体横移时按动作拆段，避免切掉另一位说话人。横向内容太宽时先重新排版。
- 只有用户要求且适合真人画面时才给对应 cut 设置 `smooth`，范围 0–0.5，默认关闭。先尝试 0.15。肤色区双边滤波会影响相近颜色，检查唇线、眼睛和背景，屏幕演示段关闭。
- captions 使用成片帧号，frame 含起点，end 不含终点，依次排列且不重叠。text 建议不超过两行，accent 是需要高亮的原文子串。clicks 为可选的提示音帧号数组，落在按下或状态确认处。不需要音效就移除。
- [合成脚本](scripts/recut.py) 用 [透明字幕层](assets/overlay.html) 逐帧定位并复用静止帧。需要自定义图示时复制 HTML 到项目，传 `--overlay work/overlay.html`。只用受信任的代码，实现 `window.setFrame({frame, cue, fps})`，按成片帧号求状态，在有字幕的帧调用。保持透明背景，加载图片要等待 decode()，字体尺寸带单位。用 DOM 文本节点放入台词。示意动画标明“示意”，避免遮住表情和手势。

## 验收

对照总帧数、音频时长、首末字幕和同名 SRT，完整解码后回听每个切点。抽查第一条字幕、最长一句、所有取景变化及最后一帧。预览手机安全区，确保高亮、描边和字幕不被平台控件挡住。交付新 MP4、有字幕时的 SRT 和需要保留的编辑记录。
