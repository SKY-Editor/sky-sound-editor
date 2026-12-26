# sky-sound-editor

SKYEditor「声音」标签页的声音 / MIDI 音乐编辑器，整体移植自 Gandi3 的 `sound2`
（`kukemc/gandi3` 仓库 `packages/editor/src/sound2`，commit `4822dcf`，MIT，
许可证见 `LICENSE-Gandi3.txt`）。

界面与功能全部照 Gandi3 原样：声音库（网格 / 列表、文件夹、搜索、排序）、编曲台、
钢琴卷帘（音符 / 力度 / 弯音 / 揉弦 / 表情 / 触后 / 声像）、混音台、轨道与乐器、
音色库、MIDI 导入导出、重新渲染（烤成音频写回声音库）等。

## 作为 SKYEditor 的声音标签页

- SKYEditor（`scratch-gui`）在「声音」标签页用同源 iframe 加载本工程构建出的
  `static/sky-sound-editor/index.html?theme=dark|light&embed=1`，并在构建时由
  `CopyWebpackPlugin` 把 `dist/` 拷到 `build/static/sky-sound-editor`。
- 与宿主的约定（与旧版 sky-music-editor 相同）：
  - `?theme=dark|light` 决定初始深浅色；
  - 宿主 `postMessage({type: 'sky-music-editor-theme', theme, accent})` 同步主题与强调色；
  - 挂载完成后回 `postMessage({type: 'sky-music-editor-ready'})`。

## 目录

- `src/app/sound2/` —— Gandi3 `sound2` 原样源码（界面、模型、音频、导出、协作探针），
  只改了一处：`audio/instruments.ts` 里内置 Scratch 采样相对路径由 `../../../../vm/…`
  改为 `../../../../scratch-vm/…`（本工程把那 61 个 mp3 放在工程内 `scratch-vm/`）。
- `src/app/{vm,files,library,libraries,collab,i18n,ui,sound,plugins,…}` —— Gandi 应用
  模块的 SKYEditor 适配层（迷你 VM、声音文件夹、素材库目录、协作空实现等）。
  其中 `libraries/sounds.json` 是 Gandi 的 Scratch 素材目录（353 条）。
- `public/soundfonts/percussion-hq.sf2` —— Gandi 的「无损打击乐」音色补丁（22.7 MB），
  构建时拷到 `dist/soundfonts/`。默认底库 MuseScore General Lite 首次在浏览器里从
  jsDelivr 下载并缓存进 IndexedDB（`sound2-gm`）。
- `scratch-vm/src/extensions/scratch3_music/assets/` —— 从 SKYEditor `scratch-vm`
  拷来的 61 个内置音乐采样（1.5 MB，生产构建时变成 `dist/assets/*.mp3`）。
- `tests-upstream-sound2/` —— 上游 sound2 的测试文件，仅供参考，不参与构建。

## 数据

声音列表（含乐曲源数据，存在 WAV 私有 chunk 里）保存在浏览器 IndexedDB
`sky-sound-editor / project / current`，与本机浏览器/端口绑定；不是 sb3 工程文件的一部分
（尚未与 SKYEditor 工程保存互通）。

## 开发 / 构建

```powershell
npm install            # 走 npmmirror 时需要清代理
npm run dev            # 本地开发服务器
npm run typecheck      # tsc --noEmit
npm run build          # 产出 dist/，再同步到 scratch-gui/build/static/sky-sound-editor
```

## 已知限制

- 「添加声音 → Scratch 素材库」要从 `cdn.assets.scratch.mit.edu` 下载素材；中国大陆直连
  连不上，20 秒超时后会提示失败。上传、录音、新建乐曲、MIDI 导入等不受影响。
- 音色库对话框里的「MuseScore General 无损」（205 MB）指向 `/soundfonts/musescore-general.sf2`，
  本工程未随包提供；选了会退回原先的音色库。其余音色库（Lite / FluidR3 / TimGM6mb / Scratch 采样）
  可正常使用。
- 没有 Gandi 的账号、云盘、作品资源库、协作与背包；对应入口为本地空态。