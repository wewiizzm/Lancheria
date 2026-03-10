const { config } = require('./config.cjs');
const { seedState } = require('./seed-state.cjs');
const {
  DEFAULT_ORDERS_CLOSE_TIME,
  DEFAULT_ORDERS_OPEN_TIME,
  ORDER_STATUS_PENDING,
  ORDER_STATUS_READY,
  StateStore,
  cloneJson,
  formatBRL,
  normalizeOrderStatus,
  normalizeTimeValue,
  parseMoney,
  sanitizeText
} = require('./state-store.cjs');
const {
  clearSessionCookieHeader,
  createSessionCookieHeader,
  createSignedSessionToken,
  parseCookies,
  verifySignedSessionToken
} = require('./auth.cjs');

const stateStore = new StateStore({
  dataFile: config.dataFile,
  seedState,
  storageMode: config.stateStorageMode,
  isVercel: config.isVercel,
  redisRestUrl: config.redisRestUrl,
  redisRestToken: config.redisRestToken,
  redisKey: config.stateRedisKey
});

const storeReadyPromise = stateStore.init();

function createJsonResult(status, payload, headers = {}) {
  return {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...headers
    },
    body: `${JSON.stringify(payload)}\n`
  };
}

function createErrorResult(status, message, headers = {}) {
  return createJsonResult(status, { error: message }, headers);
}

function resolveApiPath(url) {
  if (url.pathname === '/api/index') {
    const route = sanitizeText(url.searchParams.get('route'), '').replace(/^\/+/, '');
    return route ? `/api/${route}` : '/api';
  }
  return url.pathname;
}

function parseRequestHeaders(headers) {
  const normalized = {};
  for (const [key, value] of Object.entries(headers || {})) {
    normalized[String(key).toLowerCase()] = value;
  }
  return normalized;
}

function parseJsonBody(bodyText) {
  if (!bodyText) {
    return {};
  }
  try {
    return JSON.parse(bodyText);
  } catch (_) {
    const error = new Error('JSON invalido.');
    error.statusCode = 400;
    throw error;
  }
}

function getStorageInfo() {
  const metadata = stateStore.getMetadata();
  return {
    mode: metadata.mode,
    persistent: metadata.persistent
  };
}

function createPublicSnapshot(state) {
  return {
    categories: cloneJson(state.categories),
    menu: cloneJson(state.menu),
    ordersPaused: Boolean(state.ordersPaused),
    ordersOpenTime: state.ordersOpenTime,
    ordersCloseTime: state.ordersCloseTime
  };
}

function createAdminSnapshot(state) {
  return {
    ...createPublicSnapshot(state),
    orders: cloneJson(state.orders)
  };
}

function getAdminSession(headers) {
  const cookies = parseCookies(headers.cookie);
  const token = cookies[config.sessionCookieName];
  if (!token) {
    return null;
  }
  return verifySignedSessionToken(token, {
    secret: config.adminSessionSecret,
    expectedSubject: config.adminUsername
  });
}

function requireAdminSession(headers) {
  const session = getAdminSession(headers);
  if (!session) {
    const error = new Error('Sessao administrativa invalida ou expirada.');
    error.statusCode = 401;
    error.headers = {
      'set-cookie': clearSessionCookieHeader(config)
    };
    throw error;
  }
  return session;
}

function getMenuLookup(menu) {
  return new Map(menu.map((item) => [String(item.id), item]));
}

