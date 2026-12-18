# OpenLeaf (`openleaf`)

《计算机组成与结构 第5版》交互式仿真翻页电子书项目，采用**三层解耦架构**：

1. **独立翻书组件库（`packages/flipbook/`）**：基于 Bun 构建的仿真翻页书组件库，内置软封面卷曲翻页（含封面/封底拖动合上时的实时裁切修复）、合上自动居中、封面卷角提示，开箱支持原生 JS / Vue 3 / React / Web Components，与业务完全解耦。
2. **纯 Go PDF 解析与渲染后端（`backend/`）**：零第三方依赖的纯 Go PDF 解析器，自动扫描 `assets/` 下的 PDF，按需解析页面树、书签目录（Outlines）与每页图像，提供按页图片流与懒加载缩略图 HTTP API，并自动托管前端构建产物。
3. **Vue 3 前端阅读与 3D 交互应用（`frontend/`）**：直接消费独立构建的 `packages/flipbook/dist/vue.js` 组件，围绕 **Vue 3 + TypeScript + Three.js + TresJS + GSAP** 技术栈构建计算机组成原理电子书翻页与 3D 可视化交互体验。

## 技术栈

| 层级 | 技术栈 | 说明 |
| :--- | :--- | :--- |
| **前端应用（`frontend/`）** | **Vue 3 + TypeScript + Vite + Three.js + TresJS + GSAP** | Vue 3 `<script setup lang="ts">` 组合式开发；Three.js + TresJS 承担 3D 场景/硬件结构可视化渲染；GSAP 承担丝滑镜头与过渡动效；直接复用 `openleaf/vue` 翻书组件 |
| **翻书组件库（`packages/flipbook/`）** | **TypeScript + Bun + page-flip** | 独立构建 ESM / CJS / IIFE / CSS / `.d.ts`，不耦合具体业务 |
| **后端服务（`backend/`）** | **Go（标准库，零外部依赖）** | `io.ReaderAt` 按需解析 `xref` / 交叉引用流 / `/Pages` / `/Outlines` / `/DCTDecode` / `/FlateDecode`，内置缩略图 LRU 缓存 |

> 当前状态说明：`frontend/` 已完成 **Vue 3 + TypeScript + Vite** 基础阅读框架（342 页滑动窗口按需加载、335 条 PDF 书签目录搜索、缩略图懒加载、书脊阴影、全屏与页码跳转），**Three.js + TresJS + GSAP** 纳入前端统一技术栈规划，用于后续 3D 场景与动效增强。

## 项目结构

```text
openleaf/
├── frontend/                 # 前端应用（Vue 3 + TypeScript + Vite + Three.js + TresJS + GSAP）
│   ├── vite.config.ts        # 引用 ../packages/flipbook/dist/*，代理 /api
│   └── src/
│       ├── App.vue
│       ├── assets/           # 静态资源（main.css / wall-bookshelf.png / splash-bg.jpg / pages-depth.png）
│       ├── composables/      # usePdfBook / useFullscreen
│       └── components/       # BookshelfView / TurnCoverTransition / TopBar / PdfBookStage / OutlineDrawer / ThumbnailBar / BookToolbar
├── backend/                  # 后端服务（纯 Go PDF 解析器与 HTTP API）
│   ├── pdf/                  # PDF 词法、xref、页面树、书签、图像提取与缩放
│   └── cmd/server/           # HTTP 服务（/api/pdf/* + 自动托管 frontend/dist）
├── packages/
│   └── flipbook/             # 独立翻书组件库 openleaf（不耦合 PDF 业务）
│       ├── src/              # FlipBook 核心控制器 + softCover 补丁 + 多框架适配器
│       ├── dist/             # 构建产物（vue.js / openleaf.global.js / style.css / .d.ts）
│       ├── tests/            # 组件库单元测试（Bun + jsdom）
│       ├── scripts/          # 组件库构建与演示脚本（build.ts / serve.ts）
│       └── demo/             # 组件库原生 HTML 独立演示（index.html / css / js）
├── assets/                   # 书籍 PDF 资源目录（《计算机组成与结构 第5版》.pdf）
├── scripts/                  # 仓库级启动与测试脚本（start.ts / e2e-browser.ts）
├── docs/                     # 架构与设计文档（ARCHITECTURE.md）
├── package.json              # 根工作区统一命令入口
├── README.md
└── AGENTS.md                 # 协作与工程约束（含文档强制同步规范）
```

## 快速开始

### 1. 一键同时启动前后端（推荐开发方式）

```bash
bun run start
```

