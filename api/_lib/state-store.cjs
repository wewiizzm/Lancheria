const fs = require('fs/promises');
const path = require('path');

const DEFAULT_ORDERS_OPEN_TIME = '19:00';
const DEFAULT_ORDERS_CLOSE_TIME = '23:00';
const ORDER_STATUS_PENDING = 'pending';
const ORDER_STATUS_READY = 'ready';
const DEFAULT_CATEGORIES = [
  { id: 'lanches', label: 'Lanches', hidden: false },
  { id: 'pratos', label: 'Pratos', hidden: false },
  { id: 'bebidas', label: 'Bebidas', hidden: false },
  { id: 'sobremesas', label: 'Sobremesas', hidden: false }
];

function cloneJson(value) {
  return JSON.parse(JSON.stringify(value));
}

function normalizeCategoryId(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function sanitizeText(value, fallback = '') {
  const text = typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
  return text || fallback;
}

function formatCategoryLabel(value, fallback = 'Categoria') {
  return sanitizeText(value, fallback);
}

function categoryLabelFromId(categoryId) {
  const words = String(categoryId || '')
    .split('-')
    .filter(Boolean)
    .map((word) => `${word.charAt(0).toUpperCase()}${word.slice(1)}`);
  return words.join(' ') || 'Categoria';
}

function normalizeTimeValue(value, fallback) {
  if (typeof value !== 'string') {
    return fallback;
  }
  const trimmed = value.trim();
  if (!/^\d{2}:\d{2}$/.test(trimmed)) {
    return fallback;
  }
  const [hoursText, minutesText] = trimmed.split(':');
  const hours = Number.parseInt(hoursText, 10);
  const minutes = Number.parseInt(minutesText, 10);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) {
    return fallback;
  }
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return fallback;
  }
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

function normalizeBoolean(value) {
  return value === true || value === 'true' || value === 1 || value === '1';
}

function parseMoney(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.max(0, value);
  }
  const sanitized = String(value || '').trim().replace(/[^\d,.-]/g, '');
  if (!sanitized) {
    return 0;
  }
  let normalized = sanitized;
  if (normalized.includes(',') && normalized.includes('.')) {
    normalized = normalized.replace(/\./g, '').replace(',', '.');
  } else if (normalized.includes(',')) {
    normalized = normalized.replace(',', '.');
  }
  const parsed = Number.parseFloat(normalized);
  return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
}

function formatBRL(value) {
  return Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function normalizeDateTime(value, fallback = null) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) {
    return fallback;
  }
  return date.toISOString();
}

function normalizeOrderStatus(value) {
  return value === ORDER_STATUS_READY ? ORDER_STATUS_READY : ORDER_STATUS_PENDING;
}

function createDefaultCategories() {
  return DEFAULT_CATEGORIES.map((category) => ({ ...category }));
}

function ensureCategory(categories, categoryId, categoryLabel) {
  const normalizedId = normalizeCategoryId(categoryId);
  if (!normalizedId) {
    return null;
  }
  const existing = categories.find((category) => category.id === normalizedId);
  if (existing) {
    return existing.id;
  }
  categories.push({
    id: normalizedId,
    label: formatCategoryLabel(categoryLabel, categoryLabelFromId(normalizedId)),
    hidden: false
  });
  return normalizedId;
}

function normalizeCategories(categories, fallbackCategories = createDefaultCategories()) {
  const source = Array.isArray(categories) && categories.length > 0 ? categories : fallbackCategories;
  const normalized = [];
  const usedIds = new Set();

  for (const category of source) {
    const id = normalizeCategoryId(category?.id || category?.value || category);
    if (!id || usedIds.has(id)) {
      continue;
    }
    normalized.push({
      id,
      label: formatCategoryLabel(category?.label || category?.name || categoryLabelFromId(id), categoryLabelFromId(id)),
      hidden: normalizeBoolean(category?.hidden)
    });
    usedIds.add(id);
  }

  return normalized.length > 0 ? normalized : createDefaultCategories();
}

function normalizeMenu(menu, categories, fallbackMenu = []) {
  const source = Array.isArray(menu) ? menu : fallbackMenu;
  const normalized = [];
  const usedIds = new Set();

  for (let index = 0; index < source.length; index += 1) {
    const item = source[index];
    const fallbackId = `item-${index + 1}`;
    const requestedId = sanitizeText(item?.id, fallbackId);
    const id = usedIds.has(requestedId) ? `${requestedId}-${index + 1}` : requestedId;
    usedIds.add(id);

    const ensuredCategoryId =
      ensureCategory(categories, item?.category, item?.categoryLabel) ||
      categories.find((category) => !category.hidden)?.id ||
      categories[0]?.id ||
      'lanches';
    const category = normalizeCategoryId(ensuredCategoryId);
    const categoryLabel = categories.find((entry) => entry.id === category)?.label || categoryLabelFromId(category);
    const unitPrice = parseMoney(item?.unitPrice ?? item?.priceText);

    normalized.push({
      id,
      category,
      categoryLabel,
      title: sanitizeText(item?.title, `Item ${index + 1}`),
      ingredients: sanitizeText(item?.ingredients, 'Ingredientes nao informados.'),
      unitPrice,
      hidden: normalizeBoolean(item?.hidden),
      outOfStock: normalizeBoolean(item?.outOfStock)
    });
  }

  return normalized;
}