function buildOrderFromPayload(payload, menu) {
  const customerName = sanitizeText(payload?.customerName, '');
  if (!customerName) {
    const error = new Error('Informe o nome do cliente.');
    error.statusCode = 400;
    throw error;
  }

  const pickupTime = normalizeTimeValue(payload?.pickupTime, '');
  if (!pickupTime) {
    const error = new Error('Informe um horario de retirada valido.');
    error.statusCode = 400;
    throw error;
  }

  if (!Array.isArray(payload?.items) || payload.items.length === 0) {
    const error = new Error('Adicione ao menos um item ao pedido.');
    error.statusCode = 400;
    throw error;
  }

  const menuLookup = getMenuLookup(menu);
  const items = payload.items.map((item, index) => {
    const menuItem = menuLookup.get(String(item?.id || '').trim());
    const quantity = Math.max(1, Number.parseInt(String(item?.quantity || '1'), 10) || 1);
    const inferredUnitPrice = menuItem ? parseMoney(menuItem.unitPrice) : 0;
    const totalPrice = Math.max(0, parseMoney(item?.totalPrice) || inferredUnitPrice * quantity);

    return {
      id: sanitizeText(item?.id, `item-${index + 1}`),
      title: sanitizeText(item?.title, menuItem?.title || `Item ${index + 1}`),
      quantity,
      ingredients: sanitizeText(item?.ingredients, menuItem?.ingredients || 'Ingredientes nao informados.'),
      note: sanitizeText(item?.note, ''),
      totalPrice,
      totalFormatted: formatBRL(totalPrice)
    };
  });

  const total = items.reduce((sum, item) => sum + parseMoney(item.totalPrice), 0);
  const createdAt = payload?.createdAt ? new Date(payload.createdAt) : new Date();
  const createdAtIso = Number.isNaN(createdAt.getTime()) ? new Date().toISOString() : createdAt.toISOString();

  return {
    id: sanitizeText(payload?.id, `order-${Date.now()}`),
    customerName,
    pickupTime,
    notes: sanitizeText(payload?.notes, ''),
    total,
    totalFormatted: formatBRL(total),
    createdAt: createdAtIso,
    status: ORDER_STATUS_PENDING,
    readyAt: null,
    items
  };
}

async function handleApiRequest({ method, url, headers, bodyText }) {
  await storeReadyPromise;

  const normalizedHeaders = parseRequestHeaders(headers);
  const pathname = resolveApiPath(url);

  if (method === 'GET' && pathname === '/api/health') {
    return createJsonResult(200, {
      ok: true,
      now: new Date().toISOString(),
      storage: getStorageInfo()
    });
  }

  if (method === 'GET' && pathname === '/api/state') {
    const state = await stateStore.getState();
    return createJsonResult(200, createPublicSnapshot(state));
  }

  if (method === 'POST' && pathname === '/api/orders') {
    const payload = parseJsonBody(bodyText);
    const nextState = await stateStore.update((draft) => {
      const order = buildOrderFromPayload(payload, draft.menu);
      draft.orders = [order, ...draft.orders].slice(0, 200);
      return draft;
    });
    return createJsonResult(201, {
      ok: true,
      order: nextState.orders[0]
    });
  }

  if (method === 'POST' && pathname === '/api/admin/login') {
    const payload = parseJsonBody(bodyText);
    const username = sanitizeText(payload?.username, '');
    const password = String(payload?.password || '');
    if (username !== config.adminUsername || password !== config.adminPassword) {
      return createErrorResult(401, 'Usuario ou senha invalidos.', {
        'set-cookie': clearSessionCookieHeader(config)
      });
    }

    const token = createSignedSessionToken({
      username: config.adminUsername,
      secret: config.adminSessionSecret,
      ttlMs: config.sessionTtlMs
    });

    return createJsonResult(200, { ok: true }, { 'set-cookie': createSessionCookieHeader(config, token) });
  }

  if (method === 'POST' && pathname === '/api/admin/logout') {
    return createJsonResult(200, { ok: true }, { 'set-cookie': clearSessionCookieHeader(config) });
  }

  if (pathname.startsWith('/api/admin/')) {
    requireAdminSession(normalizedHeaders);
  }

  if (method === 'GET' && pathname === '/api/admin/state') {
    const state = await stateStore.getState();
    return createJsonResult(200, createAdminSnapshot(state));
  }

  if (method === 'PUT' && pathname === '/api/admin/state') {
    const payload = parseJsonBody(bodyText);
    const nextState = await stateStore.update((draft) => ({
      ...draft,
      categories: Array.isArray(payload?.categories) ? payload.categories : draft.categories,
      menu: Array.isArray(payload?.menu) ? payload.menu : draft.menu,
      orders: draft.orders,
      ordersPaused: Boolean(payload?.ordersPaused),
      ordersOpenTime: normalizeTimeValue(payload?.ordersOpenTime, draft.ordersOpenTime || DEFAULT_ORDERS_OPEN_TIME),
      ordersCloseTime: normalizeTimeValue(payload?.ordersCloseTime, draft.ordersCloseTime || DEFAULT_ORDERS_CLOSE_TIME)
    }));
    return createJsonResult(200, createAdminSnapshot(nextState));
  }

  if (method === 'POST' && pathname === '/api/admin/verify-password') {
    const payload = parseJsonBody(bodyText);
    if (String(payload?.password || '') !== config.adminPassword) {
      return createErrorResult(401, 'Senha incorreta.');
    }
    return createJsonResult(200, { ok: true });
  }

  if (method === 'PATCH' && pathname === '/api/admin/orders') {
    const payload = parseJsonBody(bodyText);
    const orderId = sanitizeText(payload?.orderId, '');
    if (!orderId) {
      return createErrorResult(400, 'Informe o pedido que deve ser atualizado.');
    }

    const nextState = await stateStore.update((draft) => {
      let orderFound = false;
      draft.orders = draft.orders.map((order) => {
        if (String(order.id) !== orderId) {
          return order;
        }
        orderFound = true;
        const nextStatus = payload?.isReady ? ORDER_STATUS_READY : ORDER_STATUS_PENDING;
        return {
          ...order,
          status: nextStatus,
          readyAt: nextStatus === ORDER_STATUS_READY ? new Date().toISOString() : null
        };
      });

      if (!orderFound) {
        const error = new Error('Pedido nao encontrado.');
        error.statusCode = 404;
        throw error;
      }

      return draft;
    });

    return createJsonResult(200, createAdminSnapshot(nextState));
  }

  if (method === 'DELETE' && pathname === '/api/admin/orders') {
    const payload = parseJsonBody(bodyText);
    const orderId = sanitizeText(payload?.orderId, '');
    if (!orderId) {
      return createErrorResult(400, 'Informe o pedido que deve ser removido.');
    }

    const nextState = await stateStore.update((draft) => {
      const order = draft.orders.find((entry) => String(entry.id) === orderId);
      if (!order) {
        const error = new Error('Pedido nao encontrado.');
        error.statusCode = 404;
        throw error;
      }
      if (normalizeOrderStatus(order.status) !== ORDER_STATUS_READY) {
        const error = new Error('So e possivel apagar pedidos que ja estao prontos.');
        error.statusCode = 400;
        throw error;
      }
      draft.orders = draft.orders.filter((entry) => String(entry.id) !== orderId);
      return draft;
    });

    return createJsonResult(200, createAdminSnapshot(nextState));
  }

  return createErrorResult(404, 'Rota nao encontrada.');
}

