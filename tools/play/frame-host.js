// Serves the plain-files build (`dist/`) the way a careful host would: in a sandboxed frame of another page, from an
// address of its own, with a content policy that lets it load nothing but its own files. What runs here runs anywhere.
//
//   node tools/play/frame-host.js dist [port] [port of the files]
//   FRAME=1 URL=http://localhost:5800/ node tools/play/play.js tools/play/scenarios/plain-build.js 1280 720 '?q=debug'
//
// What stands behind `?q=` in the address is handed on to the game (`debug` for the test hooks). With `strict` in the
// address the frame has no origin of its own, so the browser refuses it any storage: the game has to play without.
const http = require('http');
const fs = require('fs');
const path = require('path');

const [folder, port = '5800', filesPort = '5801'] = process.argv.slice(2);
if (!folder) { console.error('usage: node tools/play/frame-host.js <folder> [port] [port of the files]'); process.exit(1); }
const root = path.resolve(folder);
const page = `http://localhost:${port}`;
const files = `http://game.frame.localhost:${filesPort}`;

const POLICY = `default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' data: blob:; connect-src 'self' blob:; worker-src 'self' blob:; form-action 'self'; object-src 'none'; base-uri 'self'; frame-ancestors ${page}`;
const PERMISSIONS = 'camera=(), microphone=(), geolocation=(), display-capture=(), usb=(), payment=(), autoplay=()';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };

http.createServer((req, res) => {
  const url = new URL(req.url, files);
  const file = path.join(root, decodeURIComponent(url.pathname) === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('not found: ' + url.pathname); return; }
  // A frame without an origin may not claim one for its files either: they are served as an ordinary host serves them.
  const strict = url.searchParams.has('strict') || /[?&]strict/.test(req.headers.referer || '');
  const careful = strict ? {} : { 'content-security-policy': POLICY, 'permissions-policy': PERMISSIONS };
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'content-length': fs.statSync(file).size, 'cache-control': 'no-cache', ...careful });
  fs.createReadStream(file).pipe(res);
}).listen(+filesPort, () => console.log('the files:', files + '/'));

http.createServer((req, res) => {
  const url = new URL(req.url, page);
  const strict = url.searchParams.has('strict');
  const query = [url.searchParams.get('q'), strict && 'strict'].filter(Boolean).join('&');
  const sandbox = `allow-scripts allow-forms allow-pointer-lock${strict ? '' : ' allow-same-origin'}`;
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  res.end(`<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>A page with the game in a frame</title>
<style>html,body{margin:0;height:100%}iframe{display:block;border:0;width:100vw;height:100vh}</style></head>
<body><iframe src="${files}/${query ? '?' + query : ''}" sandbox="${sandbox}" allow="fullscreen; autoplay"></iframe></body></html>`);
}).listen(+port, () => console.log('the page: ', page + '/'));