function normalizeOrderItems(items, menuLookup = new Map()) {
  if (!Array.isArray(items) || items.length === 0) {
    return [];
  }

  return items
    .map((item, index) => {
      const menuItem = menuLookup.get(String(item?.id || '').trim());
      const quantity = Math.max(1, Number.parseInt(String(item?.quantity || '1'), 10) || 1);
      const unitPrice = menuItem ? parseMoney(menuItem.unitPrice) : quantity > 0 ? parseMoney(item?.totalPrice) / quantity : 0;
      const totalPrice = Math.max(0, parseMoney(item?.totalPrice) || unitPrice * quantity);

      return {
        id: sanitizeText(item?.id, `item-${index + 1}`),
        title: sanitizeText(item?.title, menuItem?.title || `Item ${index + 1}`),
        quantity,
        ingredients: sanitizeText(item?.ingredients, menuItem?.ingredients || 'Ingredientes nao informados.'),
        note: sanitizeText(item?.note, ''),
        totalPrice,
        totalFormatted: formatBRL(totalPrice)
      };
    })
    .filter(Boolean);
}

function normalizeOrder(order, menuLookup = new Map(), fallbackIndex = 0) {
  const items = normalizeOrderItems(order?.items, menuLookup);
  const total = items.reduce((sum, item) => sum + parseMoney(item.totalPrice), 0);
  const status = normalizeOrderStatus(order?.status);

  return {
    id: sanitizeText(order?.id, `order-${Date.now()}-${fallbackIndex + 1}`),
    customerName: sanitizeText(order?.customerName, 'Cliente nao informado'),
    pickupTime: normalizeTimeValue(order?.pickupTime, DEFAULT_ORDERS_OPEN_TIME),
    notes: sanitizeText(order?.notes, ''),
    total,
    totalFormatted: formatBRL(total),
    createdAt: normalizeDateTime(order?.createdAt, new Date().toISOString()),
    status,
    readyAt: status === ORDER_STATUS_READY ? normalizeDateTime(order?.readyAt, new Date().toISOString()) : null,
    items
  };
}

function normalizeOrders(orders, menu = []) {
  const menuLookup = new Map(menu.map((item) => [String(item.id), item]));
  const source = Array.isArray(orders) ? orders : [];
  return source.slice(0, 200).map((order, index) => normalizeOrder(order, menuLookup, index));
}

function normalizeState(state, fallbackState = null) {
  const fallback = fallbackState
    ? cloneJson(fallbackState)
    : {
        categories: createDefaultCategories(),
        menu: [],
        orders: [],
        ordersPaused: false,
        ordersOpenTime: DEFAULT_ORDERS_OPEN_TIME,
        ordersCloseTime: DEFAULT_ORDERS_CLOSE_TIME
      };

  const categories = normalizeCategories(state?.categories, fallback.categories);
  const menu = normalizeMenu(state?.menu, categories, fallback.menu);
  const orders = normalizeOrders(state?.orders, menu);

  return {
    categories,
    menu,
    orders,
    ordersPaused: normalizeBoolean(state?.ordersPaused),
    ordersOpenTime: normalizeTimeValue(state?.ordersOpenTime, fallback.ordersOpenTime || DEFAULT_ORDERS_OPEN_TIME),
    ordersCloseTime: normalizeTimeValue(state?.ordersCloseTime, fallback.ordersCloseTime || DEFAULT_ORDERS_CLOSE_TIME)
  };
}

