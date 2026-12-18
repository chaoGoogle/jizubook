# 项目架构文档（ARCHITECTURE）

> 本文档随代码演进持续同步更新。任何架构、技术栈、接口或模块职责变更都必须同步反映在本文件中。

## 1. 总体架构

本项目采用**三层解耦架构**，确保翻书核心组件可独立复用、PDF 解析高效可控、前端阅读与 3D 交互体验清晰扩展：

```mermaid
flowchart LR
  subgraph Client["前端应用层 (frontend/)"]
    Vue["Vue 3 + TypeScript + Vite"]
    Three["Three.js + TresJS (3D 场景/硬件可视化)"]
    GSAP["GSAP (镜头与过渡动效)"]
    Lib["独立组件库 packages/flipbook (dist/vue.js)"]
    Vue --> Lib
    Vue --> Three
    Vue --> GSAP
  end

  subgraph Backend["后端服务层 (backend/)"]
    HTTP["Go net/http 服务"]
    Parser["纯 Go PDF 解析引擎 (pdf/)"]
    Cache["缩略图 LRU 缓存"]
    HTTP --> Parser
    HTTP --> Cache
  end

  PDF["assets/《计算机组成与结构 第5版》.pdf"] --> Parser
  Client -- "GET /api/pdf/meta & /api/pdf/page/{n}" --> HTTP
```

## 2. 技术栈清单

### 2.1 前端应用层（`frontend/`）

| 技术 | 职责 | 当前状态 |
| :--- | :--- | :--- |
| **Vue 3** (`^3.5`) | 组合式 API（`<script setup lang="ts">`）、页面编排与响应式状态管理 | 已接入 |
| **TypeScript** (`^6.0`) | 全量静态类型约束（`vue-tsc --noEmit`） | 已接入 |
| **Vite** (`^8.4`) | 开发热更新、`/api` 反向代理与生产构建（输出 `frontend/dist`） | 已接入 |
| **Three.js** | 底层 WebGL 3D 渲染引擎（用于计算机组成原理 3D 硬件模型与空间场景） | 规划纳入技术栈（待安装与集成） |
| **TresJS** | Vue 3 声明式 Three.js 组件层（将 3D 场景与 Vue 响应式状态无缝绑定） | 规划纳入技术栈（待安装与集成） |
| **GSAP** | 高性能时间轴与缓动动画库（用于 3D 相机运镜、UI 过渡与交互动效编排） | 规划纳入技术栈（待安装与集成） |
| **openleaf/vue** | 引用独立构建产物 `../packages/flipbook/dist/vue.js` 与 `style.css`，保持翻书动效原汁原味 | 已接入 |

### 2.2 独立翻书组件库（`packages/flipbook/`）

- **构建工具**：Bun (`packages/flipbook/scripts/build.ts`)
- **核心引擎**：`page-flip` + `FlipBook` 封装（`src/core/FlipBook.ts`）+ `softCover` 补丁（`src/core/softCover.ts`）+ `sensitivity` 灵敏度与悬停抬角补丁（`src/core/sensitivity.ts`）+ `bookShell` 实体精装书壳与动态页厚层（`src/core/bookShell.ts`），并提供 `setZoom / zoomIn / zoomOut / toggleZoom / getView / hasNext / hasPrev` 等 Turn.js 对齐 API
- **多框架适配**：原生 JS、Vue 3、React、Web Components，附带 `demo/` 原生静态演示页
- **核心约束**：**不耦合 PDF 业务与 `frontend/` 应用逻辑**，作为独立组件库演进与发布。

### 2.3 Go PDF 解析后端（`backend/`）

- **运行环境**：Go 标准库（零第三方依赖、零 CGO）
- **核心模块**：
  - `pdf/types.go`：PDF 对象模型与导出元数据结构（`DocumentMeta`、`PageMeta`、`OutlineItem`、`PageImage`）
  - `pdf/lexer.go`：PDF 词法与对象解析器
  - `pdf/xref.go`：支持传统 `xref` 表、`/Prev` 链与 PDF 1.5+ 交叉引用流（`/XRef`）
  - `pdf/document.go`：基于 `io.ReaderAt` 的并发安全按需读取、页面树遍历与 `/Outlines` 书签解析
  - `pdf/image.go`：`/DCTDecode` JPEG 零重编码直出、`/FlateDecode`（含 PNG Predictor）解码、旋转与纯 Go 双线性缩放
  - `cmd/server/main.go`：HTTP API 与静态资源托管（自动优先托管 `frontend/dist`）

