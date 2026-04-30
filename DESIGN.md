# 鱼骨图生成器 — 设计文档

**版本**: v1.1（无登录版）  
**日期**: 2026-04-30  
**作者**: 技术团队  

---

## 1. 系统架构总览

### 1.1 架构决策

无需登录意味着 v1.0 **完全不需要后端**。所有数据存储在用户浏览器本地，服务器只负责托管静态文件。这大幅降低了基础设施成本和开发复杂度。

| 版本 | 架构 | 说明 |
|------|------|------|
| v1.0 | 纯前端 SPA | 无后端、无数据库、无用户系统 |
| v1.1 | 前端 + 轻量 API | 增加 PDF 导出服务、分享链接短链服务 |
| v2.0 | 前端 + 完整后端 | 增加协作、云存储（可选登录） |

### 1.2 技术选型

| 层次 | 技术 | 理由 |
|------|------|------|
| 前端框架 | React 18 + TypeScript | 生态成熟、组件化、类型安全 |
| 图形渲染 | Konva.js (Canvas) | 性能优于 SVG DOM，适合复杂交互 |
| 状态管理 | Zustand | 轻量，适合编辑器场景 |
| 样式 | Tailwind CSS | 快速开发，设计一致性 |
| 本地存储 | localStorage + IndexedDB | 草稿自动保存，大文件用 IndexedDB |
| 构建工具 | Vite | 极速 HMR，构建产物小 |
| 部署 | Vercel / Cloudflare Pages | 静态托管，全球 CDN，免费额度够用 |

### 1.3 整体架构图（v1.0）

```
┌─────────────────────────────────────────────────┐
│                   用户浏览器                      │
│                                                  │
│  ┌──────────────────────────────────────────┐   │
│  │         React SPA（纯前端）               │   │
│  │                                          │   │
│  │  Konva Canvas  ←→  Zustand Store         │   │
│  │       ↕                  ↕               │   │
│  │  布局算法引擎      localStorage / IDB     │   │
│  └──────────────────────────────────────────┘   │
│                                                  │
└─────────────────────────────────────────────────┘
         ↕ 静态文件（HTML/JS/CSS）
┌─────────────────────────────────────────────────┐
│         Vercel / Cloudflare Pages CDN            │
│              （无服务器逻辑）                     │
└─────────────────────────────────────────────────┘
```

---

## 2. 前端设计

### 2.1 页面结构

```
/                    首页（Landing Page）
/editor              编辑器（直接可用，无需登录）
/templates           模板选择页
/share/:hash         只读分享页（v1.1，URL 携带压缩数据）
/pricing             Pro 解锁页
```

### 2.2 编辑器布局

```
┌──────────────────────────────────────────────────────────┐
│  Logo  │  文件名（可编辑）  │  打开  保存  导出  Pro解锁  │  ← 顶栏
├────────┼─────────────────────────────────────────────────┤
│        │                                                 │
│  工具  │                                                 │
│  面板  │              Canvas 画布区域                     │
│        │                                                 │
│  左侧  │                                                 │
│  栏    │                                                 │
├────────┴─────────────────────────────────────────────────┤
│  缩放控制  │  快捷键提示（Ctrl+Z 撤销 / Ctrl+S 保存）      │  ← 底栏
└──────────────────────────────────────────────────────────┘
```

**左侧工具面板**:
- 选择工具（默认）
- 添加主骨
- 添加文字标注
- 模板切换

**右侧属性面板**（选中节点时浮出）:
- 文字样式（字体、大小、颜色）
- 节点颜色
- 删除节点

### 2.3 鱼骨图数据模型

```typescript
interface FishboneChart {
  id: string;           // nanoid 生成，本地唯一
  title: string;
  createdAt: string;
  updatedAt: string;
  data: FishboneData;
  style: ChartStyle;
}

interface FishboneData {
  head: HeadNode;          // 鱼头（中心问题）
  bones: BoneGroup[];      // 主骨组
}

interface HeadNode {
  text: string;
  width: number;
  height: number;
}

interface BoneGroup {
  id: string;
  label: string;           // 主骨标签（如"人员"）
  position: 'top' | 'bottom';
  order: number;           // 从鱼头到鱼尾的排列顺序
  children: SubBone[];
}

interface SubBone {
  id: string;
  text: string;
  children?: SubBone[];    // 支持二级子骨
}

interface ChartStyle {
  theme: 'default' | 'blue' | 'green' | 'dark';
  fontFamily: string;
  spineColor: string;
  boneColor: string;
  headColor: string;
}
```

### 2.4 布局算法

鱼骨图布局是核心算法，采用以下策略：