async function writeJsonFileAtomic(filePath, data) {
  const directory = path.dirname(filePath);
  const tempFile = `${filePath}.tmp`;
  await fs.mkdir(directory, { recursive: true });
  await fs.writeFile(tempFile, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  await fs.rename(tempFile, filePath);
}

class FileStateAdapter {
  constructor({ dataFile, seedState }) {
    this.dataFile = dataFile;
    this.seedState = cloneJson(seedState);
  }

  getMetadata() {
    return {
      mode: 'file',
      persistent: true,
      refreshOnRead: false
    };
  }

  async load() {
    try {
      const contents = await fs.readFile(this.dataFile, 'utf8');
      return JSON.parse(contents);
    } catch (_) {
      await this.save(this.seedState);
      return cloneJson(this.seedState);
    }
  }

  async save(state) {
    await writeJsonFileAtomic(this.dataFile, state);
    return cloneJson(state);
  }
}

class MemoryStateAdapter {
  constructor({ seedState, mode = 'memory', persistent = false }) {
    this.state = cloneJson(seedState);
    this.mode = mode;
    this.persistent = persistent;
  }

  getMetadata() {
    return {
      mode: this.mode,
      persistent: this.persistent,
      refreshOnRead: false
    };
  }

  async load() {
    return cloneJson(this.state);
  }

  async save(state) {
    this.state = cloneJson(state);
    return cloneJson(state);
  }
}

class RedisStateAdapter {
  constructor({ seedState, redisRestUrl, redisRestToken, redisKey }) {
    this.seedState = cloneJson(seedState);
    this.redisRestUrl = String(redisRestUrl || '').replace(/\/+$/g, '');
    this.redisRestToken = String(redisRestToken || '').trim();
    this.redisKey = redisKey;
  }

  getMetadata() {
    return {
      mode: 'redis',
      persistent: true,
      refreshOnRead: true
    };
  }

  async runCommand(command) {
    const response = await fetch(this.redisRestUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.redisRestToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(command)
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || payload?.error) {
      throw new Error(payload?.error || 'Nao foi possivel acessar o Redis configurado.');
    }
    return payload?.result ?? null;
  }

  async load() {
    const rawState = await this.runCommand(['GET', this.redisKey]);
    if (typeof rawState !== 'string' || !rawState.trim()) {
      await this.save(this.seedState);
      return cloneJson(this.seedState);
    }

    try {
      return JSON.parse(rawState);
    } catch (_) {
      await this.save(this.seedState);
      return cloneJson(this.seedState);
    }
  }

  async save(state) {
    await this.runCommand(['SET', this.redisKey, JSON.stringify(state)]);
    return cloneJson(state);
  }
}

class ResilientRedisStateAdapter {
  constructor(options) {
    this.remote = new RedisStateAdapter(options);
    this.fallback = new MemoryStateAdapter({
      seedState: options.seedState,
      mode: 'memory-fallback',
      persistent: false
    });
    this.failed = false;
  }

  getMetadata() {
    return this.failed ? this.fallback.getMetadata() : this.remote.getMetadata();
  }

  async load() {
    if (this.failed) {
      return this.fallback.load();
    }

    try {
      return await this.remote.load();
    } catch (error) {
      console.error('Redis indisponivel. O back-end entrou em modo memoria temporaria.', error);
      this.failed = true;
      return this.fallback.load();
    }
  }

  async save(state) {
    if (this.failed) {
      return this.fallback.save(state);
    }

    try {
      return await this.remote.save(state);
    } catch (error) {
      console.error('Redis indisponivel. O back-end entrou em modo memoria temporaria.', error);
      this.failed = true;
      return this.fallback.save(state);
    }
  }
}

function createStateAdapter(options) {
  const requestedMode = options.storageMode === 'auto' ? null : options.storageMode;

  if (requestedMode === 'file') {
    return new FileStateAdapter(options);
  }
  if (requestedMode === 'memory') {
    return new MemoryStateAdapter(options);
  }
  if (requestedMode === 'redis') {
    return new ResilientRedisStateAdapter(options);
  }
  if (options.redisRestUrl && options.redisRestToken) {
    return new ResilientRedisStateAdapter(options);
  }
  if (options.isVercel) {
    return new MemoryStateAdapter(options);
  }
  return new FileStateAdapter(options);
}

class StateStore {
  constructor({ dataFile, seedState, storageMode = 'auto', isVercel = false, redisRestUrl = '', redisRestToken = '', redisKey = '' }) {
    this.seedState = normalizeState(seedState);
    this.adapter = createStateAdapter({
      dataFile,
      seedState: this.seedState,
      storageMode,
      isVercel,
      redisRestUrl,
      redisRestToken,
      redisKey
    });
    this.state = null;
    this.writeQueue = Promise.resolve();
  }

  getMetadata() {
    return this.adapter.getMetadata();
  }

  async init() {
    await this.ensureFreshState(true);
    return this.getState();
  }

  async ensureFreshState(forceRefresh = false) {
    const metadata = this.adapter.getMetadata();
    if (!this.state || forceRefresh || metadata.refreshOnRead) {
      const rawState = await this.adapter.load();
      this.state = normalizeState(rawState, this.seedState);
    }
  }

  async getState() {
    await this.ensureFreshState();
    return cloneJson(this.state);
  }

  async setState(nextState) {
    this.state = normalizeState(nextState, this.seedState);
    await this.persist();
    return this.getState();
  }

  async update(mutator) {
    const currentState = await this.getState();
    const workingState = cloneJson(currentState);
    const result = await mutator(workingState);
    return this.setState(result === undefined ? workingState : result);
  }

  async persist() {
    this.writeQueue = this.writeQueue.then(() => this.adapter.save(this.state));
    await this.writeQueue;
  }
}

module.exports = {
  DEFAULT_ORDERS_CLOSE_TIME,
  DEFAULT_ORDERS_OPEN_TIME,
  ORDER_STATUS_PENDING,
  ORDER_STATUS_READY,
  StateStore,
  cloneJson,
  formatBRL,
  normalizeCategoryId,
  normalizeOrderStatus,
  normalizeState,
  normalizeTimeValue,
  parseMoney,
  sanitizeText
};
