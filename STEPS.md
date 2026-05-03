# 鱼骨图生成器 — MVP 开发步骤

**版本**: v1.0-mvp  
**日期**: 2026-04-30  
**流程**: 纯前端开发 → 自底向上 → 按依赖顺序推进

---

## 步骤总览

```
步骤 1  环境搭建 ────────────────────────────────────── 项目脚手架
  ↓
步骤 2  类型定义 ────────────────────────────────────── 数据模型
  ↓
步骤 3  工具函数 ────────── localStorage 读写
  ↓                          ↓
步骤 4  布局算法 ────────── 核心引擎：计算节点坐标
  ↓                          ↓
步骤 5  状态管理 ────────── Zustand store
  ↓                          ↓
步骤 6  导出功能 ────────── PNG / SVG / JSON
  ↓         ↓                ↓
步骤 7  画布渲染 ────────── Konva 组件
  ↓
步骤 8  工具栏 ──────────── 按钮交互
  ↓
步骤 9  导出弹窗 ────────── 格式选择
  ↓
步骤 10 编辑器集成 ────── 组合所有组件
  ↓
步骤 11 App 入口 ────────── 最终组装
  ↓
步骤 12 样式优化 ────────── 视觉打磨
  ↓
步骤 13 测试验收 ────────── 功能回归
```

---

## 步骤 1：环境搭建

**目标**: 初始化项目，安装依赖，建立目录结构

**操作**:
```bash
npm create vite@latest fishbone-app -- --template react-ts
cd fishbone-app
npm install konva react-konva zustand nanoid
npm install -D @types/node
```

