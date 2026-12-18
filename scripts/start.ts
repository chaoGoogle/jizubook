/**
 * 一键启动前后端开发服务：
 * 1. 自动检查工作区依赖
 * 2. 清理旧的组件库产物、前端 dist 与 Vite 缓存，并重新打包组件库与前端
 * 3. 启动 Go PDF 解析后端 (默认 :3000)
 * 4. 等待后端就绪后启动 Vue 3 Vite 前端热更新服务 (默认 :5173，代理 /api -> :3000)
 * 5. 捕获 Ctrl+C / SIGTERM 并同时优雅关闭前后端进程
 */
import { existsSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(process.cwd());
const BACKEND_PORT = Number(process.env.BACKEND_PORT || process.env.PORT || 3000);
const FRONTEND_PORT = Number(process.env.FRONTEND_PORT || 5173);

async function pipePrefixed(
  stream: ReadableStream<Uint8Array> | null | undefined,
  prefix: string,
  target: NodeJS.WriteStream
) {
  if (!stream) return;
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split(/\r?\n/);
      buf = lines.pop() ?? '';
      for (const line of lines) {
        if (line.length > 0) target.write(`${prefix} ${line}\n`);
      }
    }
    if (buf.length > 0) target.write(`${prefix} ${buf}\n`);
  } catch {
    // stream closed on shutdown
  }
}

async function waitForBackend(url: string, timeoutMs = 20000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await Bun.sleep(250);
  }
  throw new Error(`后端启动超时：无法连接 ${url}`);
}

function runSync(cmd: string[], cwd = ROOT) {
  const res = Bun.spawnSync(cmd, { cwd, stdout: 'inherit', stderr: 'inherit' });
  if (res.exitCode !== 0) {
    process.exit(res.exitCode || 1);
  }
}

function killTree(proc: ReturnType<typeof Bun.spawn> | null | undefined) {
  if (!proc) return;
  try {
    if (process.platform === 'win32' && proc.pid) {
      Bun.spawnSync(['taskkill', '/PID', String(proc.pid), '/T', '/F'], {
        stdout: 'ignore',
        stderr: 'ignore',
      });
    } else {
      proc.kill();
    }
  } catch {
    // ignore
  }
}

function cleanDir(relativePath: string) {
  const fullPath = resolve(ROOT, relativePath);
  if (existsSync(fullPath)) {
    rmSync(fullPath, { recursive: true, force: true });
  }
}

function hasWorkspaceDeps(): boolean {
  const hasVite =
    existsSync(resolve(ROOT, 'node_modules/vite')) ||
    existsSync(resolve(ROOT, 'frontend/node_modules/vite'));
  const hasPageFlip =
    existsSync(resolve(ROOT, 'node_modules/page-flip')) ||
    existsSync(resolve(ROOT, 'packages/flipbook/node_modules/page-flip')) ||
    existsSync(resolve(ROOT, 'frontend/node_modules/page-flip'));
  return hasVite && hasPageFlip;
}

async function main() {
  if (!hasWorkspaceDeps()) {
    console.log('[start] 未检测到完整工作区依赖，正在执行 bun install ...');
    runSync(['bun', 'install']);
  }

  console.log('[start] 正在清理旧的 dist 产物与 Vite 缓存...');
  cleanDir('packages/flipbook/dist');
  cleanDir('frontend/dist');
  cleanDir('frontend/node_modules/.vite');
  cleanDir('node_modules/.vite');

  console.log('[start] 正在重新构建独立翻书组件库 (packages/flipbook/dist)...');
  runSync(['bun', 'run', 'lib:build']);

  console.log('[start] 正在重新构建 Vue 3 前端产物 (frontend/dist)...');
  runSync(['bun', 'run', '--cwd', 'frontend', 'build']);

  console.log(`[start] 正在启动 Go 后端 (:${BACKEND_PORT})...`);
  const backend = Bun.spawn(
    ['go', 'run', '-C', resolve(ROOT, 'backend'), './cmd/server', '-root', '..', '-addr', `:${BACKEND_PORT}`],
    { cwd: ROOT, stdout: 'pipe', stderr: 'pipe' }
  );
  void pipePrefixed(backend.stdout, '[backend]', process.stdout);
  void pipePrefixed(backend.stderr, '[backend]', process.stderr);

  let frontend: ReturnType<typeof Bun.spawn> | null = null;
  let shuttingDown = false;

  const shutdown = (code = 0) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log('\n[start] 正在关闭前后端服务...');
    killTree(frontend);
    killTree(backend);
    process.exit(code);
  };

  process.on('SIGINT', () => shutdown(0));
  process.on('SIGTERM', () => shutdown(0));

  backend.exited.then((code) => {
    if (!shuttingDown) {
      console.error(`[start] Go 后端异常退出 (exit ${code})`);
      shutdown(code || 1);
    }
  });

  await waitForBackend(`http://127.0.0.1:${BACKEND_PORT}/api/pdf/meta`);

  console.log(`[start] 正在启动 Vue 3 前端 (:${FRONTEND_PORT})...`);
  frontend = Bun.spawn(
    ['bun', 'run', '--cwd', 'frontend', 'dev', '--', '--port', String(FRONTEND_PORT)],
    { cwd: ROOT, stdout: 'pipe', stderr: 'pipe' }
  );
  void pipePrefixed(frontend.stdout, '[frontend]', process.stdout);
  void pipePrefixed(frontend.stderr, '[frontend]', process.stderr);

  frontend.exited.then((code) => {
    if (!shuttingDown) {
      console.error(`[start] Vue 3 前端异常退出 (exit ${code})`);
      shutdown(code || 1);
    }
  });

  console.log('');
  console.log('======================================================');
  console.log(`  前端地址 (Vue 3 HMR): http://localhost:${FRONTEND_PORT}`);
  console.log(`  后端地址 (Go API):    http://localhost:${BACKEND_PORT}`);
  console.log('  按 Ctrl+C 同时停止前后端服务');
  console.log('======================================================');
  console.log('');

  await new Promise(() => {});
}

main().catch((err) => {
  console.error('[start] 启动失败:', err);
  process.exit(1);
});