- 自动检测并安装工作区依赖，每次启动都会清理旧的 `packages/flipbook/dist/`、`frontend/dist/` 与 Vite 缓存后重新打包，避免拉取代码后命中旧产物
- 启动 Go PDF 解析后端（`http://localhost:3000`）与 Vue 3 前端热更新服务（`http://localhost:5173`，自动代理 `/api`）
- 按 `Ctrl+C` 可同时优雅关闭前后端服务

### 2. 生产单端口模式（Go 直接托管 `frontend/dist`）

```bash
bun run frontend:build
bun run backend:serve
# 浏览器访问 http://localhost:3000
```

### 3. 常用脚本

```bash
# 一键启动前后端
bun run start               # 同时启动 Go 后端 (:3000) + Vue 3 前端 (:5173)

# 独立翻书组件库
bun run build               # 构建 ESM / CJS / IIFE / CSS / .d.ts 到 packages/flipbook/dist/
bun run typecheck           # 组件库 TypeScript 检查
bun test                    # 运行组件库单元测试
bun run serve               # 启动组件库原生静态演示 http://localhost:3000

# Go 后端服务
bun run backend:serve       # 启动 Go PDF 后端服务
bun run backend:test        # 运行 Go 解析器与 HTTP 接口测试

# Vue 3 前端应用
bun run frontend:install    # 安装 frontend/ 依赖
bun run frontend:dev        # 启动 Vite 热更新开发服务器
bun run frontend:build      # 构建前端产物到 frontend/dist
bun run frontend:typecheck  # 运行 vue-tsc 类型检查

# 端到端浏览器自动化测试（无头 Chrome + Go 后端 + Vue 3 前端）
bun run e2e
```

## Go PDF HTTP API

| 接口 | 说明 |
| :--- | :--- |
| `GET /api/pdf/meta` | 返回 PDF 标题、文件名、总页数、默认页面宽高、`pages[]` 与 `outlines[]` 书签目录 |
| `GET /api/pdf/page/{n}` | 返回第 `n` 页（1-based）图像（支持 `ETag` / `304 Not Modified`） |
| `GET /api/pdf/page/{n}?w=120` | 返回等比缩放缩略图（内置 256 项内存 LRU 缓存） |

## 独立组件库特性（`openleaf`）

- **软封面卷曲与合书裁切修复**：修复 `page-flip` 在 `showCover` 模式下封面硬纸板整片旋转的问题，并在拖动合上软封面/封底时通过 `clip-path` 实时裁切原位置残留内页。
- **自动居中**：封面/封底合上时居中显示，翻开时与翻页动画同步平滑过渡到双页居中。
- **Turn.js 级翻页灵敏度与悬停抬角**：内置 `flipThreshold`（拖拽过单页 30% 即翻页）、`clickTolerance`（点击防抖）、`380ms` 缓慢悬停抬角与 `300ms` 缓慢回落（硬壳封面支持外侧边缘与四角微抬，软页支持四角卷起），以及横/纵向滚轮翻页。
- **实体精装书壳与缩放阅读**：支持 `bookShell: true` 开箱渲染精装书壳外沿、灰布书脊与随页码动态变化的左右纸页厚度层，并提供 `zoomIn / zoomOut / toggleZoom / setZoom / getView / hasNext / hasPrev` 完整控制 API。
- **跨设备一致的翻书动效**：默认在系统开启 `prefers-reduced-motion: reduce`（如 Windows 关闭系统动画效果 / 远程桌面）时仍保持完整翻书动画，支持通过 `respectReducedMotion: true` 按需开启减弱动画模式。
- **框架 DOM 安全销毁**：使用独立内部宿主节点隔离 `page-flip`，避免 Vue / React 卸载时的 DOM 移除报错。

### 在 Vue 3 中使用独立组件

```vue
<script setup lang="ts">
import { FlipBook } from 'openleaf/vue';
import 'openleaf/style.css';
</script>

<template>
  <FlipBook show-cover soft-cover auto-center fit-to-container peel-corner keyboard wheel>
    <div class="ol-page">封面</div>
    <div class="ol-page">第 2 页</div>
    <div class="ol-page">第 3 页</div>
    <div class="ol-page">封底</div>
  </FlipBook>
</template>
```

## 文档维护规范

本项目要求**每次代码、依赖、接口或架构变更后，必须同步更新项目文档**（`README.md`、`docs/ARCHITECTURE.md`、`AGENTS.md`），保持文档与代码实时一致。详见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) 与 [AGENTS.md](AGENTS.md)。
