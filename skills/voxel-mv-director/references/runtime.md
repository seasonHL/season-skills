# 工程指南

## 可执行流程

需要 Node.js 22.13+ 或 24+、Three.js 0.170.0、Remotion 4、React、FFmpeg、ffprobe。节拍脚本只需 Python 3 标准库和 FFmpeg。本机优先用已有 Remotion 工程。以下示例从制作单所在目录执行。把 WORK 换成本次未占用的版本路径。脚本不会覆盖已有工程或产物。

```sh
SK="$HOME/.codex/skills/voxel-mv-director"
CLI="$SK/scripts/voxel.js"
RUNTIME="$HOME/remotion"
WORK="$PWD/voxel-v01"
node "$CLI" init "$WORK"
(cd "$WORK" && npm install --offline --ignore-scripts --no-audit --no-fund)
node "$CLI" check "$WORK"
node "$CLI" board "$WORK" "$WORK/分镜.md"
node "$CLI" still "$WORK" "$WORK/近景.png" --frame 305 --root "$RUNTIME"
node "$CLI" render "$WORK" "$WORK/过桥检查.mp4" --range 139:212 --root "$RUNTIME"
node "$CLI" render "$WORK" "$WORK/成片候选.mp4" --root "$RUNTIME"
```

- 另一个示例用 `node "$CLI" init "$PWD/voxel-sea" --preset beacon`，时长 120 帧，适合学习独立关节与新布景。将镜头参数和测试帧号换成当前片段的值。无需装依赖就能用 check 和 board 检查分镜。
- 子工程只装 Three.js。缓存不足时在子工程用 npm install --ignore-scripts --no-audit --no-fund。渲染根目录提供版本匹配的 remotion、@remotion/bundler、@remotion/renderer、react、react-dom 和浏览器。可用 --browser 指定本地可执行文件。不要在用户的主工程里升级包。这里验证过 Remotion 4.0.550。
- 脚本支持从目录名、命令行当前目录或 ~/remotion 查找运行环境。建议明确指定 --root。默认 WebGL 后端为 angle，遇到图形兼容错误先用 --gl swangle 重试单帧。先用 shutter 1 和小画幅验证动作，终稿再检查全画幅。软渲染较慢。
- 每次渲染只将本工程 public 目录打包。仅放本片使用的本地文件。区间 --range 的起止帧均包含在内。工程分镜本身按左闭右开。输出 MP4 经 ffprobe 核帧并完整解码后才复制到目标路径。脚本不会自动登记项目或对外发布。

## 分镜数据

修改工程副本里的 take.json。示例和 [镜头规范](direction.md) 配合阅读。帧率和总帧数用整数，画面宽高用正偶数。改时长后同步调整 motion、shots、climate、hits、titles 与音源长度。

| 字段 | 定义 |
|---|---|
| story / seed | 本片具体故事和固定种子。固定种子保证场景可复查。 |
| shots | 按 at 起始帧递增排列，从 0 开始。note 写动作和转场理由。 |
| camera | 镜内关键帧，每项为 [进度, 机位X, Y, Z, 注视X, Y, Z, 垂直视角度数]。进度从 0 到 1。各段平滑插值，单项为固定机位。两个 X 默认相对主角，镜头设置 absolute 为 true 时用世界坐标。focus 可覆盖对焦距离，dof 可调景深。 |
| action / path | chase 复用示例整段追逐编排。其它动作 idle、walk、run、jump、look、wave 需要 path 为 [起始X,终点X]。原地动作可填相同坐标。可用 yaw 覆盖朝向，单位为弧度。 |
| motion | 每个点是 [成片绝对帧,表演秒数]，从 0 帧覆盖到 frames 结束边界。控制 chase 的时钟，也为 custom.js 提供 t。时间点之间线性映射。 |
| cast | 人物服装、头发、皮肤和动物毛色用 #RRGGBB。开关 traveler、animal、hat、bag、butterfly、petals、sparks 控制可见性。 |
| landscape | island 启用树林、桥、风车、溪流和倒影。custom 留出背景，用 custom.js 自行建造场景。 |
| climate | 每项含 at、night、rain、snow、wind。从 0 帧开始，明暗、雨雪量均为 0–1，风力 1 为常规，负数反向。变化随帧插值。 |
| titles | 例如 [{"at":12,"end":76,"text":"归航","x":0.2,"y":0.16,"size":0.13,"color":"#ffefc5"}]。位置按画幅归一化，左上为原点。使用系统字体采样字形，再生成有厚度的方块。 |
| shutter | 1 为单采样，3 为三次子帧曝光。切镜不跨镜采样。 |
| hits / music | hits 用片内绝对帧数组，按时间递增。music 为空时无声，指定本地音频时按下文操作。 |

