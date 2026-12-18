# 项目工程与协作规范（AGENTS.md）

本文件定义了在 OpenLeaf 仓库中开发与维护时必须严格遵守的架构边界、技术栈规范与文档同步要求。

## 1. 文档强制同步规范（铁律）

- **每一次代码、依赖、接口、目录或架构变更，都必须同步更新项目文档**，确保所有 `.md` 文档始终处于最新状态，不允许文档滞后于代码。
- 每次提交/完成任务前，必须核对并按需更新以下文档：
  - `README.md`：项目简介、技术栈、目录结构、启动命令、API 概览
  - `docs/ARCHITECTURE.md`：三层架构、技术栈状态、前端模块边界、API 契约与工程不变量
  - `AGENTS.md`：工程约束、开发规范与验证命令

## 2. 架构边界约束

1. **翻书组件库独立（`packages/flipbook/`）**：
   - `openleaf` 是独立的翻书组件 JS 库，**禁止**在 `packages/flipbook/`（`src/`、`demo/`）中耦合《计算机组成与结构》PDF 业务逻辑。
   - 仅当修复翻书库本身 Bug 或增强通用组件能力时才修改 `packages/flipbook/src/`，修改后必须重新执行 `bun run build`、`bun run typecheck` 和 `bun test`。
2. **Go 后端服务（`backend/`）**：
   - 保持纯 Go 标准库实现（无 CGO、无外部重量级依赖），默认读取 `assets/` 下的 PDF，修改后必须通过 `go test ./...` 与 `go vet ./...`。
3. **前端应用（`frontend/`）**：
   - 直接消费独立构建产物 `openleaf/vue`（`../packages/flipbook/dist/vue.js`）和 `openleaf/style.css`（`../packages/flipbook/dist/style.css`）。
   - 修改后必须通过 `bun run frontend:typecheck`（`vue-tsc --noEmit`）与 `bun run frontend:build`。

## 3. 前端技术栈规范（`frontend/`）

本项目前端统一采用以下技术栈：

- **Vue 3**（Composition API + `<script setup lang="ts">`，SFC 顺序固定为 `<script>` → `<template>` → `<style scoped>`）
- **TypeScript**（严格模式，显式类型化 `defineProps` / `defineEmits`）
- **Three.js**（WebGL 3D 渲染）
- **TresJS**（Vue 3 声明式 Three.js 渲染层）
- **GSAP**（镜头、场景与 UI 动效编排）
- **Vite**（开发代理 `/api` 到 Go 服务 `:3000`，构建输出到 `frontend/dist`）

### Vue 3 编码约定

- 原始类型与外部实例优先使用 `shallowRef()`；派生数据使用 `computed()`；模板中禁止执行过滤/排序。
- 使用 `useTemplateRef()` 获取模板引用；列表渲染必须提供稳定 `:key`，避免同一元素混用 `v-if` 与 `v-for`。
- 样式使用 `<style scoped>` 与类选择器，保持与 `openleaf` 样式隔离。

## 4. 变更前后的标准验证命令

```bash
# 1. 独立翻书组件库
bun run build
bun run typecheck
bun test

# 2. Go 后端服务
bun run backend:test

# 3. Vue 3 前端应用
bun run frontend:typecheck
bun run frontend:build

# 4. 真实无头 Chrome 端到端自动化测试
bun run e2e
```

## 5. Git 双远程推送规范（GitHub + Gitee）

本仓库同时配置了 GitHub（`origin`）与 Gitee（`gitee`）两个远程仓库，注意**默认分支名不同**：

- **GitHub（`origin`）**：默认分支为 `main`
- **Gitee（`gitee`）**：默认分支（`HEAD`）为 `master`

推送代码时必须注意分支映射，避免只推到 Gitee 的 `main` 而导致 `master` 滞后：

```bash
# 推送到 GitHub
git push origin main

# 推送到 Gitee（默认分支为 master，必要时同步更新 main）
git push gitee main:master
git push gitee main
```
