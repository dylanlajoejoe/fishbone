# 鱼骨图生成器 — MVP 设计文档

**版本**: v1.0-mvp  
**日期**: 2026-04-30  

---

## 1. 核心目标

创建**纯前端、无需登录、即开即用**的鱼骨图编辑器。所有功能在浏览器端完成，无后端依赖。

---

## 2. 技术选型（最小化）

| 层次 | 技术 | 理由 |
|------|------|------|
| 前端框架 | React 18 + TypeScript | 组件化开发 |
| 图形渲染 | Konva.js | Canvas 高性能渲染 |
| 状态管理 | Zustand | 轻量状态管理 |
| 构建工具 | Vite | 快速开发 |
| 样式 | 内联样式 / CSS Modules | 避免额外依赖 |

---

## 3. 视觉风格规范

### 3.1 设计理念

- **专业克制**：以功能为核心，去除装饰性元素
- **高对比度**：文字清晰可读，适合报告演示场景
- **轻量感**：留白充足，视觉层级分明
- **工具感**：类似 VS Code、Figma 的工具型界面风格

### 3.2 色彩系统

**仅支持暗色模式**（MVP 阶段不做多主题切换）。

| Token | 色值 | 用途 |
|-------|------|------|
| `--color-bg` | `#1e1e1e` | 整体背景 |
| `--color-bg-canvas` | `#f5f5f5` | 画布区域背景 |
| `--color-surface` | `#2d2d2d` | 工具栏/顶栏背景 |
| `--color-surface-hover` | `#3d3d3d` | 按钮悬停态 |
| `--color-text` | `#cccccc` | 主文字色 |
| `--color-text-muted` | `#888888` | 次要文字 |
| `--color-primary` | `#4a9eff` | 主色调（选中、焦点） |
| `--color-primary-hover` | `#3a8eef` | 主色调悬停 |
| `--color-danger` | `#e04a4a` | 删除操作 |
| `--color-border` | `#404040` | 边框分割线 |
| `--color-bone` | `#999999` | 鱼骨线条（画布上） |
| `--color-bone-selected` | `#4a9eff` | 选中骨骼颜色 |
| `--color-head-bg` | `#2a6fdb` | 鱼头填充色 |

### 3.3 字体

| Token | 值 | 用途 |
|-------|-----|------|
| `--font-family` | `"PingFang SC","Microsoft YaHei",sans-serif` | 全局字体 |
| `--font-size-xs` | `11px` | 快捷键提示、辅助文字 |
| `--font-size-sm` | `13px` | 工具栏按钮、子骨文字 |
| `--font-size-base` | `14px` | 主骨标签、一般文字 |
| `--font-size-lg` | `16px` | 顶栏标题 |
| `--font-size-xl` | `20px` | 鱼头问题文字 |

**不引入 Web 字体**（减少加载体积）。

### 3.4 间距与尺寸

| Token | 值 | 用途 |
|-------|-----|------|
| `--toolbar-width` | `48px` | 左侧工具栏宽度 |
| `--topbar-height` | `40px` | 顶栏高度 |
| `--bottombar-height` | `28px` | 底栏高度 |
| `--gap-xs` | `4px` | 按钮内间距 |
| `--gap-sm` | `8px` | 按钮组间距 |
| `--gap-md` | `12px` | 区块间距 |
| `--radius-sm` | `3px` | 小圆角 |
| `--radius-md` | `6px` | 弹窗圆角 |

### 3.5 组件样式规约

**按钮**:
```
默认:  bg transparent, color --color-text
悬停:  bg --color-surface-hover
激活:  bg --color-primary, color white
禁用:  opacity 0.4
```

**工具栏按钮**: `48×48px`，图标居中，下方 `11px` 文字

**顶栏**: 深色背景 `--color-surface`，高度 `40px`

**底栏**: 高度 `28px`，居中显示缩放比例和快捷键

**弹窗**: 居中遮罩，内容宽 `440px`，圆角 `--radius-md`

**编辑输入框**（双击节点时浮动）:
```
bg --color-surface
border 1px solid --color-primary
padding 4px 8px
font-size 13px
```

