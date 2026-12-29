# 交互录制与后期

## 先试录

使用 Node.js 20+、npm、Python 3.9+ 标准库、FFmpeg（libx264 与 AAC）、ffprobe。以下命令在解压后的技能根目录执行。首次安装依赖需联网。已有 Chrome 时可将环境变量 BROWSER_CHANNEL 设为 chrome 并跳过安装 Chromium，也可以通过 CHROME_PATH 指定可执行文件。默认使用 Playwright 管理的 Chromium。运行 [预检](../scripts/preflight.js) 会启动并关闭独立无头浏览器，不使用个人资料。

```sh
npm ci --prefix scripts
npm exec --prefix scripts -- playwright-core install chromium
node scripts/preflight.js
```

在项目的空目录中输出。下面示例先在技能根目录定义 S，已有其他工作目录时直接切换过去即可。相对网页地址按录制计划所在目录解析，输出、配音和缓存相对当前工作目录。检查输出名称，重跑使用新目录。

```sh
S="$PWD"
mkdir demo-work && cd demo-work
node "$S/scripts/record_demo.js" "$S/assets/recording-plan.example.json"
python3 "$S/scripts/apply_zoom.py" --video demo-silent.mp4 --plan "$S/assets/zoom-plan.example.json" --output zoomed.mp4
python3 "$S/scripts/mix_effects.py" --timeline demo-silent.timeline.json --output mix.wav
python3 "$S/scripts/render_demo.py" --video zoomed.mp4 --audio mix.wav --cues "$S/assets/subtitles.example.json" --output demo.mp4 --soft
ffprobe -v error -show_entries format=duration:stream=codec_name,width,height,r_frame_rate,duration demo.mp4
ffmpeg -v error -xerror -i demo.mp4 -f null -
```

[示例页](../assets/demo.html) 离线工作，展示输入关键词、点击筛选、核对数量。示例约 6 秒，含键盘与点击音，不依赖配音。软字幕可在播放器中开启，另有同名 SRT。需要烧录时去掉 `--soft`，安装带 ass 滤镜的 FFmpeg，或通过 `--ffmpeg` 或 FFMPEG_LIBASS 指定。用 `--font` 选已安装且覆盖目标文字的字体。烧录示例可选 `--size 32 --margin-v 54`。

## 换成目标网页

先为每镜写清时间、目标、操作、反馈、停留和衔接。将 [录制计划](../assets/recording-plan.example.json) 复制到项目，把 initial.url 换成授权演示的网页 URL，修改场景和定位器。也可指定 baseUrl 加相对 URL。调用 [录屏脚本](../scripts/record_demo.js) 时传入修改后的文件。仅执行已审查的录制计划，避免在真实账号上提交表单或发送消息。不在计划中写入密码、令牌或个人信息。

- 默认独立浏览器上下文。viewport 宽高取偶数。场景 time、until 为相对录制起点的秒数。pause、delay、timeout、waitMs 为毫秒。frameDir 留空时自动清理临时帧，手动指定时用空目录。
- 定位支持 selector、role 与 name、label、text、placeholder，可加 exact 和 nth。type 逐字输入，clear 可先清空。直接填入用 fill。支持 move、hover、click、press、scroll、waitFor、wait、goto、reload、back、screenshot 和 caption。waitFor 选择真实完成状态。导航后检查光标是否继续显示。
- 按生成的 timeline.json 核实实际动作与点击时间。页面加载慢时延长场景，再调整字幕和推拉。剪短等待后同步修改音效时点。
- [缩放计划](../assets/zoom-plan.example.json) 中 region 为相对画面的 x、y、w、h。w 和 h 同为 0.5 表示两倍。transition 为单侧缓动秒数，0 表示硬切。区间不可重叠。[缩放脚本](../scripts/apply_zoom.py) 输出无声画面，原片有声时另保留原音轨。

## 可选旁白

整轨配音直接给 [混音脚本](../scripts/mix_effects.py) 加 `--audio narration.wav`。分句配音将 [配音计划](../assets/narration-plan.example.json) 复制到工作目录，替换其中的音频文件和台词。使用 [分句处理](../scripts/generate_narration.py) 生成配音及实测时间线。

```sh
python3 "$S/scripts/generate_narration.py" narration.json --reuse
python3 "$S/scripts/mix_effects.py" --timeline demo-silent.timeline.json --audio narration.m4a --output voiced.wav
python3 "$S/scripts/render_demo.py" --video zoomed.mp4 --audio voiced.wav --cues narration.timeline.json --output voiced.mp4 --soft
```

- 每句包含 text、start 和 audio。可给 end 自动适配 0.8–1.25 倍语速，超出时调整文案或时间。省略 end 使用全局 speed，默认 1。duration 包括尾音。使用专属 workDir，--reuse 只复用匹配片段，重试需确保输出与时间线没有重名。
- 可选本地合成仅面向已配置好 f5_tts_mlx.generate 的 Apple Silicon 环境。用户明确授权时，指定本地 model、referenceAudio、对应的 referenceText，按模型需要配置 quantization，在需要合成的句子上省略 audio。使用对应 Python 环境，提前准备模型与声码器。未配置时用录音或省略旁白。不要分发音色、缓存和原录音。
- 可用 `--music` 混入已获授权配乐。不要音效时直接把配音传给 [字幕输出](../scripts/render_demo.py)。不传 --audio 会沿用当前视频的音轨。需要重新断句时用 [独立字幕](../assets/subtitles.example.json)。删除涉及隐私的画面和数据，实测成片并报告未验证部分。