```
1. 确定画布中心线（脊骨）：水平居中，占画布宽度 80%
2. 鱼头位于右端，鱼尾位于左端
3. 主骨按 45° 角从脊骨延伸，上下交替排列
4. 主骨长度 = 基础长度 + 子骨数量 × 间距系数
5. 子骨垂直于主骨方向，等间距排列
6. 文字标签始终保持水平（不随骨骼旋转）
7. 自动计算整体 BoundingBox，居中显示
```

**布局计算伪代码**:
```typescript
function layoutFishbone(data: FishboneData, canvasSize: Size): LayoutResult {
  const spineY = canvasSize.height / 2;
  const spineStartX = canvasSize.width * 0.1;
  const spineEndX = canvasSize.width * 0.85;

  const boneCount = data.bones.length;
  const spacing = (spineEndX - spineStartX) / (boneCount + 1);

  data.bones.forEach((group, i) => {
    const attachX = spineStartX + spacing * (boneCount - i);
    const direction = group.position === 'top' ? -1 : 1;
    const boneLength = BASE_LENGTH + group.children.length * CHILD_SPACING;

    // 主骨终点（45°角）
    const endX = attachX - boneLength * Math.cos(Math.PI / 4);
    const endY = spineY + direction * boneLength * Math.sin(Math.PI / 4);

    // 子骨沿主骨方向等间距排列
    layoutSubBones(group.children, attachX, spineY, endX, endY, direction);
  });
}
```

### 2.5 状态管理设计

```typescript
// Zustand store 结构
interface EditorStore {
  // 图表数据
  chart: FishboneChart;

  // 编辑状态
  selectedNodeId: string | null;
  isDirty: boolean;

  // 历史记录（撤销/重做）
  history: FishboneData[];
  historyIndex: number;

  // 视图状态
  zoom: number;
  panOffset: { x: number; y: number };

  // Actions
  updateNode: (id: string, updates: Partial<BoneGroup | SubBone>) => void;
  addBone: (position: 'top' | 'bottom') => void;
  deleteBone: (id: string) => void;
  addSubBone: (parentId: string) => void;
  undo: () => void;
  redo: () => void;
  setZoom: (zoom: number) => void;
  saveToLocal: () => void;       // 写入 localStorage
  exportToFile: () => void;      // 下载 .fishbone.json
  loadFromFile: (file: File) => void;
}
```

### 2.6 本地存储设计

```typescript
// localStorage key 规范
const STORAGE_KEYS = {
  DRAFTS_INDEX: 'fishbone:drafts:index',   // 草稿列表 [{id, title, updatedAt}]
  DRAFT: (id: string) => `fishbone:draft:${id}`,  // 单个草稿数据
  SETTINGS: 'fishbone:settings',           // 用户偏好（语言、主题）
  PRO_LICENSE: 'fishbone:pro:license',     // Pro License Key（验证后存储）
};

// 自动保存策略
// - 编辑操作触发 → debounce 1000ms → 写入 localStorage
// - 草稿超过 20 个 → 按 updatedAt 排序，提示用户删除最旧的
// - 单个草稿数据超过 2MB → 提示导出为文件
```

---

## 3. 导出设计

### 3.1 PNG / SVG 导出（纯前端）

无需后端，直接在浏览器完成：

```typescript
// PNG 导出
async function exportPNG(stage: Konva.Stage, scale: 1 | 2 | 3): Promise<void> {
  const dataURL = stage.toDataURL({ pixelRatio: scale, mimeType: 'image/png' });
  downloadFile(dataURL, `fishbone-${Date.now()}.png`);
}

// SVG 导出（将图表数据序列化为 SVG 字符串）
async function exportSVG(data: FishboneData, style: ChartStyle): Promise<void> {
  const svgString = renderToSVG(data, style); // 独立 SVG 渲染器
  const blob = new Blob([svgString], { type: 'image/svg+xml' });
  downloadFile(URL.createObjectURL(blob), `fishbone-${Date.now()}.svg`);
}
```

### 3.2 PDF 导出（v1.1，轻量 Serverless）

```
1. 前端将图表 JSON POST 到 /api/export/pdf
2. Vercel Serverless Function 使用 @sparticuz/chromium + puppeteer-core 渲染
3. 返回 PDF 二进制流，前端触发下载
4. 不存储任何用户数据，无状态
```

### 3.3 分享链接（v1.1，无后端）

将图表数据压缩编码到 URL hash，无需服务端存储：

```typescript
import LZString from 'lz-string';

function generateShareURL(chart: FishboneChart): string {
  const json = JSON.stringify(chart.data);
  const compressed = LZString.compressToEncodedURIComponent(json);
  return `${location.origin}/share#${compressed}`;
}