async function readNodeRequestBody(request) {
  const chunks = [];
  let size = 0;

  for await (const chunk of request) {
    size += chunk.length;
    if (size > 1024 * 1024) {
      const error = new Error('Corpo da requisicao excede o limite permitido.');
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }

  return chunks.length > 0 ? Buffer.concat(chunks).toString('utf8') : '';
}

function writeNodeResult(response, result) {
  response.writeHead(result.status, result.headers);
  response.end(result.body);
}

async function handleApiNodeRequest(request, response, url) {
  try {
    const bodyText = ['GET', 'HEAD'].includes(request.method || 'GET') ? '' : await readNodeRequestBody(request);
    const result = await handleApiRequest({
      method: request.method || 'GET',
      url,
      headers: request.headers || {},
      bodyText
    });
    writeNodeResult(response, result);
  } catch (error) {
    const status = Number.isInteger(error?.statusCode) ? error.statusCode : 500;
    const message =
      status >= 500 ? 'Erro interno do servidor.' : sanitizeText(error?.message, 'Nao foi possivel concluir a requisicao.');
    if (status >= 500) {
      console.error(error);
    }
    writeNodeResult(response, createErrorResult(status, message, error?.headers || {}));
  }
}

async function handleApiWebRequest(request) {
  try {
    const bodyText = ['GET', 'HEAD'].includes(request.method || 'GET') ? '' : await request.text();
    const result = await handleApiRequest({
      method: request.method || 'GET',
      url: new URL(request.url),
      headers: Object.fromEntries(request.headers.entries()),
      bodyText
    });
    return new Response(result.body, {
      status: result.status,
      headers: result.headers
    });
  } catch (error) {
    const status = Number.isInteger(error?.statusCode) ? error.statusCode : 500;
    const message =
      status >= 500 ? 'Erro interno do servidor.' : sanitizeText(error?.message, 'Nao foi possivel concluir a requisicao.');
    if (status >= 500) {
      console.error(error);
    }
    const result = createErrorResult(status, message, error?.headers || {});
    return new Response(result.body, {
      status: result.status,
      headers: result.headers
    });
  }
}

module.exports = {
  handleApiNodeRequest,
  handleApiWebRequest,
  stateStore
};
