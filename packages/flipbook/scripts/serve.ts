import { resolve, sep } from 'node:path';

const root = resolve(process.cwd());
const rootPrefix = root.endsWith(sep) ? root : root + sep;
const port = Number(process.env.PORT || 3000);

const server = Bun.serve({
  port,
  async fetch(req) {
    const url = new URL(req.url);
    let pathname: string;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      return new Response('Bad Request', { status: 400 });
    }
    if (pathname.includes('\0')) {
      return new Response('Bad Request', { status: 400 });
    }
    if (pathname === '/') pathname = '/demo/index.html';

    const target = resolve(root, '.' + pathname);
    if (target !== root && !target.startsWith(rootPrefix)) {
      return new Response('Forbidden', { status: 403 });
    }

    const file = Bun.file(target);
    if ((await file.exists()) && (await file.stat()).isFile()) {
      return new Response(file);
    }
    return new Response('Not Found', { status: 404 });
  },
});

console.log(`OpenLeaf demo server running at http://localhost:${server.port}`);
