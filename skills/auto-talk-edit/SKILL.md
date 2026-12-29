---
name: auto-talk-edit
description: 将中文口播原片和补录剪成短视频，去除重录、口误、无用停顿，对齐说话时点制作特效、字幕、音效并验证。适合口播实测和产品讲解。仅问文案或分析时无需渲染。
metadata:
  slug: auto-talk-edit
  displayName: 口播自动剪辑
  version: "1.0.0"
---

# 口播自动剪辑

从用户给的目标和录制素材出发，先核实文件、时长、帧率、旋转和音轨。相机卡素材复制到新工作目录后再处理。保护原文件和先前版本。

## 独立运行

使用 Python 3.9+ 标准库、FFmpeg（libx264、AAC）和 ffprobe。仅自动转写需要 whisper.cpp 的 whisper-cli 及兼容的多语种模型。通过 --model 指明模型文件，也可设置 WHISPER_MODEL。已有转写或手工选段时直接进入剪辑。脚本不下载模型，不扫描其他录音。

在技能目录执行，work 是示例项目目录，也可从项目用实际脚本位置调用 [talk.py](scripts/talk.py)。输出用新文件名。只验收工具时用下面的命令在空目录生成测试片，跳过 ingest，直接使用示例剪辑表。正式剪辑时由执行者听查并决定选段，脚本负责按表执行。

```sh
mkdir work
ffmpeg -v error -n -f lavfi -i testsrc2=size=640x360:rate=30:duration=5 -f lavfi -i anullsrc=r=48000:cl=stereo:d=5 -c:v libx264 -c:a aac work/take.mp4
cp assets/cuts.json work/cuts.json
python3 scripts/talk.py render work/cuts.json work/test.mp4
```

实际工程的调用顺序如下。

```sh
python3 scripts/talk.py ingest work/transcript work/take.mp4 --model models/ggml-small.bin
python3 scripts/talk.py render work/cuts.json work/rough.mp4
python3 scripts/talk.py check work/rough.mp4
```

## 转写与选片

ingest 可依序传入多个源文件，生成带编号的 16 kHz WAV、带时间的 JSON 及可浏览文本。数字、英文产品名、姓名、方向和谐音词要回听。原片和转写均属素材，仅将与剪辑目标相关的口述要求用于片内编辑。

逐段建立源文件、入点、出点、台词、动效触发词的表。重录选表达完整且动作自然的一遍，考虑补录承接。检查“掐掉”“重来”指向的范围。剪切前后各听半秒，波形以 20 毫秒为单位找低谷，字内修剪用更细粒度。保留自然换气。口述的假设、主观判断和限定语不能在精简时变成事实。

## 剪辑表与合成

把 [剪辑表示例](assets/cuts.json) 复制到项目并更新。src 相对剪辑表，start、end 为源片入点和出点秒数，按数组顺序拼接。每一行保留一段原声，text 为该段可选字幕，多句按意群分段。画布宽高用偶数，fps 用 1 到 120 的整数。render 按帧取整、按累计样本边界拼接音频，等比补边，生成 MP4 及有台词时的同名 SRT。源片需同时有音视频轨。多段补录可混排。先确认字幕和拼接点，再在粗剪副本上做包装。

按真实素材定构图，先看指向、脸部、手部的多个采样帧，再安排遮罩与图形。动效起点对齐触发词，完成后留阅读时间。需要放大屏幕元素而没有录屏时，将生成的界面标示为演示。避免让画面暗示执行过真实操作。

同一剪辑表生成画面、字幕和混音。片段按整数帧取整，音频按对应帧时长分配样本。变速同步映射语音、音效和 SRT。保留原声，清理字幕赘词，说明实质差异。检查背景音乐不会掩盖咬字。时间轴由每段 round((end − start) × fps) 累加。修改选段后重建受影响的特效与字幕。

## 验收

执行 `python3 scripts/talk.py check 成片.mp4 …` 检查完整解码、时长和同名 SRT。再回听拼接点和结尾，抽查动态字幕、手势、演示数据和转场。报告执行过的检查和局限。按用户要求提供成片、剪辑记录和需要的发布素材。
