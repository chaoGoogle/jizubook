# jizubook

基于 Bun 构建的仿真翻页书 JS 库，内置软封面卷曲翻页、合上自动居中、封面卷角提示，开箱支持 **原生 JS / Vue 3 / React / Web Components（Svelte、Angular 等通用）**。

## 特性与已修复问题

- **软封面卷曲**：修复 `page-flip` 在 `showCover` 模式下强制把封面/封底变成硬纸板整片旋转的问题，支持从页角柔和卷起。
- **自动居中**：封面/封底合上时居中显示，翻开时与翻页动画同步平滑过渡到双页居中；拖拽取消弹回、窗口缩放、横竖屏切换均自动对齐。
- **封面卷角提示**：停留在封面时右下角自动卷起一角，支持自定义延迟或关闭，并在翻页/销毁时安全清理定时器。
- **框架 DOM 安全销毁**：使用独立内部宿主节点隔离 `page-flip`，销毁时不再删除用户容器，并将 HTML 页面节点还原回原父节点，彻底避免 Vue / React StrictMode 卸载时的 `NotFoundError: removeChild` 报错。
- **图片电子书模式**：传入 `images: string[]` 即可生成翻页图册，无 Canvas 跨域污染，且支持 `updatePages()` 动态更新。

## 开发与构建（Bun）

```bash
bun install
bun run build      # 构建 ESM / CJS / 浏览器 IIFE / CSS / .d.ts 到 dist/
bun test           # 运行核心与 Vue / React / Web Component 测试
bun run typecheck  # TypeScript 类型检查
bun run serve      # 启动本地演示服务 http://localhost:3000
```

## 使用方式

### 1. 原生 JS / TypeScript

```ts
import { FlipBook } from 'jizubook';
import 'jizubook/style.css';

const book = new FlipBook('#book', {
  width: 480,
  height: 640,
  softCover: true,
  autoCenter: true,
  peelCorner: true,
  keyboard: true,
  wheel: true,
  hashSync: true,
  // 也可直接传图片数组：
  // images: ['/pages/1.jpg', '/pages/2.jpg', '/pages/3.jpg', '/pages/4.jpg'],
});

book.on('flip', ({ page, pageCount }) => {
  console.log(`当前第 ${page + 1} / ${pageCount} 页`);
});

// 翻页控制
book.next();
book.prev();
book.flip(3);
book.destroy();
```

### 2. 浏览器直接引入（无需打包）

```html
<link rel="stylesheet" href="dist/style.css" />
<script src="dist/jizubook.global.js"></script>
<script>
  const book = new JizuBook.FlipBook('#book', { keyboard: true });
</script>
```

### 3. Vue 3

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { FlipBook } from 'jizubook/vue';
import 'jizubook/style.css';

const page = ref(0);
const bookRef = ref();
const images = ['/p1.jpg', '/p2.jpg', '/p3.jpg', '/p4.jpg'];
</script>

<template>
  <FlipBook ref="bookRef" v-model="page" :images="images" keyboard wheel />
  <button @click="bookRef?.prev()">上一页</button>
  <button @click="bookRef?.next()">下一页</button>
</template>
```

### 4. React (17 / 18 / 19)

```tsx
import { useRef, useState } from 'react';
import { FlipBook, type ReactFlipBookRef } from 'jizubook/react';
import 'jizubook/style.css';

export function App() {
  const ref = useRef<ReactFlipBookRef>(null);
  const [page, setPage] = useState(0);

  return (
    <>
      <FlipBook
        ref={ref}
        page={page}
        images={['/p1.jpg', '/p2.jpg', '/p3.jpg', '/p4.jpg']}
        keyboard
        onFlip={({ page }) => setPage(page)}
      />
      <button onClick={() => ref.current?.prev()}>上一页</button>
      <button onClick={() => ref.current?.next()}>下一页</button>
    </>
  );
}
```

### 5. Web Component（Svelte / Angular / Astro / 原生 HTML）

```ts
import { defineFlipBookElement } from 'jizubook/element';
import 'jizubook/style.css';
defineFlipBookElement();
```

```html
<jizu-book width="480" height="640" keyboard wheel>
  <div class="jb-page">封面</div>
  <div class="jb-page">第 2 页</div>
  <div class="jb-page">第 3 页</div>
  <div class="jb-page">封底</div>
</jizu-book>
```