## 音画对齐

先把用户指定的可用音频复制进新工程 public。保留源文件。多轨先按要求混成一条无损工作音轨。以下例子从原音第 90 帧开始，片长 450 帧。

```sh
python3 "$SK/scripts/listen.py" "$WORK/public/mix.wav" --fps 30 --frames 450 --start 90 --out "$WORK/瞬态.json"
```

1. 片内时间零点为源文件第 90 帧。candidates 是按能量突增获得的候选起音，约 10 毫秒分辨率。试听确认主拍与重音。若已确认速度和首拍，可另加 --bpm 120 --anchor 6 --meter 4 并指定新输出文件生成 grid。anchor 是片内强拍帧。变速片段优先人工标注。
2. 填入 `"music":{"src":"mix.wav","startFrame":90,"gain":0.9}`。将选定落点写入 hits，保留必要的停顿。节拍变量 beat 在命中帧为 1 并衰减，驱动点头、光点及文字。无需每个起音都放效果。
3. 大动作必须编排。示例中女孩起跳在表演时钟 5.34 秒、落地在 6.10 秒。如果落地要对齐片内第 188 帧，设置 `"motion":[[0,0],[160,5.34],[188,6.10],[234,7.8],[450,15]]`。重查桥的位置、相机、下个切点。独立 jump 的落地在镜内进度 0.81。新编表演可直接在 custom.js 读取 frame 与导演表目标帧。
4. 对齐完成后导出短段和成片，回听验证。将导出 MP4 作为 listen.py 输入时 --start 0，短片按区间首帧换算，检查编解码偏移。静音、对白和无鼓点段落以叙事时间为准。

## 扩展角色与场景

- stage.js 提供 group(parent,x,y,z)、box(group,x,y,z,宽,高,深,颜色,rz,ry,rx)。Y 向上，角色局部 +Z 朝前。静态方块先累积 B(x,y,z,宽,高,深,颜色)，再 batch('land',true,parent)。切换父节点前先结束当前批次。
- rig.js 的 puppet(stage,parts) 按父节点优先顺序建立关节。每个部件含 key、可选 parent、本地 at、rotation、boxes。通过 root 移动整个角色，用 joints 控制姿态。每帧先 reset 再求解。可参照 [海鸥示例](../assets/beacon/custom.js) 的双段翅膀和头部。
- custom.js 的 setup(stage,cast,world,plan) 只做一次建模。它返回的函数在每个采样时刻执行，接收 frame、seconds、t、x、progress、shot、local、env、beat。frame 可能为小数。不要依赖逐帧累加、Math.random、墙钟或定时器。角色默认动作更新后，才执行自定义表演。
- cast.js 导出 buildCast。使用 cast.neck、cast.eyes、cast.limbs、cast.snout 等节点为主要角色补表演。新增剧情优先重新设计体型和道具。移除原人物时同时关闭对应开关与装饰粒子。改道具和衣着时检查关节穿插。
- 画幅调整时在独立副本中更改宽高和相机。封面按横竖两套机位分别渲染 PNG，避免从横屏中心直接裁切。若镜头被穿模、文字遮脸、脚步打滑，先修机位与动作后再出片。
- 检查技能本身可运行 `node --test "$SK/scripts/test.js"`。该测试验证分镜与时间映射，实际渲染另做。
