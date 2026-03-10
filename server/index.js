const fs = require('fs/promises');
const http = require('http');
const path = require('path');

const { config } = require('./config');
const { handleApiNodeRequest } = require('../api/_lib/api-handler.cjs');

const STATIC_MIME_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'application/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.webp': 'image/webp'
};

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  response.end(`${JSON.stringify(payload)}\n`);
}

async function serveStaticFile(request, response, url) {
  if (!['GET', 'HEAD'].includes(request.method || 'GET')) {
    sendJson(response, 405, { error: 'Metodo nao permitido.' });
    return;
  }

  const requestPath = decodeURIComponent(url.pathname);
  const mappedPath = requestPath === '/' ? '/index.html' : requestPath === '/admin' ? '/admin.html' : requestPath;
  const extension = path.extname(mappedPath).toLowerCase();

  if (!STATIC_MIME_TYPES[extension]) {
    sendJson(response, 404, { error: 'Arquivo nao encontrado.' });
    return;
  }

  if (
    mappedPath.startsWith('/server/') ||
    mappedPath.startsWith('/data/') ||
    mappedPath.startsWith('/api/') ||
    mappedPath.startsWith('/.') ||
    mappedPath.includes('..')
  ) {
    sendJson(response, 404, { error: 'Arquivo nao encontrado.' });
    return;
  }

  const absoluteFilePath = path.resolve(config.publicDir, `.${mappedPath}`);
  if (!absoluteFilePath.startsWith(config.publicDir)) {
    sendJson(response, 403, { error: 'Acesso negado.' });
    return;
  }

  try {
    const fileBuffer = await fs.readFile(absoluteFilePath);
    response.writeHead(200, {
      'Content-Type': STATIC_MIME_TYPES[extension],
      'Cache-Control': extension === '.html' ? 'no-cache' : 'public, max-age=300'
    });
    if (request.method === 'HEAD') {
      response.end();
      return;
    }
    response.end(fileBuffer);
  } catch (_) {
    sendJson(response, 404, { error: 'Arquivo nao encontrado.' });
  }
}

async function handleRequest(request, response) {
  const url = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
    await handleApiNodeRequest(request, response, url);
    return;
  }
  await serveStaticFile(request, response, url);
}

const server = http.createServer((request, response) => {
  Promise.resolve(handleRequest(request, response)).catch((error) => {
    console.error(error);
    if (!response.headersSent) {
      sendJson(response, 500, { error: 'Erro interno do servidor.' });
      return;
    }
    response.end();
  });
});

server.listen(config.port, config.host, () => {
  console.log(`Servidor pronto em http://${config.host}:${config.port}`);
});