function parseShareURL(hash: string): FishboneData | null {
  try {
    const json = LZString.decompressFromEncodedURIComponent(hash.slice(1));
    return JSON.parse(json);
  } catch {
    return null;
  }
}
```

> 典型鱼骨图数据压缩后约 500–2000 字符，在主流浏览器 URL 长度限制内。

---

## 4. Pro 解锁设计

无账号系统，采用 License Key 买断方案：

```
用户购买（Lemon Squeezy）
  → 支付成功 Webhook → 生成 License Key → 发送邮件
  → 用户在工具内输入 Key
  → 前端 POST /api/license/verify { key, fingerprint }
  → 服务端验证有效性 + 记录激活次数
  → 返回 { valid: true, features: [...] }
  → 前端写入 localStorage，解锁 Pro 功能
```

```typescript
interface ProLicense {
  key: string;
  activatedAt: string;
  features: string[];
  fingerprint: string; // 浏览器指纹，防止 Key 随意传播
}
```

---

## 5. 安全设计

| 安全点 | 措施 |
|--------|------|
| XSS | DOMPurify 净化所有用户输入的文字内容 |
| 输入校验 | Zod schema 校验导入的 .json 文件结构 |
| License 防滥用 | 服务端记录 Key 激活次数，超限拒绝 |
| 速率限制 | 导出 API、License 验证 API 限流（10次/分钟） |
| 依赖安全 | 定期 `npm audit`，CI 集成 Dependabot |
| HTTPS | 全站强制 HTTPS（Vercel 默认开启） |

---

## 6. 性能设计

| 场景 | 优化措施 |
|------|----------|
| 首屏加载 | 代码分割（React.lazy），Vite 构建压缩，CDN 加速 |
| 画布渲染 | Konva 离屏 Canvas，节点变更局部重绘 |
| 大图表（100+ 节点） | 视口裁剪，只渲染可见区域 |
| 本地存储读写 | debounce 1s 写入，避免频繁 IO |
| 图片导出 | Web Worker 处理，避免阻塞主线程 |

---

## 7. 目录结构

```
fishbone-app/
├── src/
│   ├── components/
│   │   ├── Editor/
│   │   │   ├── Canvas.tsx          # Konva 画布主组件
│   │   │   ├── Toolbar.tsx         # 左侧工具栏
│   │   │   ├── PropertyPanel.tsx   # 右侧属性面板
│   │   │   ├── ExportModal.tsx     # 导出弹窗
│   │   │   └── TemplateModal.tsx   # 模板选择弹窗
│   │   ├── Landing/
│   │   │   └── index.tsx           # 首页
│   │   └── Share/
│   │       └── index.tsx           # 只读分享页
│   ├── hooks/
│   │   ├── useEditor.ts
│   │   ├── useHistory.ts
│   │   ├── useExport.ts
│   │   └── useLocalStorage.ts
│   ├── store/
│   │   └── editorStore.ts
│   ├── lib/
│   │   ├── layout.ts               # 鱼骨图布局算法（核心）
│   │   ├── renderer.ts             # Konva 渲染逻辑
│   │   ├── exporter.ts             # PNG/SVG 导出
│   │   ├── share.ts                # 分享链接编解码
│   │   └── templates.ts            # 内置模板数据
│   ├── types/
│   │   └── fishbone.ts
│   └── pages/
│       ├── index.tsx
│       ├── editor.tsx
│       ├── share.tsx
│       └── pricing.tsx
├── api/                            # Vercel Serverless Functions（v1.1+）
│   ├── export/pdf.ts               # PDF 导出
│   └── license/verify.ts           # License 验证
├── public/
│   ├── templates/                  # 模板预览图
│   └── og-image.png
├── index.html
├── vite.config.ts
├── tailwind.config.ts
└── package.json
```

---

## 8. 上线准备清单

### 8.1 技术基础设施（v1.0 极简）

- [ ] **域名**: 注册域名，完成 ICP 备案（国内上线必须，预留 20 个工作日，最先启动）
- [ ] **托管平台**: 注册 Vercel 账号，绑定域名，配置自动部署
- [ ] **SSL 证书**: Vercel 自动签发，无需手动操作
- [ ] **监控**: 接入 Vercel Analytics（免费）+ Sentry（错误监控）

> v1.0 无需购买服务器、数据库、Redis，基础设施成本接近零。

### 8.2 CI/CD 流水线

- [ ] **代码仓库**: GitHub 私有仓库
- [ ] **自动部署**: push 到 main → Vercel 自动构建部署
- [ ] **预览环境**: PR 自动生成预览链接
- [ ] **自动化测试**: GitHub Actions 触发单元测试 + Playwright E2E
- [ ] **回滚**: Vercel 控制台一键回滚任意历史版本

### 8.3 安全合规

- [ ] **ICP 备案**: 最先启动，预留 20 个工作日
- [ ] **隐私政策**: 说明数据仅存于本地浏览器，不上传服务器
- [ ] **用户协议**: 服务条款、知识产权声明
- [ ] **依赖审计**: `npm audit` + Dependabot 自动检测

### 8.4 支付接入（Pro 买断）

- [ ] **支付平台**: Lemon Squeezy（适合独立开发者，支持支付宝/微信）
- [ ] **License 生成**: 支付 Webhook → 自动生成 Key → 发送邮件
- [ ] **License 验证 API**: 部署到 Vercel Serverless Function
- [ ] **沙箱测试**: 支付全流程测试模式验证

### 8.5 数据与分析

- [ ] **埋点**: PostHog 或 Umami（核心事件：创建、导出、Pro 解锁）
- [ ] **错误监控**: Sentry（免费额度够用）
- [ ] **性能监控**: Web Vitals 上报
- [ ] **SEO**: sitemap.xml、robots.txt、Open Graph 标签

### 8.6 产品质量

- [ ] **单元测试**: 布局算法、数据模型、存储逻辑覆盖率 ≥ 80%
- [ ] **E2E 测试**: Playwright 覆盖创建→编辑→导出→保存→加载
- [ ] **跨浏览器**: Chrome、Firefox、Safari、Edge 手动验证
- [ ] **Lighthouse**: Performance ≥ 90

### 8.7 内容准备

- [ ] **首页文案**: 强调「零注册、即开即用」价值主张
- [ ] **5 套内置模板**: 数据完整，预览图已生成
- [ ] **帮助文档**: 创建、导出、保存/加载文件、Pro 激活
- [ ] **OG 图片**: 1200×630px，用于社交分享预览
- [ ] **演示视频**: 30 秒操作演示

### 8.8 上线发布流程

```
上线前 1 周
├── 全量功能回归测试
├── Lighthouse 评分达标
├── 隐私政策、用户协议页面上线
├── 支付沙箱测试通过
└── 准备推广素材