**产出文件结构**:
```
fishbone-app/
├── src/
│   ├── components/     # 新建空目录
│   ├── store/          # 新建空目录
│   ├── lib/            # 新建空目录
│   ├── styles/         # 新建空目录
│   │   └── variables.css  # 创建并填入 DESIGN.md §3 中定义的所有 CSS 变量
│   ├── App.tsx         # 清理，只保留基本骨架
│   ├── App.css         # 清空，引入 variables.css
│   └── main.tsx        # 保留入口
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

**`variables.css` 内容**（来自 DESIGN.md §3 视觉风格规范）:
```css
:root {
  --color-bg: #1e1e1e;
  --color-bg-canvas: #f5f5f5;
  --color-surface: #2d2d2d;
  --color-surface-hover: #3d3d3d;
  --color-text: #cccccc;
  --color-text-muted: #888888;
  --color-primary: #4a9eff;
  --color-primary-hover: #3a8eef;
  --color-danger: #e04a4a;
  --color-border: #404040;
  --color-bone: #999999;
  --color-bone-selected: #4a9eff;
  --color-head-bg: #2a6fdb;
  --font-family: "PingFang SC","Microsoft YaHei",sans-serif;
  --font-size-xs: 11px;
  --font-size-sm: 13px;
  --font-size-base: 14px;
  --font-size-lg: 16px;
  --font-size-xl: 20px;
  --toolbar-width: 48px;
  --topbar-height: 40px;
  --bottombar-height: 28px;
  --gap-xs: 4px;
  --gap-sm: 8px;
  --gap-md: 12px;
  --radius-sm: 3px;
  --radius-md: 6px;
}
```

**验证**: `npm run dev` 能正常启动，页面显示空白无报错

---

## 步骤 2：类型定义

**目标**: 定义所有核心 TypeScript 接口，作为后续所有模块的数据契约

**创建文件**: `src/types.ts`

**关键接口**:
```typescript
FishboneChart      // 顶层结构（id, title, data）
FishboneData       // 数据体（head, bones）
Bone              // 主骨（id, label, position, children）
SubBone           // 子骨（id, text, children?）
LayoutResult      // 布局算法输出（节点坐标映射）
EditorStore       // Zustand store 类型
```

**验证**: `npm run build` 类型检查通过

**依赖**: 步骤 1

---

## 步骤 3：存储工具函数

**目标**: 封装 localStorage 读写和文件导入/导出逻辑

**创建文件**: `src/lib/storage.ts`

**实现函数**:
```
saveDraft(chart)          // 写入 localStorage（自动生成 key）
loadDraft(id)             // 读取单个草稿
listDrafts()              // 列出所有草稿
deleteDraft(id)           // 删除草稿
importFromFile(file)      // 读取 .fishbone.json 文件
exportToFile(chart)       // 下载 .fishbone.json 文件
cleanupOldDrafts()        // 超过 20 条时删除最旧
```

**验证**: 打开浏览器控制台，手动调用函数确认 localStorage 读写正确

**依赖**: 步骤 2（类型）

---

## 步骤 4：布局算法（核心引擎）

**目标**: 根据数据模型计算出画布上每个节点的精确坐标

**创建文件**: `src/lib/layout.ts`

**算法参数**:
```typescript
SPINE_START_X    = canvasWidth * 0.1    // 脊骨起点
SPINE_END_X      = canvasWidth * 0.85   // 脊骨终点
SPINE_Y          = canvasHeight / 2     // 脊骨垂直位置
BONE_ANGLE       = Math.PI / 4          // 主骨角度 45°
BASE_BONE_LENGTH = 150                  // 主骨基础长度
CHILD_SPACING    = 40                   // 子骨间距
```

**计算流程**:
1. 计算画布中心线（脊骨）位置
2. 按主骨数量等分脊骨，确定每个主骨的附着点
3. 根据 `position: 'top'|'bottom'` 确定方向（向上 = -1，向下 = +1）
4. 主骨长度 = BASE_BONE_LENGTH + children.length × CHILD_SPACING
5. 主骨终点坐标（45° 方向）
6. 子骨沿主骨方向等间距排列
7. 二级子骨沿子骨方向等间距排列

**输出**: `Map<string, { x, y, angle, parentX, parentY }>` 即每个节点 ID 对应的坐标信息

**验证**: 写一个 `console.log` 调用，给一组虚拟数据，检查输出的坐标是否几何合理

**依赖**: 步骤 2（类型）

---

## 步骤 5：状态管理

**目标**: 用 Zustand 创建全局状态 store，管理数据和操作

**创建文件**: `src/store/editorStore.ts`

**状态字段**:
```
chart: FishboneChart     // 当前编辑的图表
selectedNodeId           // 当前选中节点
history[]                // 撤销历史
historyIndex             // 当前历史位置
zoom                     // 缩放比例
```

**核心 Actions**:
```
initChart()              // 初始化空白图表（1 个鱼头）
setHeadText(text)        // 编辑鱼头文字
addBone(position)        // 添加主骨，position 自动交替
deleteBone(id)           // 删除主骨及其所有子骨
updateBone(id, label)    // 编辑主骨标签
addSubBone(parentId)     // 添加子骨
updateSubBone(id, text)  // 编辑子骨文字
deleteNode(id)           // 删除任意节点
undo() / redo()          // 撤销/重做（切片历史）
setZoom(z)               // 缩放
selectNode(id|null)      // 选中/取消选中
```

**验证**: 用 React DevTools 检查 store 状态变化，操作后 `npm run build` 无类型错误

**依赖**: 步骤 2（类型），步骤 3（store 内调用 storage）

---

## 步骤 6：导出功能

**目标**: 实现 PNG、SVG、JSON 三种格式的导出

**创建文件**: `src/lib/exporter.ts`

**实现函数**:
```
exportPNG(stage: Konva.Stage, scale)   // stage.toDataURL → download
exportSVG(data, stageSize)             // 手写 SVG 字符串 → download
exportJSON(chart)                      // JSON.stringify → download
```

**重要**: PNG 导出需要传入 Konva Stage 引用（该引用在 Canvas 组件中获得）

**验证**: 点击导出按钮，确认文件下载成功，PNG/SVG 内容与画布一致，JSON 格式正确

**依赖**: 步骤 2（类型）

---

## 步骤 7：Canvas 画布渲染

**目标**: 用 Konva.js 将布局数据渲染到 Canvas 上

**创建文件**: `src/components/Canvas.tsx`

**渲染层级（从底到顶）**:
1. `Layer` (主图层)
   - Line（脊骨）：水平直线
   - Group（鱼头）：矩形 + 文字
   - Group（主骨组）：斜线 + 标签文字
   - Group（子骨组）：短横线 + 文字
   - Transformer（选中节点高亮框）
2. 支持的事件：
   - `onClick`：选中节点
   - `onDblClick`：进入文字编辑
   - `onTap` / `onDragEnd`：触摸/拖拽（画布平移由 Stage 的 draggable 属性处理）

**从 store 获取**: chart、selectedNodeId、selectNode

**从 layout 获取**: 调用 `layout.ts` 计算节点坐标

**关键逻辑**:
- 每次 chart 数据变化 → 重新计算布局 → 重新渲染
- 选中的节点显示蓝色边框（Konva.Rect 套在节点外）
- 文字使用 Konva.Text，设置 `verticalAlign: 'middle'`

**验证**: 画布上能看到脊骨、鱼头，添加主骨后能看到 45° 斜线

**依赖**: 步骤 4（布局算法）、步骤 5（store）

---

## 步骤 8：工具栏

**目标**: 提供编辑操作按钮

**创建文件**: `src/components/Toolbar.tsx`

**按钮列表**:
```
[选择] [主骨↑] [主骨↓] [撤销] [重做] | [导出] [保存] [打开]
```

**按钮功能**:
- 选择：切换到选择模式（默认）
- 主骨↑/↓：调用 `store.addBone('top'/'bottom')`
- 撤销/重做：调用 `store.undo()/redo()`，不可用时禁用
- 导出：触发 ExportModal 打开
- 保存：调用 `storage.exportToFile()`
- 打开：触发 `<input type="file">` 调用 `storage.importFromFile()`

**验证**: 点击添加主骨，画布上出现新主骨；点击撤销，主骨消失

**依赖**: 步骤 5（store）、步骤 3（storage）

---

## 步骤 9：导出弹窗

**目标**: 选择导出格式和分辨率

**创建文件**: `src/components/ExportModal.tsx`

**内容**:
- PNG 选项：1x / 2x / 3x 分辨率
- SVG 选项：直接导出
- JSON 选项：压缩/不压缩
- 「取消」「导出」按钮

**参数接收**: `stageRef: RefObject<Konva.Stage>`（从 Canvas 组件获取）

**验证**: 弹窗打开时选项可切换，点击导出后下载文件

**依赖**: 步骤 6（export 函数）

---

## 步骤 10：编辑器主组件

**目标**: 组合 Canvas + Toolbar + ExportModal，实现完整编辑器页面

**创建文件**: `src/components/Editor.tsx`

**结构**:
```
┌─────────────────────────────────────┐
│  顶栏：标题 + 导出按钮 + 保存按钮    │
├────────┬────────────────────────────┤
│ 工具栏 │        Canvas 画布          │
│        │                            │
├────────┴────────────────────────────┤
│  底栏：缩放比例  │  快捷键提示       │
└─────────────────────────────────────┘
```

**功能整合**:
- Canvas 负责渲染和交互
- Toolbar 负责编辑操作
- ExportModal 由顶栏「导出」按钮触发
- 底栏显示当前缩放百分比
- 快捷键绑定：
  - `Ctrl+Z` / `Cmd+Z`：撤销
  - `Ctrl+Y` / `Cmd+Shift+Z`：重做
  - `Ctrl+S` / `Cmd+S`：保存
  - `Delete`：删除选中节点
  - `Ctrl+鼠标滚轮`：缩放

**验证**: 全功能流程走通——创建主骨→添加子骨→编辑文字→导出→保存→加载→编辑

**依赖**: 步骤 7（Canvas）、步骤 8（Toolbar）、步骤 9（ExportModal）

---

## 步骤 11：App 入口

**目标**: 挂载 Editor 组件，处理初始化逻辑

**修改文件**: `src/App.tsx`、`src/main.tsx`、`index.html`

**App.tsx 逻辑**:
1. `useEffect` 初始化：检查 localStorage 是否有草稿
2. 有草稿 → 恢复最近草稿到 store
3. 无草稿 → 调用 `store.initChart()` 创建空白图表
4. 渲染 `<Editor />`

**index.html**:
```html
<title>鱼骨图在线编辑器 - 免费免注册</title>
<meta name="description" content="在线鱼骨图/因果图生成工具，无需注册，支持PNG/SVG导出">
```

**main.tsx**: 标准 React 18 挂载入口，无特殊处理

**验证**: 打开页面自动进入编辑器，关闭页面重新打开后草稿恢复

**依赖**: 步骤 10（Editor）

---

## 步骤 12：样式优化

**目标**: 使 UI 可用且整洁

**修改文件**: `src/App.css`、各组件内联样式

**优化项**:
- 布局：左侧工具栏固定宽度 200px，画布填充剩余空间
- 工具栏：按钮排列紧凑，图标文字清晰
- 画布：背景浅灰网格（Konva 画布背景）
- 顶栏/底栏：固定高度，视觉分隔
- 导出弹窗：居中遮罩层，选项清晰
- 按钮状态：hover/active/disabled 三种状态

**不使用 Tailwind CSS**（遵循 DESIGN.md 选型——最小化依赖）

**验证**: 浏览器不同窗口尺寸下布局正常，按钮交互有视觉反馈

**依赖**: 步骤 11

---

## 步骤 13：测试验收

**目标**: 逐项验证所有功能，修复 bug

**验收清单**:

| # | 测试项 | 预期结果 |
|---|--------|----------|
| 1 | 页面首次加载 | 显示空白鱼头，无报错 |
| 2 | 添加主骨 | 上/下交替排列，数量 ≤12 |
| 3 | 添加子骨 | 沿主骨方向排列，数量 ≤20 |
| 4 | 双击编辑文字 | 显示输入框，回车确认 |
| 5 | 删除节点 | 节点消失，子节点级联删除 |
| 6 | 撤销/重做 | 最多 50 步，边界正常 |
| 7 | 缩放 | 10%~400% 范围内平滑 |
| 8 | 导出 PNG | 下载文件，内容与画布一致 |
| 9 | 导出 SVG | 下载文件，可用浏览器打开 |
| 10 | 导出 JSON | 下载 .fishbone.json，格式正确 |
| 11 | 保存到本地 | 下载 .fishbone.json |
| 12 | 从文件加载 | 拖入 .json，图表恢复 |
| 13 | 自动保存 | 编辑后刷新页面，草稿恢复 |
| 14 | 草稿清理 | >20 条时弹窗提示 |
| 15 | 快捷键 | Ctrl+Z/Y/S/Delete 生效 |
| 16 | 空状态处理 | 无主骨时画布正常显示 |
| 17 | 边界情况 | 12 主骨 × 20 子骨，渲染正常无卡顿 |

**验证**: 所有项打勾通过

**依赖**: 步骤 12

---

## 依赖关系图

```
步骤 1 (环境)
  └→ 步骤 2 (类型)
       ├→ 步骤 3 (存储)
       │    └→ 步骤 5 (状态)
       │         ├→ 步骤 7 (Canvas)
       │         └→ 步骤 8 (Toolbar)
       ├→ 步骤 4 (布局)
       │    └→ 步骤 7 (Canvas)
       └→ 步骤 6 (导出)
            └→ 步骤 9 (ExportModal)
       ──────────────────────
       步骤 10 (Editor) ←── 7 + 8 + 9
         └→ 步骤 11 (App入口)
              └→ 步骤 12 (样式)
                   └→ 步骤 13 (验收)
```

**可并行执行**:
- 步骤 3 + 步骤 4 + 步骤 6（三者无依赖，类型定义完成后即可并行开发）
- 步骤 8 + 步骤 9（依赖于步骤 5 和步骤 6 完成）

**预估总工时**: 2 周（单人开发）