## 3. 前端模块边界（`frontend/src/`）

| 文件 | 职责与状态归属 |
| :--- | :--- |
| `App.vue` | 根级编排：协调书架/打开/阅读/收起状态机（Turn.js 风格飞入飞出过渡）、加载/错误状态、当前页码、目录抽屉与缩略图开关、全屏同步 |
| `composables/usePdfBook.ts` | 请求 `/api/pdf/meta`（带 `AbortController` 清理），推导适配的 `pageWidth` / `pageHeight` |
| `composables/useFullscreen.ts` | 管理 `fullscreenchange` 事件监听与卸载清理 |
| `components/BookshelfView.vue` | 书架首页视图：复刻 Turn.js 木质双层书架（`assets/wall-bookshelf.png`）、书籍悬停抬起微缩与打开/收起退场动画 |
| `components/TurnCoverTransition.vue` | 复刻 Turn.js 3D 硬壳封面开合过渡层（`perspective: 2000px` + `rotateY(0deg ↔ -180deg)` + `translate/scale`），与书架缩放飞入/飞出完全同步，过渡结束后无缝交由 `PdfBookStage` 接管交互 |
| `components/TopBar.vue` | 顶栏展示书名、页数、目录入口、快捷键提示与「返回书架」按钮 |
| `components/PdfBookStage.vue` | 封装独立 `openleaf/vue` `<FlipBook>`（封面/封底采用参考模板硬壳翻合 `:soft-cover="false"`，内页保持软纸卷曲翻页），支持 Turn.js 风格精装书壳外框与随页码动态变化的左右书页厚度层（`pages-depth.png`），使用键级 `reactive(new Set())` 维护当前页前后滑动窗口按需加载，内置内页书脊中缝纸张弯曲阴影与封面装订压痕效果，暴露 `first/prev/next/last/goTo/turnTo/updateLayout/getSpreadRect` |
| `components/OutlineDrawer.vue` | 侧边书签目录抽屉，使用 `computed` 实现关键字与页码过滤 |
| `components/ThumbnailBar.vue` | 底部缩略图条，使用 `IntersectionObserver` 按可视区域懒加载 `?w=120` 缩略图 |
| `components/BookToolbar.vue` | 底部悬浮控制栏（首/上/页码直达输入/下/末/目录/缩略图/全屏） |

## 4. API 契约

### `GET /api/pdf/meta`

返回 JSON：

```json
{
  "title": "《计算机组成与结构 第5版》",
  "filename": "《计算机组成与结构 第5版》.pdf",
  "pageCount": 342,
  "defaultWidth": 502.8661,
  "defaultHeight": 728.1483,
  "outlines": [{ "title": "封面", "page": 0, "level": 0 }],
  "pages": [{ "index": 0, "page": 1, "width": 502.8661, "height": 728.1483, "rotate": 0 }]
}
```

### `GET /api/pdf/page/{n}`

- `n`：1-based 页码（`1 .. pageCount`），越界返回 `400 Bad Request`。
- 可选参数 `?w=<32..2400>`：返回按宽度等比缩放的 JPEG（命中服务端 LRU 缓存）。
- 响应头包含 `ETag` 与 `Cache-Control: public, max-age=86400`，支持 `If-None-Match` 返回 `304 Not Modified`。

## 5. 关键工程不变量

1. **翻书动画零退化**：任何业务接入不得破坏 `openleaf` 的软封面卷曲、合书裁切、自动居中、卷角提示与翻页物理手感；`openleaf` 默认不因系统 `prefers-reduced-motion: reduce` 将翻页时长压缩为 `1ms`（按需通过 `respectReducedMotion: true` 开启）；前端页面节点（如 `.pdf-page`）禁止在 scoped CSS 中声明 `position: relative`，避免权重高于 `page-flip` 的 `.stf__item { position: absolute }` 导致翻页时 `bottomPage` 错位到书本下方。
2. **大页数性能**：342 页 PDF 必须按滑动窗口按需加载图片，缩略图必须使用 `IntersectionObserver` 懒加载。
3. **文档与代码同步**：每次变更必须同步更新 `README.md`、`docs/ARCHITECTURE.md` 与 `AGENTS.md`。
4. **启动洁净构建**：`bun run start`（`scripts/start.ts`）与 `frontend:dev` / `frontend:build` 在启动或打包前都会清理并重建最新 `dist/`，避免跨机器拉取或版本切换时加载旧构建产物或 Vite 缓存。
