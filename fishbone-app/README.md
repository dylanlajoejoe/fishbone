# 鱼骨图生成器

在线鱼骨图（因果图 / 石川图）编辑工具，打开即用，无需注册。

## 功能亮点

- 自由编辑主骨（最多 12 根，上下交替）和子骨（每主骨最多 20 个）
- 双击节点直接编辑文字
- 画布缩放（10%~400%）和拖拽平移
- 撤销 / 重做（最多 50 步）
- 导出 PNG / SVG / JSON，支持导入 JSON 恢复编辑
- 数据纯本地存储（localStorage），不上传任何数据到服务器

## 本地开发

```bash
npm install
npm run dev      # 启动开发服务器
npm run build    # 生产构建（输出到 dist/）
npm run preview  # 本地预览生产构建
npm run lint     # ESLint 检查
```

## 部署

本项目是纯前端 SPA，`npm run build` 后生成的 `dist/` 目录可部署到任意静态托管服务：

- **Vercel**：导入仓库，自动部署
- **Netlify**：拖拽 `dist/` 目录上线
- **GitHub Pages**：配合 GitHub Actions 自动部署
- **Nginx / 云 OSS**：将 `dist/` 下文件上传即可

部署时需确保配置 SPA 回退（所有路径指向 `index.html`）。

## 技术栈

React · TypeScript · Vite · Konva.js · Zustand

## 许可

MIT
