import { rmSync, mkdirSync, copyFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const dist = join(root, 'dist');

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

const pageFlipExternals = ['page-flip', 'page-flip/dist/js/page-flip.module.js'];

const entries = [
  { name: 'index', entry: 'src/index.ts', external: [...pageFlipExternals] },
  { name: 'vue', entry: 'src/vue.ts', external: ['vue', ...pageFlipExternals] },
  { name: 'react', entry: 'src/react.ts', external: ['react', 'react-dom', ...pageFlipExternals] },
  { name: 'element', entry: 'src/element.ts', external: [...pageFlipExternals] },
];

async function buildBundle(
  entry: string,
  outfile: string,
  format: 'esm' | 'cjs' | 'iife',
  external: string[],
  minify = false
) {
  const res = await Bun.build({
    entrypoints: [join(root, entry)],
    outdir: dist,
    naming: outfile,
    format,
    target: 'browser',
    external,
    minify,
  });
  if (!res.success) {
    console.error(`Build failed for ${outfile}:`);
    for (const log of res.logs) console.error(log);
    process.exit(1);
  }
}

for (const item of entries) {
  await buildBundle(item.entry, `${item.name}.js`, 'esm', item.external, false);
  await buildBundle(item.entry, `${item.name}.cjs`, 'cjs', item.external, false);
}

// 浏览器直接通过 <script> 引入的独立 IIFE 包（挂载 window.OpenLeaf，内置 page-flip）
await buildBundle('src/browser.ts', 'openleaf.global.js', 'iife', [], true);

// 样式文件
copyFileSync(join(root, 'src/style.css'), join(dist, 'style.css'));

// 生成 TypeScript .d.ts 类型声明（排除 src/browser.ts）
const localTsc = join(root, 'node_modules/.bin/tsc');
const workspaceTsc = join(root, '../../node_modules/.bin/tsc');
const tscBin = existsSync(localTsc) ? localTsc : existsSync(workspaceTsc) ? workspaceTsc : 'tsc';
const tsc = Bun.spawnSync(
  [tscBin, '-p', 'tsconfig.json', '--emitDeclarationOnly'],
  {
    cwd: root,
    stdout: 'inherit',
    stderr: 'inherit',
  }
);
if (tsc.exitCode !== 0) {
  process.exit(tsc.exitCode);
}

// 移除未对 npm 包导出的 browser.d.ts
rmSync(join(dist, 'browser.d.ts'), { force: true });

console.log('✓ openleaf built to dist/ (ESM + CJS [external page-flip] + Global IIFE + CSS + .d.ts)');