### 3.6 Canvas 画布风格

| 属性 | 值 |
|------|-----|
| 背景色 | `#f5f5f5` |
| 脊骨线 | `2px` 实线，`#999` |
| 主骨线 | `2px` 实线，`#999` |
| 子骨线 | `1.5px` 实线，`#999` |
| 选中高亮 | `2px` 虚线，`#4a9eff` |
| 鱼头 | 圆角矩形，填充 `#2a6fdb`，文字 `#fff` |
| 节点文字 | `13px`，`#333`（浅色画布上始终水平） |
| 网格线 | 可选，`#e0e0e0`，间距 `20px` |

---

## 4. 核心功能

### 4.1 编辑器
- 添加主骨（上下交替）
- 添加子骨
- 编辑文字（双击编辑）
- 删除节点
- 撤销 / 重做
- 缩放画布
- 拖拽移动画布

### 4.2 导出
- 导出 PNG（透明背景）
- 导出 SVG 矢量图
- 导出 JSON 数据文件

### 4.3 本地存储
- 自动保存草稿到 localStorage
- 手动保存到本地文件
- 从文件加载草稿

---

## 5. 数据模型

```typescript
interface FishboneChart {
  id: string;
  title: string;
  data: FishboneData;
}

interface FishboneData {
  head: { text: string };
  bones: Bone[];
}

interface Bone {
  id: string;
  label: string;
  position: 'top' | 'bottom';
  children: SubBone[];
}

interface SubBone {
  id: string;
  text: string;
}
```

---

## 6. 编辑器 UI

```
┌────────────────────────────────────────────┐
│  鱼骨图编辑器              [导出] [保存]    │
├────────────────────────────────────────────┤
│                                            │
│  [工具]           ┌─────────────────────┐  │
│  ├─ 选择          │                     │  │
│  ├─ 主骨(上)      │      Canvas         │  │
│  ├─ 主骨(下)      │      画布           │  │
│  └─ 撤销/重做     │                     │  │
│                                            │
└────────────────────────────────────────────┘
```

---

## 7. 布局算法要点

1. 脊骨水平居中，从左到右延伸（鱼头在右）
2. 主骨以 45° 角从脊骨延伸，上下交替
3. 子骨垂直于主骨方向排列
4. 文字保持水平，不旋转
5. 根据节点数量自动计算画布尺寸

---

## 8. 文件结构

```
fishbone-mvp/
├── src/
│   ├── components/
│   │   ├── Editor.tsx          # 主编辑器
│   │   ├── Canvas.tsx          # Konva 画布
│   │   ├── Toolbar.tsx         # 工具栏
│   │   └── ExportModal.tsx     # 导出选项
│   ├── store/
│   │   └── editorStore.ts      # Zustand 状态
│   ├── lib/
│   │   ├── layout.ts           # 鱼骨图布局算法（核心）
│   │   ├── exporter.ts         # 导出功能
│   │   └── storage.ts          # 本地存储
│   ├── styles/
│   │   └── variables.css       # CSS 变量（色彩、字体、间距）
│   ├── types.ts                # TypeScript 类型
│   └── App.tsx
├── index.html
├── vite.config.ts
├── package.json
└── README.md
```

---

## 9. 开发步骤

1. 初始化项目（Vite + React + TypeScript）
2. 安装依赖 Konva、Zustand
3. 实现数据模型和 Zustand store
4. 实现布局算法（计算节点坐标）
5. 实现 Canvas 渲染（Konva 组件）
6. 实现工具栏和编辑交互
7. 实现导出功能（PNG/SVG/JSON）
8. 实现本地存储（自动保存/加载）
9. 基本样式和 UI 优化
10. 测试和 Bug 修复

---

## 10. 不包含的功能（v1.0 MVP）

- ❌ 用户系统 / 登录
- ❌ 云端存储
- ❌ 分享链接
- ❌ PDF 导出
- ❌ Pro 付费功能
- ❌ 模板库
- ❌ 多页面（仅编辑器）
- ❌ 统计分析
- ❌ 错误监控
- ❌ CI/CD 流水线