上线当天
├── 切换 Vercel 生产域名
├── 验证核心功能（创建、导出、保存、加载）
├── 真实小额支付测试
├── 确认 Sentry 监控正常
└── 发布公告（Product Hunt、即刻、少数派、V2EX）

上线后 48 小时
├── 持续监控 Sentry 错误日志
├── 关注用户反馈
└── 准备热修复（Vercel 支持秒级部署）
```

### 8.9 推广准备

- [ ] **Product Hunt**: 准备素材，选择周二/周三发布
- [ ] **即刻 / 少数派 / V2EX**: 发布「零注册鱼骨图工具」介绍文章
- [ ] **工具导航站**: 提交到 toolify.ai、独立开发者导航等
- [ ] **SEO 关键词**: 「鱼骨图在线制作」「因果图模板」「Ishikawa diagram online free」
- [ ] **Google Search Console**: 提交 sitemap

---

## 9. 里程碑与人力估算

### 9.1 最小团队配置

| 角色 | 人数 | 职责 |
|------|------|------|
| 全栈工程师 | 1 | 前端开发、Serverless API、部署 |
| UI/UX 设计师 | 1（兼职可） | 界面设计、图标、模板预览图 |
| 产品经理 | 1（创始人兼） | 需求、运营、推广 |

### 9.2 开发工时估算（单人全栈）

| 模块 | 估算工时 |
|------|----------|
| 项目脚手架 + CI/CD（Vite + Vercel） | 1 天 |
| 鱼骨图渲染引擎 + 布局算法 | 10 天 |
| 编辑器交互（拖拽、编辑、撤销） | 8 天 |
| 导出功能（PNG/SVG） | 2 天 |
| 本地存储（自动保存、文件导入导出） | 2 天 |
| 模板库（5 套） | 2 天 |
| 首页 + 定价页 | 3 天 |
| Pro License 验证（Serverless） | 2 天 |
| 支付接入（Lemon Squeezy） | 2 天 |
| 测试 + Bug 修复 | 4 天 |
| 上线部署 + ICP 备案跟进 | 2 天 |
| **合计** | **~38 天（约 8 周）** |

> 相比有登录版节省约 13 天（去掉用户系统、云端存储、认证逻辑）。ICP 备案时间不计入开发周期，需提前申请。
