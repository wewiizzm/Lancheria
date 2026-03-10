const adminCategoryRemoveModal = document.getElementById('adminCategoryRemoveModal');
const closeAdminCategoryRemoveModalButton = document.getElementById('closeAdminCategoryRemoveModal');
const cancelAdminCategoryRemoveButton = document.getElementById('cancelAdminCategoryRemove');
const adminCategoryRemoveForm = document.getElementById('adminCategoryRemoveForm');
const adminCategoryRemovePasswordInput = document.getElementById('adminCategoryRemovePassword');
const adminCategoryRemoveError = document.getElementById('adminCategoryRemoveError');
const adminCategoryRemoveMessage = document.getElementById('adminCategoryRemoveMessage');
const adminOrderRemoveModal = document.getElementById('adminOrderRemoveModal');
const adminOrderRemoveForm = document.getElementById('adminOrderRemoveForm');
const adminOrderRemoveMessage = document.getElementById('adminOrderRemoveMessage');
const adminLoginView = document.getElementById('adminLoginView');
const adminControlView = document.getElementById('adminControlView');
const adminLoginForm = document.getElementById('adminLoginForm');
const adminUsernameInput = document.getElementById('adminUsername');
const adminPasswordInput = document.getElementById('adminPassword');
const adminLoginError = document.getElementById('adminLoginError');
const adminTabButtons = Array.from(document.querySelectorAll('.admin-tab'));
const adminSchedulePanel = document.getElementById('adminSchedulePanel');
const adminOrdersPanel = document.getElementById('adminOrdersPanel');
const adminCategoriesPanel = document.getElementById('adminCategoriesPanel');
const adminMenuPanel = document.getElementById('adminMenuPanel');
const adminOrdersStatus = document.getElementById('adminOrdersStatus');
const adminOrdersList = document.getElementById('adminOrdersList');
const ordersControlStatus = document.getElementById('ordersControlStatus');
const pauseOnlineOrdersButton = document.getElementById('pauseOnlineOrders');
const resumeOnlineOrdersButton = document.getElementById('resumeOnlineOrders');
const ordersOpenTimeInput = document.getElementById('ordersOpenTime');
const ordersCloseTimeInput = document.getElementById('ordersCloseTime');
const saveOrdersScheduleButton = document.getElementById('saveOrdersSchedule');
const ordersScheduleStatus = document.getElementById('ordersScheduleStatus');
const adminAddMenuForm = document.getElementById('adminAddMenuForm');
const adminAddCategoryForm = document.getElementById('adminAddCategoryForm');
const adminCreateCategoryButton = document.getElementById('adminCreateCategoryButton');
const adminNewCategoryInput = document.getElementById('adminNewCategory');
const adminNewCategoryNameInput = document.getElementById('adminNewCategoryName');
const adminNewTitleInput = document.getElementById('adminNewTitle');
const adminNewPriceInput = document.getElementById('adminNewPrice');
const adminNewIngredientsInput = document.getElementById('adminNewIngredients');
const adminCategoryEditor = document.getElementById('adminCategoryEditor');
const adminMenuEditor = document.getElementById('adminMenuEditor');
const adminMenuStatus = document.getElementById('adminMenuStatus');
const adminCategoryStatus = document.getElementById('adminCategoryStatus');
const adminSaveAllStatus = document.getElementById('adminSaveAllStatus');
const adminSaveAllButton = document.getElementById('adminSaveAll');
const adminLogoutButton = document.getElementById('adminLogout');
const menuSeedSection = document.getElementById('menu');
const menuSeedCards = menuSeedSection ? Array.from(menuSeedSection.querySelectorAll('.item')) : [];

const ORDERS_PAUSED_STORAGE_KEY = 'tendel_orders_paused';
const ORDERS_OPEN_TIME_STORAGE_KEY = 'tendel_orders_open_time';
const ORDERS_CLOSE_TIME_STORAGE_KEY = 'tendel_orders_close_time';
const LEGACY_ORDERS_CUTOFF_TIME_STORAGE_KEY = 'tendel_orders_cutoff_time';
const MENU_CATALOG_STORAGE_KEY = 'tendel_menu_catalog';
const MENU_CATEGORIES_STORAGE_KEY = 'tendel_menu_categories';
const ORDER_HISTORY_STORAGE_KEY = 'tendel_order_history';
const ADMIN_LOGIN_ENDPOINT = '/api/admin/login';
const ADMIN_LOGOUT_ENDPOINT = '/api/admin/logout';
const ADMIN_STATE_ENDPOINT = '/api/admin/state';
const ADMIN_ORDERS_ENDPOINT = '/api/admin/orders';
const ADMIN_VERIFY_PASSWORD_ENDPOINT = '/api/admin/verify-password';
const LOCAL_ADMIN_USERNAME = 'admin';
const LOCAL_ADMIN_PASSWORD = 'admin';
const LOCAL_ADMIN_SESSION_STORAGE_KEY = 'tendel_admin_local_session';
const ADMIN_SESSION_MODE_STORAGE_KEY = 'tendel_admin_session_mode';
const ADMIN_SESSION_MODE_LOCAL = 'local';
const ADMIN_SESSION_MODE_SERVER = 'server';
const ORDER_STATUS_PENDING = 'pending';
const ORDER_STATUS_READY = 'ready';
const DEFAULT_ORDERS_OPEN_TIME = '19:00';
const DEFAULT_ORDERS_CLOSE_TIME = '23:00';
const DEFAULT_MENU_CATEGORIES = [
  { id: 'lanches', label: 'Lanches', hidden: false },
  { id: 'pratos', label: 'Pratos', hidden: false },
  { id: 'bebidas', label: 'Bebidas', hidden: false },
  { id: 'sobremesas', label: 'Sobremesas', hidden: false }
];

let menuCategories = DEFAULT_MENU_CATEGORIES.map((category) => ({ ...category }));
let ordersPaused = false;
let ordersOpenTime = DEFAULT_ORDERS_OPEN_TIME;
let ordersCloseTime = DEFAULT_ORDERS_CLOSE_TIME;
let adminAuthenticated = false;
let activeAdminPanel = 'schedule';
let pendingRemovalContext = null;
let lastAdminRemovalTrigger = null;
let pendingOrderRemovalId = null;
let lastAdminOrderRemovalTrigger = null;
let adminStateRefreshTimerId = null;
let adminSessionMode = null;

function normalizeCategoryId(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function formatCategoryLabel(value, fallback = 'Categoria') {
  const normalized = String(value || '').trim().replace(/\s+/g, ' ');
  return normalized || fallback;
}

function categoryLabelFromId(categoryId) {
  const words = String(categoryId || '')
    .split('-')
    .filter(Boolean)
    .map((word) => `${word.charAt(0).toUpperCase()}${word.slice(1)}`);
  return words.join(' ') || 'Categoria';
}

function ensureCategoryExists(categoryId, categoryLabel) {
  const normalizedId = normalizeCategoryId(categoryId);
  if (!normalizedId) {
    return null;
  }
  const existing = menuCategories.find((category) => category.id === normalizedId);
  if (existing) {
    return existing.id;
  }
  menuCategories.push({
    id: normalizedId,
    label: formatCategoryLabel(categoryLabel, categoryLabelFromId(normalizedId)),
    hidden: false
  });
  return normalizedId;
}

function getDefaultCategoryId() {
  return menuCategories.find((category) => !category.hidden)?.id || menuCategories[0]?.id || 'lanches';
}

function normalizeMenuCategory(value, fallback = getDefaultCategoryId()) {
  const normalized = normalizeCategoryId(value);
  if (normalized && menuCategories.some((category) => category.id === normalized)) {
    return normalized;
  }
  return fallback;
}

function getCategoryLabel(categoryId) {
  const normalized = normalizeCategoryId(categoryId);
  const found = menuCategories.find((category) => category.id === normalized);
  return found?.label || categoryLabelFromId(normalized);
}

function parseBRL(priceText) {
  const sanitized = String(priceText || '').trim().replace(/[^\d,.-]/g, '');
  if (!sanitized) {
    return 0;
  }
  let numeric = sanitized;
  if (numeric.includes(',') && numeric.includes('.')) {
    numeric = numeric.replace(/\./g, '').replace(',', '.');
  } else if (numeric.includes(',')) {
    numeric = numeric.replace(',', '.');
  }
  const value = Number.parseFloat(numeric);
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

function formatBRL(value) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatPriceInputValue(value) {
  return value.toFixed(2).replace('.', ',');
}

function sanitizeMenuText(value, fallback) {
  const normalized = typeof value === 'string' ? value.trim() : '';
  return normalized || fallback;
}

function normalizeTimeValue(value, fallback = '00:00') {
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

function timeToMinutes(value) {
  if (!value || !value.includes(':')) {
    return null;
  }
  const [hoursText, minutesText] = value.split(':');
  const hours = Number.parseInt(hoursText, 10);
  const minutes = Number.parseInt(minutesText, 10);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) {
    return null;
  }
  return hours * 60 + minutes;
}

function formatHourLabel(value) {
  const normalized = normalizeTimeValue(value, '00:00');
  return normalized.endsWith(':00') ? `${normalized.slice(0, 2)}h` : normalized;
}

function formatPickupTime(value) {
  if (!value || !value.includes(':')) {
    return value || '-';
  }
  const [hours, minutes] = value.split(':');
  return `${hours}:${minutes}`;
}

function normalizeDateTimeValue(value) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) {
    return null;
  }
  return date.toISOString();
}

function formatDateTime(value) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) {
    return '-';
  }
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(date);
}

async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload?.error || 'Nao foi possivel concluir a requisicao.');
    error.status = response.status;
    throw error;
  }
  return payload;
}

function isLocalAdminCredential(username, password) {
  return String(username || '').trim() === LOCAL_ADMIN_USERNAME && String(password || '').trim() === LOCAL_ADMIN_PASSWORD;
}

function getStoredAdminSessionMode() {
  try {
    return sessionStorage.getItem(ADMIN_SESSION_MODE_STORAGE_KEY);
  } catch (_) {
    return null;
  }
}

function setAdminSessionMode(mode) {
  adminSessionMode = mode === ADMIN_SESSION_MODE_LOCAL || mode === ADMIN_SESSION_MODE_SERVER ? mode : null;
  try {
    if (adminSessionMode) {
      sessionStorage.setItem(ADMIN_SESSION_MODE_STORAGE_KEY, adminSessionMode);
    } else {
      sessionStorage.removeItem(ADMIN_SESSION_MODE_STORAGE_KEY);
    }
  } catch (_) {}
}

function isLocalAdminSessionActive() {
  try {
    return sessionStorage.getItem(LOCAL_ADMIN_SESSION_STORAGE_KEY) === '1';
  } catch (_) {
    return false;
  }
}

function markLocalAdminSessionActive() {
  try {
    sessionStorage.setItem(LOCAL_ADMIN_SESSION_STORAGE_KEY, '1');
  } catch (_) {}
  setAdminSessionMode(ADMIN_SESSION_MODE_LOCAL);
}

function markServerAdminSessionActive() {
  try {
    sessionStorage.removeItem(LOCAL_ADMIN_SESSION_STORAGE_KEY);
  } catch (_) {}
  setAdminSessionMode(ADMIN_SESSION_MODE_SERVER);
}

function clearAdminSessionState() {
  try {
    sessionStorage.removeItem(LOCAL_ADMIN_SESSION_STORAGE_KEY);
    sessionStorage.removeItem(ADMIN_SESSION_MODE_STORAGE_KEY);
  } catch (_) {}
  adminSessionMode = null;
}

function describeRequestFailure(error, fallbackMessage) {
  const detail = typeof error?.message === 'string' ? error.message.trim() : '';
  if (!detail || detail === fallbackMessage) {
    return fallbackMessage;
  }
  return `${fallbackMessage} ${detail}`;
}

function normalizeOrderStatus(value) {
  return value === ORDER_STATUS_READY ? ORDER_STATUS_READY : ORDER_STATUS_PENDING;
}

function normalizeOrderHistoryEntry(entry) {
  const normalizedStatus = normalizeOrderStatus(entry?.status);
  return {
    ...entry,
    status: normalizedStatus,
    readyAt: normalizedStatus === ORDER_STATUS_READY ? normalizeDateTimeValue(entry?.readyAt) : null
  };
}

function getScheduleWindowLabel() {
  return `${formatHourLabel(ordersOpenTime)} as ${formatHourLabel(ordersCloseTime)}`;
}

function isOutsideScheduleNow() {
  const openMinutes = timeToMinutes(ordersOpenTime);
  const closeMinutes = timeToMinutes(ordersCloseTime);
  if (openMinutes === null || closeMinutes === null || openMinutes === closeMinutes) {
    return false;
  }
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  if (openMinutes < closeMinutes) {
    return nowMinutes < openMinutes || nowMinutes > closeMinutes;
  }
  return nowMinutes < openMinutes && nowMinutes > closeMinutes;
}

function setAdminLoginError(message) {
  if (!adminLoginError) {
    return;
  }
  adminLoginError.textContent = message;
  adminLoginError.hidden = false;
}

function resetAdminLoginError() {
  if (!adminLoginError) {
    return;
  }
  adminLoginError.textContent = 'Usuario ou senha invalidos.';
  adminLoginError.hidden = true;
}

function setAdminSaveAllStatus(message, isError = false) {
  if (!adminSaveAllStatus) {
    return;
  }
  adminSaveAllStatus.textContent = message;
  adminSaveAllStatus.hidden = !message;
  adminSaveAllStatus.classList.toggle('is-error', Boolean(isError));
}

function resetAdminSaveAllStatus() {
  if (!adminSaveAllStatus) {
    return;
  }
  adminSaveAllStatus.textContent = '';
  adminSaveAllStatus.hidden = true;
  adminSaveAllStatus.classList.remove('is-error');
}

async function verifyAdminPassword(password) {
  if (adminSessionMode === ADMIN_SESSION_MODE_LOCAL || isLocalAdminSessionActive()) {
    if (!isLocalAdminCredential(LOCAL_ADMIN_USERNAME, password)) {
      const error = new Error('Senha incorreta.');
      error.status = 401;
      throw error;
    }
    return;
  }
  await requestJson(ADMIN_VERIFY_PASSWORD_ENDPOINT, {
    method: 'POST',
    body: JSON.stringify({ password })
  });
}

const seedMenuCatalog = menuSeedCards.map((card, index) => {
  const itemId = `item-${index + 1}`;
  const title = card.querySelector('h2')?.textContent?.trim() || `Item ${index + 1}`;
  const priceText = card.querySelector('.price')?.textContent?.trim() || 'R$ 0,00';
  const ingredients = card.dataset.ingredients || 'Ingredientes nao informados.';
  const category = ensureCategoryExists(card.dataset.category, '') || getDefaultCategoryId();
  return {
    id: itemId,
    title,
    priceText,
    unitPrice: parseBRL(priceText),
    ingredients,
    category,
    hidden: card.dataset.hidden === '1',
    outOfStock: card.dataset.outOfStock === '1'
  };
});

const menuCatalog = [];
const menuById = new Map();

function resetMenuCatalogToSeed() {
  menuCatalog.length = 0;
  menuById.clear();
  seedMenuCatalog.forEach((item) => {
    const copy = { ...item };
    menuCatalog.push(copy);
    menuById.set(copy.id, copy);
  });
}

function getMenuCategoriesPayload() {
  const payload = [];
  const usedIds = new Set();
  menuCategories.forEach((category) => {
    const id = normalizeCategoryId(category?.id);
    if (!id || usedIds.has(id)) {
      return;
    }
    payload.push({
      id,
      label: formatCategoryLabel(category?.label, categoryLabelFromId(id)),
      hidden: Boolean(category?.hidden)
    });
    usedIds.add(id);
  });
  return payload.length > 0 ? payload : DEFAULT_MENU_CATEGORIES.map((category) => ({ ...category }));
}

function getMenuCatalogPayload() {
  return menuCatalog.map((item) => ({
    id: item.id,
    category: item.category,
    categoryLabel: getCategoryLabel(item.category),
    title: item.title,
    ingredients: item.ingredients,
    unitPrice: item.unitPrice,
    hidden: Boolean(item.hidden),
    outOfStock: Boolean(item.outOfStock)
  }));
}

function persistMenuCategoriesToLocalStorage() {
  try {
    localStorage.setItem(MENU_CATEGORIES_STORAGE_KEY, JSON.stringify(getMenuCategoriesPayload()));
  } catch (_) {}
}

function persistMenuCatalogToLocalStorage() {
  try {
    localStorage.setItem(MENU_CATALOG_STORAGE_KEY, JSON.stringify(getMenuCatalogPayload()));
  } catch (_) {}
}

function persistOrdersPausedToLocalStorage() {
  try {
    localStorage.setItem(ORDERS_PAUSED_STORAGE_KEY, ordersPaused ? '1' : '0');
  } catch (_) {}
}

function persistOrdersScheduleToLocalStorage() {
  try {
    localStorage.setItem(ORDERS_OPEN_TIME_STORAGE_KEY, normalizeTimeValue(ordersOpenTime, DEFAULT_ORDERS_OPEN_TIME));
    localStorage.setItem(ORDERS_CLOSE_TIME_STORAGE_KEY, normalizeTimeValue(ordersCloseTime, DEFAULT_ORDERS_CLOSE_TIME));
  } catch (_) {}
}

function persistOrderHistoryToLocalStorage(history) {
  try {
    localStorage.setItem(ORDER_HISTORY_STORAGE_KEY, JSON.stringify(Array.isArray(history) ? history : []));
  } catch (_) {}
}

function persistAdminServerSnapshot(snapshot) {
  try {
    if (Array.isArray(snapshot?.categories)) {
      localStorage.setItem(MENU_CATEGORIES_STORAGE_KEY, JSON.stringify(snapshot.categories));
    }
    if (Array.isArray(snapshot?.menu)) {
      localStorage.setItem(MENU_CATALOG_STORAGE_KEY, JSON.stringify(snapshot.menu));
    }
    if (Array.isArray(snapshot?.orders)) {
      persistOrderHistoryToLocalStorage(snapshot.orders);
    }
    localStorage.setItem(ORDERS_PAUSED_STORAGE_KEY, snapshot?.ordersPaused ? '1' : '0');
    localStorage.setItem(
      ORDERS_OPEN_TIME_STORAGE_KEY,
      normalizeTimeValue(snapshot?.ordersOpenTime || DEFAULT_ORDERS_OPEN_TIME, DEFAULT_ORDERS_OPEN_TIME)
    );
    localStorage.setItem(
      ORDERS_CLOSE_TIME_STORAGE_KEY,
      normalizeTimeValue(snapshot?.ordersCloseTime || DEFAULT_ORDERS_CLOSE_TIME, DEFAULT_ORDERS_CLOSE_TIME)
    );
  } catch (_) {}
}

function getLocalAdminSnapshot() {
  return {
    categories: getMenuCategoriesPayload(),
    menu: getMenuCatalogPayload(),
    orders: loadOrderHistory(),
    ordersPaused,
    ordersOpenTime,
    ordersCloseTime
  };
}

async function loginAdmin(username, password) {
  try {
    await requestJson(ADMIN_LOGIN_ENDPOINT, {
      method: 'POST',
      body: JSON.stringify({
        username: String(username || '').trim(),
        password: String(password || '')
      })
    });
    markServerAdminSessionActive();
    return { mode: ADMIN_SESSION_MODE_SERVER };
  } catch (error) {
    const canFallbackToLocal =
      isLocalAdminCredential(username, password) &&
      (!Number.isInteger(error?.status) || error.status >= 500);
    if (!canFallbackToLocal) {
      throw error;
    }
    markLocalAdminSessionActive();
    return { mode: ADMIN_SESSION_MODE_LOCAL };
  }
}

async function syncAdminStateFromServer() {
  if (adminSessionMode === ADMIN_SESSION_MODE_LOCAL || isLocalAdminSessionActive()) {
    const snapshot = getLocalAdminSnapshot();
    persistAdminServerSnapshot(snapshot);
    return snapshot;
  }
  const snapshot = await requestJson(ADMIN_STATE_ENDPOINT, { method: 'GET' });
  markServerAdminSessionActive();
  persistAdminServerSnapshot(snapshot);
  return snapshot;
}

async function saveApplicationState() {
  persistMenuCategoriesToLocalStorage();
  persistMenuCatalogToLocalStorage();
  persistOrdersPausedToLocalStorage();
  persistOrdersScheduleToLocalStorage();
  if (adminSessionMode === ADMIN_SESSION_MODE_LOCAL || isLocalAdminSessionActive()) {
    const snapshot = getLocalAdminSnapshot();
    persistAdminServerSnapshot(snapshot);
    loadStateFromLocalStorage();
    return snapshot;
  }
  const snapshot = await requestJson(ADMIN_STATE_ENDPOINT, {
    method: 'PUT',
    body: JSON.stringify({
      categories: getMenuCategoriesPayload(),
      menu: getMenuCatalogPayload(),
      ordersPaused,
      ordersOpenTime,
      ordersCloseTime
    })
  });
  persistAdminServerSnapshot(snapshot);
  loadStateFromLocalStorage();
  return snapshot;
}

function startAdminStateRefresh() {
  if (adminStateRefreshTimerId !== null) {
    window.clearInterval(adminStateRefreshTimerId);
  }
  if (adminSessionMode === ADMIN_SESSION_MODE_LOCAL || isLocalAdminSessionActive()) {
    adminStateRefreshTimerId = null;
    return;
  }
  adminStateRefreshTimerId = window.setInterval(() => {
    if (!adminAuthenticated) {
      return;
    }
    void syncAdminStateFromServer()
      .then(() => {
        loadStateFromLocalStorage();
        refreshAdminPanel();
      })
      .catch((error) => {
        if (error?.status === 401) {
          clearAdminSessionState();
          showAdminLoginView();
        }
      });
  }, 15000);
}

async function restoreAdminStateFromServer() {
  await syncAdminStateFromServer();
  loadStateFromLocalStorage();
  refreshAdminPanel();
}

function applyMenuCategoriesSnapshot(savedCategories) {
  menuCategories = DEFAULT_MENU_CATEGORIES.map((category) => ({ ...category }));
  if (!Array.isArray(savedCategories)) {
    return;
  }
  const normalizedCategories = [];
  const usedIds = new Set();
  savedCategories.forEach((savedCategory) => {
    const id = normalizeCategoryId(savedCategory?.id || savedCategory?.value || savedCategory);
    if (!id || usedIds.has(id)) {
      return;
    }
    normalizedCategories.push({
      id,
      label: formatCategoryLabel(savedCategory?.label || savedCategory?.name || categoryLabelFromId(id)),
      hidden: Boolean(savedCategory?.hidden)
    });
    usedIds.add(id);
  });
  if (normalizedCategories.length > 0) {
    menuCategories = normalizedCategories;
  }
}

function loadMenuCategoriesState() {
  try {
    const raw = localStorage.getItem(MENU_CATEGORIES_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    applyMenuCategoriesSnapshot(Array.isArray(parsed) ? parsed : null);
  } catch (_) {
    applyMenuCategoriesSnapshot(null);
  }
}

function applyMenuCatalogSnapshot(savedItems) {
  if (!Array.isArray(savedItems)) {
    resetMenuCatalogToSeed();
    return;
  }
  const normalizedItems = [];
  const usedIds = new Set();
  savedItems.forEach((savedItem, index) => {
    const fallbackId = `item-${index + 1}`;
    const candidateId = String(savedItem?.id || fallbackId).trim() || fallbackId;
    const itemId = usedIds.has(candidateId) ? `${candidateId}-${index + 1}` : candidateId;
    usedIds.add(itemId);
    const unitPrice = parseBRL(savedItem?.unitPrice);
    const categoryId = ensureCategoryExists(
      savedItem?.category,
      savedItem?.categoryLabel || categoryLabelFromId(savedItem?.category)
    );
    normalizedItems.push({
      id: itemId,
      category: normalizeMenuCategory(categoryId, getDefaultCategoryId()),
      title: sanitizeMenuText(savedItem?.title, `Item ${index + 1}`),
      ingredients: sanitizeMenuText(savedItem?.ingredients, 'Ingredientes nao informados.'),
      unitPrice,
      priceText: formatBRL(unitPrice),
      hidden: Boolean(savedItem?.hidden),
      outOfStock: Boolean(savedItem?.outOfStock)
    });
  });
  menuCatalog.length = 0;
  menuById.clear();
  normalizedItems.forEach((item) => {
    menuCatalog.push(item);
    menuById.set(item.id, item);
  });
}

function loadMenuCatalogState() {
  try {
    const raw = localStorage.getItem(MENU_CATALOG_STORAGE_KEY);
    if (!raw) {
      resetMenuCatalogToSeed();
      return;
    }
    applyMenuCatalogSnapshot(JSON.parse(raw));
  } catch (_) {
    resetMenuCatalogToSeed();
  }
}

function loadOrdersPausedState() {
  try {
    ordersPaused = localStorage.getItem(ORDERS_PAUSED_STORAGE_KEY) === '1';
  } catch (_) {
    ordersPaused = false;
  }
}

function loadOrdersScheduleState() {
  try {
    const hasNewConfig =
      localStorage.getItem(ORDERS_OPEN_TIME_STORAGE_KEY) !== null ||
      localStorage.getItem(ORDERS_CLOSE_TIME_STORAGE_KEY) !== null;
    if (hasNewConfig) {
      ordersOpenTime = normalizeTimeValue(
        localStorage.getItem(ORDERS_OPEN_TIME_STORAGE_KEY) || DEFAULT_ORDERS_OPEN_TIME,
        DEFAULT_ORDERS_OPEN_TIME
      );
      ordersCloseTime = normalizeTimeValue(
        localStorage.getItem(ORDERS_CLOSE_TIME_STORAGE_KEY) || DEFAULT_ORDERS_CLOSE_TIME,
        DEFAULT_ORDERS_CLOSE_TIME
      );
      return;
    }
    ordersOpenTime = DEFAULT_ORDERS_OPEN_TIME;
    ordersCloseTime = normalizeTimeValue(
      localStorage.getItem(LEGACY_ORDERS_CUTOFF_TIME_STORAGE_KEY) || DEFAULT_ORDERS_CLOSE_TIME,
      DEFAULT_ORDERS_CLOSE_TIME
    );
  } catch (_) {
    ordersOpenTime = DEFAULT_ORDERS_OPEN_TIME;
    ordersCloseTime = DEFAULT_ORDERS_CLOSE_TIME;
  }
}

function loadStateFromLocalStorage() {
  loadMenuCategoriesState();
  loadMenuCatalogState();
  loadOrdersPausedState();
  loadOrdersScheduleState();
  menuCatalog.forEach((item) => {
    ensureCategoryExists(item.category, categoryLabelFromId(item.category));
  });
}

function createNextMenuItemId() {
  const nextIndex =
    menuCatalog.reduce((max, item) => {
      const match = /^item-(\d+)$/.exec(item.id);
      const value = match ? Number.parseInt(match[1], 10) : 0;
      return Number.isInteger(value) ? Math.max(max, value) : max;
    }, 0) + 1;
  return `item-${nextIndex}`;
}

function renderCategoryOptions(selectElement, selectedId) {
  if (!selectElement) {
    return;
  }
  const fallbackCategory = getDefaultCategoryId();
  const nextSelected = normalizeMenuCategory(selectedId || selectElement.value, fallbackCategory);
  selectElement.innerHTML = '';
  menuCategories.forEach((category) => {
    const option = document.createElement('option');
    option.value = category.id;
    option.textContent = category.hidden ? `${category.label} (oculto)` : category.label;
    option.selected = category.id === nextSelected;
    selectElement.appendChild(option);
  });
  selectElement.value = nextSelected;
}

function renderAdminMenuEditor() {
  if (!adminMenuEditor) {
    return;
  }
  adminMenuEditor.innerHTML = '';
  if (menuCatalog.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'owner-status owner-status-soft';
    empty.textContent = 'Nenhum item no cardapio. Use o formulario acima para adicionar o primeiro item.';
    adminMenuEditor.appendChild(empty);
    return;
  }
  menuCatalog.forEach((item) => {
    const editor = document.createElement('article');
    editor.className = 'admin-item-editor';
    editor.dataset.itemId = item.id;

    const head = document.createElement('div');
    head.className = 'admin-item-head';
    const title = document.createElement('h3');
    title.className = 'admin-item-title';
    title.textContent = item.title;
    const meta = document.createElement('p');
    meta.className = 'admin-item-meta';
    meta.textContent =
      `${getCategoryLabel(item.category)}` +
      `${item.hidden ? ' • Item oculto' : ''}` +
      `${item.outOfStock ? ' • Em falta' : ''}`;
    head.append(title, meta);

    const grid = document.createElement('div');
    grid.className = 'admin-editor-grid';
    const categoryField = document.createElement('label');
    categoryField.className = 'field';
    const categoryLabel = document.createElement('span');
    categoryLabel.textContent = 'Categoria';
    const categorySelect = document.createElement('select');
    categorySelect.dataset.field = 'category';
    menuCategories.forEach((category) => {
      const option = document.createElement('option');
      option.value = category.id;
      option.textContent = category.hidden ? `${category.label} (oculto)` : category.label;
      option.selected = category.id === item.category;
      categorySelect.appendChild(option);
    });
    categoryField.append(categoryLabel, categorySelect);

    const priceField = document.createElement('label');
    priceField.className = 'field';
    const priceLabel = document.createElement('span');
    priceLabel.textContent = 'Preco';
    const priceInput = document.createElement('input');
    priceInput.type = 'text';
    priceInput.dataset.field = 'price';
    priceInput.setAttribute('inputmode', 'decimal');
    priceInput.value = formatPriceInputValue(item.unitPrice);
    priceField.append(priceLabel, priceInput);
    grid.append(categoryField, priceField);

    const titleField = document.createElement('label');
    titleField.className = 'field';
    const titleText = document.createElement('span');
    titleText.textContent = 'Nome do item';
    const titleInput = document.createElement('input');
    titleInput.type = 'text';
    titleInput.dataset.field = 'title';
    titleInput.value = item.title;
    titleField.append(titleText, titleInput);

    const ingredientsField = document.createElement('label');
    ingredientsField.className = 'field';
    const ingredientsLabel = document.createElement('span');
    ingredientsLabel.textContent = 'Ingredientes';
    const ingredientsInput = document.createElement('textarea');
    ingredientsInput.rows = 3;
    ingredientsInput.dataset.field = 'ingredients';
    ingredientsInput.value = item.ingredients;
    ingredientsField.append(ingredientsLabel, ingredientsInput);

    const actions = document.createElement('div');
    actions.className = 'admin-editor-actions';
    const saveButton = document.createElement('button');
    saveButton.type = 'button';
    saveButton.className = 'owner-toggle';
    saveButton.dataset.action = 'save-menu-item';
    saveButton.textContent = 'Salvar item';
    const toggleOutOfStockButton = document.createElement('button');
    toggleOutOfStockButton.type = 'button';
    toggleOutOfStockButton.className = 'owner-toggle';
    toggleOutOfStockButton.dataset.action = 'toggle-out-of-stock';
    toggleOutOfStockButton.textContent = item.outOfStock ? 'Marcar disponivel' : 'Marcar em falta';
    const toggleHiddenButton = document.createElement('button');
    toggleHiddenButton.type = 'button';
    toggleHiddenButton.className = 'owner-toggle';
    toggleHiddenButton.dataset.action = 'toggle-menu-visibility';
    toggleHiddenButton.textContent = item.hidden ? 'Mostrar item' : 'Ocultar item';
    const removeButton = document.createElement('button');
    removeButton.type = 'button';
    removeButton.className = 'owner-toggle';
    removeButton.dataset.action = 'remove-menu-item';
    removeButton.textContent = 'Remover item';
    actions.append(saveButton, toggleOutOfStockButton, toggleHiddenButton, removeButton);

    editor.append(head, grid, titleField, ingredientsField, actions);
    adminMenuEditor.appendChild(editor);
  });
}

function renderAdminCategoryEditor() {
  if (!adminCategoryEditor) {
    return;
  }
  adminCategoryEditor.innerHTML = '';
  if (menuCategories.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'owner-status owner-status-soft';
    empty.textContent = 'Nenhum menu cadastrado.';
    adminCategoryEditor.appendChild(empty);
    return;
  }
  menuCategories.forEach((category) => {
    const editor = document.createElement('article');
    editor.className = 'admin-item-editor';
    editor.dataset.categoryId = category.id;
    const head = document.createElement('div');
    head.className = 'admin-item-head';
    const title = document.createElement('h3');
    title.className = 'admin-item-title';
    title.textContent = category.label;
    const meta = document.createElement('p');
    meta.className = 'admin-item-meta';
    meta.textContent = `${menuCatalog.filter((item) => item.category === category.id).length} item(ns)${
      category.hidden ? ' • Oculto na pagina' : ''
    }`;
    head.append(title, meta);
    const actions = document.createElement('div');
    actions.className = 'admin-editor-actions';
    const toggleButton = document.createElement('button');
    toggleButton.type = 'button';
    toggleButton.className = 'owner-toggle';
    toggleButton.dataset.action = 'toggle-category-visibility';
    toggleButton.textContent = category.hidden ? 'Mostrar menu' : 'Ocultar menu';
    const removeButton = document.createElement('button');
    removeButton.type = 'button';
    removeButton.className = 'owner-toggle';
    removeButton.dataset.action = 'remove-category';
    removeButton.textContent = 'Remover menu';
    actions.append(toggleButton, removeButton);
    editor.append(head, actions);
    adminCategoryEditor.appendChild(editor);
  });
}

function loadOrderHistory() {
  try {
    const raw = localStorage.getItem(ORDER_HISTORY_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map((entry) => normalizeOrderHistoryEntry(entry)) : [];
  } catch (_) {
    return [];
  }
}

function persistOrderHistory(history) {
  try {
    localStorage.setItem(
      ORDER_HISTORY_STORAGE_KEY,
      JSON.stringify(history.map((entry) => normalizeOrderHistoryEntry(entry)).slice(0, 200))
    );
  } catch (_) {}
}

async function setOrderReadyStatus(orderId, isReady) {
  if (adminSessionMode === ADMIN_SESSION_MODE_LOCAL || isLocalAdminSessionActive()) {
    const history = loadOrderHistory();
    let orderFound = false;
    const nextHistory = history.map((entry) => {
      if (entry?.id !== orderId) {
        return normalizeOrderHistoryEntry(entry);
      }
      orderFound = true;
      return normalizeOrderHistoryEntry({
        ...entry,
        status: isReady ? ORDER_STATUS_READY : ORDER_STATUS_PENDING,
        readyAt: isReady ? new Date().toISOString() : null
      });
    });
    if (!orderFound) {
      const error = new Error('Pedido nao encontrado.');
      error.status = 404;
      throw error;
    }
    persistOrderHistory(nextHistory);
    persistAdminServerSnapshot(getLocalAdminSnapshot());
    loadStateFromLocalStorage();
    return true;
  }
  const snapshot = await requestJson(ADMIN_ORDERS_ENDPOINT, {
    method: 'PATCH',
    body: JSON.stringify({ orderId, isReady })
  });
  persistAdminServerSnapshot(snapshot);
  loadStateFromLocalStorage();
  return true;
}

async function removeOrderById(orderId) {
  if (adminSessionMode === ADMIN_SESSION_MODE_LOCAL || isLocalAdminSessionActive()) {
    const history = loadOrderHistory();
    const orderToRemove = history.find((entry) => entry?.id === orderId);
    if (!orderToRemove) {
      const error = new Error('Pedido nao encontrado.');
      error.status = 404;
      throw error;
    }
    if (normalizeOrderStatus(orderToRemove.status) !== ORDER_STATUS_READY) {
      const error = new Error('So e possivel apagar pedidos que ja estao prontos.');
      error.status = 400;
      throw error;
    }
    const nextHistory = history.filter((entry) => entry?.id !== orderId);
    persistOrderHistory(nextHistory);
    persistAdminServerSnapshot(getLocalAdminSnapshot());
    loadStateFromLocalStorage();
    return true;
  }
  const snapshot = await requestJson(ADMIN_ORDERS_ENDPOINT, {
    method: 'DELETE',
    body: JSON.stringify({ orderId })
  });
  persistAdminServerSnapshot(snapshot);
  loadStateFromLocalStorage();
  return true;
}

function renderOrdersList() {
  if (!adminOrdersList || !adminOrdersStatus) {
    return;
  }
  const orders = loadOrderHistory()
    .slice()
    .sort((left, right) => new Date(right?.createdAt || 0).getTime() - new Date(left?.createdAt || 0).getTime());
  adminOrdersList.innerHTML = '';
  if (orders.length === 0) {
    adminOrdersStatus.textContent = 'Nenhum pedido recebido ainda.';
    const empty = document.createElement('p');
    empty.className = 'owner-status owner-status-soft';
    empty.textContent = 'Quando um cliente enviar o pedido para o WhatsApp, ele sera listado aqui.';
    adminOrdersList.appendChild(empty);
    return;
  }
  const readyCount = orders.filter((order) => order.status === ORDER_STATUS_READY).length;
  const pendingCount = orders.length - readyCount;
  adminOrdersStatus.textContent =
    `${orders.length} pedido(s) encontrados. ${pendingCount} em preparo e ${readyCount} pronto(s). ` +
    `Ultimo recebido em ${formatDateTime(orders[0]?.createdAt)}.`;
  orders.forEach((order) => {
    const card = document.createElement('article');
    card.className = 'admin-order-card';
    const head = document.createElement('div');
    head.className = 'admin-order-head';
    const title = document.createElement('div');
    const customer = document.createElement('h3');
    customer.className = 'admin-item-title';
    customer.textContent = sanitizeMenuText(order?.customerName, 'Cliente nao informado');
    const pickup = document.createElement('p');
    pickup.className = 'admin-item-meta';
    pickup.textContent = `Retirada: ${formatPickupTime(order?.pickupTime)}`;
    title.append(customer, pickup);
    const meta = document.createElement('p');
    meta.className = 'admin-order-meta';
    meta.textContent = `Recebido: ${formatDateTime(order?.createdAt)}\nTotal: ${sanitizeMenuText(
      order?.totalFormatted,
      formatBRL(parseBRL(order?.total))
    )}`;
    head.append(title, meta);
    const statusRow = document.createElement('div');
    statusRow.className = 'admin-order-status-row';
    const isReady = order.status === ORDER_STATUS_READY;
    const statusBadge = document.createElement('span');
    statusBadge.className = `admin-order-badge ${isReady ? 'is-ready' : 'is-pending'}`;
    statusBadge.textContent =
      isReady && order.readyAt ? `Pronto desde ${formatDateTime(order.readyAt)}` : isReady ? 'Pronto' : 'Em preparo';
    const toggleStatusButton = document.createElement('button');
    toggleStatusButton.type = 'button';
    toggleStatusButton.className = 'owner-toggle admin-order-toggle';
    toggleStatusButton.dataset.action = 'toggle-order-ready';
    toggleStatusButton.dataset.orderId = String(order?.id || '');
    toggleStatusButton.dataset.nextReady = isReady ? '0' : '1';
    toggleStatusButton.textContent = isReady ? 'Voltar para preparo' : 'Marcar como pronto';
    const deleteOrderButton = document.createElement('button');
    deleteOrderButton.type = 'button';
    deleteOrderButton.className = 'owner-toggle admin-order-toggle admin-order-delete';
    deleteOrderButton.dataset.action = 'remove-ready-order';
    deleteOrderButton.dataset.orderId = String(order?.id || '');
    deleteOrderButton.disabled = !isReady;
    deleteOrderButton.title = isReady ? 'Apagar pedido pronto' : 'So e possivel apagar depois de marcar como pronto';
    deleteOrderButton.setAttribute('aria-label', isReady ? 'Apagar pedido pronto' : 'Apagar pedido indisponivel');
    deleteOrderButton.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
      '<path d="M9 3h6l1 2h4v2H4V5h4l1-2zm1 6h2v8h-2V9zm4 0h2v8h-2V9zM7 9h2v8H7V9zm1 12a2 2 0 0 1-2-2V8h12v11a2 2 0 0 1-2 2H8z"></path>' +
      '</svg>';
    const statusActions = document.createElement('div');
    statusActions.className = 'admin-order-actions';
    statusActions.append(toggleStatusButton, deleteOrderButton);
    statusRow.append(statusBadge, statusActions);
    const items = document.createElement('div');
    items.className = 'admin-order-items';
    const orderItems = Array.isArray(order?.items) ? order.items : [];
    orderItems.forEach((item) => {
      const itemCard = document.createElement('article');
      itemCard.className = 'admin-order-item';
      const itemTitle = document.createElement('p');
      itemTitle.className = 'admin-order-item-title';
      itemTitle.textContent = `${sanitizeMenuText(item?.title, 'Item')} x${Math.max(
        1,
        Number.parseInt(item?.quantity, 10) || 1
      )}`;
      const itemIngredients = document.createElement('p');
      itemIngredients.className = 'admin-order-item-copy';
      itemIngredients.textContent = `Ingredientes: ${sanitizeMenuText(item?.ingredients, 'Nao informados.')}`;
      const itemTotal = document.createElement('p');
      itemTotal.className = 'admin-order-item-copy';
      itemTotal.textContent = `Subtotal: ${sanitizeMenuText(
        item?.totalFormatted,
        formatBRL(parseBRL(item?.totalPrice))
      )}`;
      itemCard.append(itemTitle, itemIngredients, itemTotal);
      const note = String(item?.note || '').trim();
      if (note) {
        const itemNote = document.createElement('p');
        itemNote.className = 'admin-order-item-copy';
        itemNote.textContent = `Obs. item: ${note}`;
        itemCard.appendChild(itemNote);
      }
      items.appendChild(itemCard);
    });
    card.append(head, statusRow, items);
    const generalNotes = String(order?.notes || '').trim();
    if (generalNotes) {
      const note = document.createElement('p');
      note.className = 'owner-status owner-status-soft';
      note.textContent = `Observacao geral: ${generalNotes}`;
      card.appendChild(note);
    }
    adminOrdersList.appendChild(card);
  });
}

function applyAdminScheduleDraft() {
  if (ordersOpenTimeInput) {
    ordersOpenTime = normalizeTimeValue(ordersOpenTimeInput.value, DEFAULT_ORDERS_OPEN_TIME);
    ordersOpenTimeInput.value = ordersOpenTime;
  }
  if (ordersCloseTimeInput) {
    ordersCloseTime = normalizeTimeValue(ordersCloseTimeInput.value, DEFAULT_ORDERS_CLOSE_TIME);
    ordersCloseTimeInput.value = ordersCloseTime;
  }
}

function collectAdminMenuEditorDrafts() {
  if (!adminMenuEditor) {
    return [];
  }
  const editors = Array.from(adminMenuEditor.querySelectorAll('.admin-item-editor[data-item-id]'));
  return editors.map((editor) => {
    const itemId = String(editor.dataset.itemId || '').trim();
    const item = menuById.get(itemId);
    if (!item) {
      return null;
    }
    const categoryInput = editor.querySelector('[data-field="category"]');
    const titleInput = editor.querySelector('[data-field="title"]');
    const priceInput = editor.querySelector('[data-field="price"]');
    const ingredientsInput = editor.querySelector('[data-field="ingredients"]');
    const rawPrice = typeof priceInput?.value === 'string' ? priceInput.value.trim() : '';
    if (!/\d/.test(rawPrice)) {
      const error = new Error(`Informe um preco valido para "${item.title}".`);
      error.isValidationError = true;
      error.panel = 'menu';
      error.field = priceInput || null;
      throw error;
    }
    return {
      item,
      category: normalizeMenuCategory(categoryInput?.value, item.category),
      title: sanitizeMenuText(titleInput?.value, item.title),
      ingredients: sanitizeMenuText(ingredientsInput?.value, item.ingredients),
      unitPrice: parseBRL(rawPrice)
    };
  }).filter(Boolean);
}

function applyAdminMenuEditorDrafts() {
  const drafts = collectAdminMenuEditorDrafts();
  drafts.forEach((draft) => {
    draft.item.category = draft.category;
    draft.item.title = draft.title;
    draft.item.ingredients = draft.ingredients;
    draft.item.unitPrice = draft.unitPrice;
    draft.item.priceText = formatBRL(draft.unitPrice);
  });
}

async function saveAllAdminChanges() {
  if (!adminAuthenticated) {
    return;
  }
  resetAdminSaveAllStatus();
  if (adminSaveAllButton) {
    adminSaveAllButton.disabled = true;
  }
  try {
    applyAdminScheduleDraft();
    applyAdminMenuEditorDrafts();
    await saveApplicationState();
    refreshAdminPanel();
    setAdminSaveAllStatus('Todas as alteracoes do painel foram salvas.');
  } catch (error) {
    if (error?.isValidationError) {
      if (error?.panel === 'menu') {
        setAdminPanel('menu');
        if (adminMenuStatus) {
          adminMenuStatus.textContent = error.message;
        }
      }
      error?.field?.focus?.();
      setAdminSaveAllStatus(error?.message || 'Revise os campos antes de salvar.', true);
      return;
    }
    await restoreAdminStateFromServer().catch(() => {});
    setAdminSaveAllStatus(describeRequestFailure(error, 'Nao foi possivel salvar tudo agora.'), true);
  } finally {
    if (adminSaveAllButton) {
      adminSaveAllButton.disabled = false;
    }
  }
}

function syncAdminScheduleInputs() {
  if (!ordersOpenTimeInput || !ordersCloseTimeInput) {
    return;
  }
  ordersOpenTimeInput.value = ordersOpenTime;
  ordersCloseTimeInput.value = ordersCloseTime;
}

function updateScheduleStatus() {
  if (!ordersScheduleStatus) {
    return;
  }
  const windowLabel = getScheduleWindowLabel();
  ordersScheduleStatus.textContent = isOutsideScheduleNow()
    ? `Horario automatico ativo. Pedidos bloqueados agora (janela: ${windowLabel}).`
    : `Horario automatico ativo. Pedidos abertos agora (janela: ${windowLabel}).`;
}

function updateAdminControlStatus() {
  if (!ordersControlStatus || !pauseOnlineOrdersButton || !resumeOnlineOrdersButton) {
    updateScheduleStatus();
    return;
  }
  if (ordersPaused) {
    ordersControlStatus.textContent = 'Status atual: pedidos online em espera (pausa manual).';
    pauseOnlineOrdersButton.classList.add('is-active-pause');
    pauseOnlineOrdersButton.classList.remove('is-active-resume');
    resumeOnlineOrdersButton.classList.remove('is-active-resume', 'is-active-pause');
  } else if (isOutsideScheduleNow()) {
    ordersControlStatus.textContent = `Status atual: pedidos bloqueados por horario (${getScheduleWindowLabel()}).`;
    pauseOnlineOrdersButton.classList.remove('is-active-pause', 'is-active-resume');
    resumeOnlineOrdersButton.classList.remove('is-active-resume', 'is-active-pause');
  } else {
    ordersControlStatus.textContent = `Status atual: pedidos liberados na janela ${getScheduleWindowLabel()}.`;
    resumeOnlineOrdersButton.classList.add('is-active-resume');
    resumeOnlineOrdersButton.classList.remove('is-active-pause');
    pauseOnlineOrdersButton.classList.remove('is-active-pause', 'is-active-resume');
  }
  updateScheduleStatus();
}

function refreshAdminPanel() {
  syncAdminScheduleInputs();
  updateAdminControlStatus();
  renderCategoryOptions(adminNewCategoryInput, adminNewCategoryInput?.value);
  if (activeAdminPanel === 'menu') {
    renderAdminMenuEditor();
  }
  if (activeAdminPanel === 'categories') {
    renderAdminCategoryEditor();
  }
  if (activeAdminPanel === 'orders') {
    renderOrdersList();
  }
}

function setAdminPanel(panelName) {
  if (panelName === 'orders' && adminOrdersPanel) {
    activeAdminPanel = 'orders';
  } else if (panelName === 'menu' && adminMenuPanel) {
    activeAdminPanel = 'menu';
  } else if (panelName === 'categories' && adminCategoriesPanel) {
    activeAdminPanel = 'categories';
  } else {
    activeAdminPanel = 'schedule';
  }
  adminTabButtons.forEach((button) => {
    const isActive = button.dataset.panel === activeAdminPanel;
    button.classList.toggle('is-active', isActive);
    button.setAttribute('aria-selected', String(isActive));
    button.tabIndex = isActive ? 0 : -1;
  });
  if (adminSchedulePanel) {
    adminSchedulePanel.hidden = activeAdminPanel !== 'schedule';
  }
  if (adminOrdersPanel) {
    adminOrdersPanel.hidden = activeAdminPanel !== 'orders';
  }
  if (adminCategoriesPanel) {
    adminCategoriesPanel.hidden = activeAdminPanel !== 'categories';
  }
  if (adminMenuPanel) {
    adminMenuPanel.hidden = activeAdminPanel !== 'menu';
  }
  if (activeAdminPanel === 'orders') {
    renderOrdersList();
    return;
  }
  if (activeAdminPanel === 'categories') {
    if (adminCategoryStatus) {
      adminCategoryStatus.textContent = 'Crie uma categoria e depois use no cadastro de itens.';
    }
    renderAdminCategoryEditor();
    adminNewCategoryNameInput?.focus();
    return;
  }
  if (activeAdminPanel === 'menu') {
    if (adminMenuStatus) {
      adminMenuStatus.textContent = 'Selecione um item e salve as alteracoes.';
    }
    renderCategoryOptions(adminNewCategoryInput, adminNewCategoryInput?.value);
    renderAdminMenuEditor();
  }
}

function setRemovalStatus(type, message) {
  if (type === 'menu-item') {
    if (adminMenuStatus) {
      adminMenuStatus.textContent = message;
    }
    return;
  }
  if (adminCategoryStatus) {
    adminCategoryStatus.textContent = message;
  }
}

function openAdminCategoryRemoveModal(category) {
  if (!adminCategoryRemoveModal || !category) {
    return;
  }
  lastAdminRemovalTrigger =
    document.activeElement && typeof document.activeElement.focus === 'function' ? document.activeElement : null;
  pendingRemovalContext = { type: 'category', id: category.id };
  if (adminCategoryRemoveMessage) {
    adminCategoryRemoveMessage.textContent =
      `Voce esta removendo o menu "${category.label}". Todos os itens dessa categoria tambem serao removidos.`;
  }
  adminCategoryRemoveForm?.reset();
  if (adminCategoryRemoveError) {
    adminCategoryRemoveError.hidden = true;
  }
  adminCategoryRemoveModal.classList.add('is-open');
  adminCategoryRemoveModal.setAttribute('aria-hidden', 'false');
  adminCategoryRemovePasswordInput?.focus();
}

function openAdminMenuItemRemoveModal(item) {
  if (!adminCategoryRemoveModal || !item) {
    return;
  }
  lastAdminRemovalTrigger =
    document.activeElement && typeof document.activeElement.focus === 'function' ? document.activeElement : null;
  pendingRemovalContext = { type: 'menu-item', id: item.id };
  if (adminCategoryRemoveMessage) {
    adminCategoryRemoveMessage.textContent = `Voce esta removendo o item "${item.title}" do cardapio.`;
  }
  adminCategoryRemoveForm?.reset();
  if (adminCategoryRemoveError) {
    adminCategoryRemoveError.hidden = true;
  }
  adminCategoryRemoveModal.classList.add('is-open');
  adminCategoryRemoveModal.setAttribute('aria-hidden', 'false');
  adminCategoryRemovePasswordInput?.focus();
}

function closeAdminCategoryRemoveModal() {
  if (!adminCategoryRemoveModal) {
    return;
  }
  const wasOpen = adminCategoryRemoveModal.classList.contains('is-open');
  const focusTarget = lastAdminRemovalTrigger;
  lastAdminRemovalTrigger = null;
  adminCategoryRemoveModal.classList.remove('is-open');
  adminCategoryRemoveModal.setAttribute('aria-hidden', 'true');
  pendingRemovalContext = null;
  adminCategoryRemoveForm?.reset();
  if (adminCategoryRemoveError) {
    adminCategoryRemoveError.hidden = true;
  }
  if (wasOpen && focusTarget && document.contains(focusTarget)) {
    focusTarget.focus();
  }
}

function openAdminOrderRemoveModal(order) {
  if (!adminOrderRemoveModal || !order) {
    return;
  }
  lastAdminOrderRemovalTrigger =
    document.activeElement && typeof document.activeElement.focus === 'function' ? document.activeElement : null;
  pendingOrderRemovalId = String(order.id || '').trim() || null;
  if (adminOrderRemoveMessage) {
    adminOrderRemoveMessage.textContent =
      `Voce esta ciente que deseja apagar o pedido pronto de "${sanitizeMenuText(order.customerName, 'Cliente nao informado')}"?`;
  }
  adminOrderRemoveModal.classList.add('is-open');
  adminOrderRemoveModal.setAttribute('aria-hidden', 'false');
  adminOrderRemoveForm?.querySelector('button[type="submit"]')?.focus();
}

function closeAdminOrderRemoveModal() {
  if (!adminOrderRemoveModal) {
    return;
  }
  const wasOpen = adminOrderRemoveModal.classList.contains('is-open');
  const focusTarget = lastAdminOrderRemovalTrigger;
  lastAdminOrderRemovalTrigger = null;
  adminOrderRemoveModal.classList.remove('is-open');
  adminOrderRemoveModal.setAttribute('aria-hidden', 'true');
  pendingOrderRemovalId = null;
  if (wasOpen && focusTarget && document.contains(focusTarget)) {
    focusTarget.focus();
  }
}

async function removeCategoryAndItems(categoryId) {
  const category = menuCategories.find((item) => item.id === categoryId);
  if (!category) {
    return { success: false, message: 'Menu/categoria nao encontrado.' };
  }
  if (menuCategories.length <= 1) {
    return { success: false, message: 'Nao e possivel remover o ultimo menu/categoria.' };
  }
  let removedItemsCount = 0;
  for (let index = menuCatalog.length - 1; index >= 0; index -= 1) {
    if (menuCatalog[index].category !== category.id) {
      continue;
    }
    menuById.delete(menuCatalog[index].id);
    menuCatalog.splice(index, 1);
    removedItemsCount += 1;
  }
  menuCategories = menuCategories.filter((item) => item.id !== category.id);
  await saveApplicationState();
  refreshAdminPanel();
  return { success: true, categoryLabel: category.label, removedItemsCount };
}

async function removeMenuItemById(itemId) {
  const currentItem = menuById.get(itemId);
  if (!currentItem) {
    return { success: false, message: 'Item nao encontrado.' };
  }
  const itemIndex = menuCatalog.findIndex((item) => item.id === currentItem.id);
  if (itemIndex === -1) {
    return { success: false, message: 'Item nao encontrado.' };
  }
  menuCatalog.splice(itemIndex, 1);
  menuById.delete(currentItem.id);
  await saveApplicationState();
  refreshAdminPanel();
  return { success: true, itemTitle: currentItem.title };
}

function showAdminLoginView() {
  adminAuthenticated = false;
  resetAdminLoginError();
  resetAdminSaveAllStatus();
  closeAdminCategoryRemoveModal();
  closeAdminOrderRemoveModal();
  if (!adminLoginView || !adminControlView) {
    return;
  }
  adminLoginView.hidden = false;
  adminControlView.hidden = true;
  adminLoginView.style.display = 'block';
  adminControlView.style.display = 'none';
  if (adminUsernameInput) {
    adminUsernameInput.value = '';
  }
  if (adminPasswordInput) {
    adminPasswordInput.value = '';
  }
  if (pauseOnlineOrdersButton) {
    pauseOnlineOrdersButton.disabled = true;
  }
  if (resumeOnlineOrdersButton) {
    resumeOnlineOrdersButton.disabled = true;
  }
  if (ordersOpenTimeInput) {
    ordersOpenTimeInput.disabled = true;
  }
  if (ordersCloseTimeInput) {
    ordersCloseTimeInput.disabled = true;
  }
  if (saveOrdersScheduleButton) {
    saveOrdersScheduleButton.disabled = true;
  }
  if (adminSaveAllButton) {
    adminSaveAllButton.disabled = true;
  }
  setAdminPanel('schedule');
  adminUsernameInput?.focus();
}

function showAdminControlView() {
  adminAuthenticated = true;
  if (!adminLoginView || !adminControlView) {
    return;
  }
  adminLoginView.hidden = true;
  adminControlView.hidden = false;
  adminLoginView.style.display = 'none';
  adminControlView.style.display = 'grid';
  if (adminLoginError) {
    adminLoginError.hidden = true;
  }
  if (pauseOnlineOrdersButton) {
    pauseOnlineOrdersButton.disabled = false;
  }
  if (resumeOnlineOrdersButton) {
    resumeOnlineOrdersButton.disabled = false;
  }
  if (ordersOpenTimeInput) {
    ordersOpenTimeInput.disabled = false;
  }
  if (ordersCloseTimeInput) {
    ordersCloseTimeInput.disabled = false;
  }
  if (saveOrdersScheduleButton) {
    saveOrdersScheduleButton.disabled = false;
  }
  if (adminSaveAllButton) {
    adminSaveAllButton.disabled = false;
  }
  syncAdminScheduleInputs();
  updateAdminControlStatus();
  setAdminPanel(activeAdminPanel);
  startAdminStateRefresh();
}

if (closeAdminCategoryRemoveModalButton) {
  closeAdminCategoryRemoveModalButton.addEventListener('click', () => {
    const removalType = pendingRemovalContext?.type || 'category';
    closeAdminCategoryRemoveModal();
    setRemovalStatus(removalType, 'Remocao cancelada.');
  });
}

if (cancelAdminCategoryRemoveButton) {
  cancelAdminCategoryRemoveButton.addEventListener('click', () => {
    const removalType = pendingRemovalContext?.type || 'category';
    closeAdminCategoryRemoveModal();
    setRemovalStatus(removalType, 'Remocao cancelada.');
  });
}

if (adminCategoryRemoveModal) {
  adminCategoryRemoveModal.addEventListener('click', (event) => {
    if (event.target === adminCategoryRemoveModal) {
      const removalType = pendingRemovalContext?.type || 'category';
      closeAdminCategoryRemoveModal();
      setRemovalStatus(removalType, 'Remocao cancelada.');
    }
  });
}

if (adminOrderRemoveModal) {
  adminOrderRemoveModal.addEventListener('click', (event) => {
    if (event.target === adminOrderRemoveModal) {
      closeAdminOrderRemoveModal();
    }
  });
}

if (adminCategoryRemoveForm) {
  adminCategoryRemoveForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!adminAuthenticated || !pendingRemovalContext?.id) {
      closeAdminCategoryRemoveModal();
      return;
    }
    try {
      await verifyAdminPassword(String(adminCategoryRemovePasswordInput?.value || '').trim());
    } catch (_) {
      if (adminCategoryRemoveError) {
        adminCategoryRemoveError.hidden = false;
      }
      adminCategoryRemovePasswordInput?.focus();
      return;
    }
    const removalContext = pendingRemovalContext;
    let result;
    try {
      result =
        removalContext.type === 'menu-item'
          ? await removeMenuItemById(removalContext.id)
          : await removeCategoryAndItems(removalContext.id);
    } catch (error) {
      await restoreAdminStateFromServer().catch(() => {});
      closeAdminCategoryRemoveModal();
      setRemovalStatus(removalContext.type, describeRequestFailure(error, 'Nao foi possivel salvar essa remocao.'));
      return;
    }
    closeAdminCategoryRemoveModal();
    if (!result.success) {
      setRemovalStatus(removalContext.type, result.message);
      return;
    }
    if (removalContext.type === 'menu-item') {
      setRemovalStatus('menu-item', `${result.itemTitle} removido do cardapio.`);
      return;
    }
    setRemovalStatus(
      'category',
      `Menu "${result.categoryLabel}" removido com sucesso. ${result.removedItemsCount} item(ns) removido(s) junto.`
    );
  });
}

if (adminOrderRemoveForm) {
  adminOrderRemoveForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!adminAuthenticated || !pendingOrderRemovalId) {
      closeAdminOrderRemoveModal();
      return;
    }
    try {
      await removeOrderById(pendingOrderRemovalId);
    } catch (error) {
      if (adminOrdersStatus) {
        adminOrdersStatus.textContent = describeRequestFailure(error, 'Nao foi possivel apagar esse pedido.');
      }
      closeAdminOrderRemoveModal();
      return;
    }
    closeAdminOrderRemoveModal();
    renderOrdersList();
  });
}

if (adminCategoryRemovePasswordInput) {
  adminCategoryRemovePasswordInput.addEventListener('input', () => {
    if (adminCategoryRemoveError) {
      adminCategoryRemoveError.hidden = true;
    }
  });
}

adminTabButtons.forEach((button) => {
  button.addEventListener('click', () => {
    if (!adminAuthenticated) {
      return;
    }
    setAdminPanel(button.dataset.panel);
  });
});

if (adminOrdersList) {
  adminOrdersList.addEventListener('click', async (event) => {
    const actionButton = event.target.closest('button[data-action]');
    if (!actionButton || !adminAuthenticated) {
      return;
    }
    const orderId = String(actionButton.dataset.orderId || '').trim();
    if (!orderId) {
      return;
    }
    const action = actionButton.dataset.action;
    try {
      if (action === 'toggle-order-ready') {
        const nextReadyState = actionButton.dataset.nextReady === '1';
        await setOrderReadyStatus(orderId, nextReadyState);
      } else if (action === 'remove-ready-order') {
        const order = loadOrderHistory().find((entry) => String(entry?.id || '') === orderId);
        if (!order) {
          throw new Error('Pedido nao encontrado.');
        }
        openAdminOrderRemoveModal(order);
        return;
      } else {
        return;
      }
    } catch (error) {
      if (adminOrdersStatus) {
        adminOrdersStatus.textContent =
          action === 'remove-ready-order'
            ? describeRequestFailure(error, 'Nao foi possivel apagar esse pedido.')
            : describeRequestFailure(error, 'Nao foi possivel atualizar o status desse pedido.');
      }
      return;
    }
    renderOrdersList();
  });
}

if (adminCategoryEditor) {
  adminCategoryEditor.addEventListener('click', async (event) => {
    const actionButton = event.target.closest('button[data-action]');
    if (!actionButton || !adminAuthenticated) {
      return;
    }
    const editor = actionButton.closest('[data-category-id]');
    const categoryId = editor?.dataset.categoryId;
    const category = menuCategories.find((item) => item.id === categoryId);
    if (!category) {
      return;
    }
    const action = actionButton.dataset.action;
    if (action === 'toggle-category-visibility') {
      category.hidden = !category.hidden;
      try {
        await saveApplicationState();
      } catch (error) {
        await restoreAdminStateFromServer().catch(() => {});
        if (adminCategoryStatus) {
          adminCategoryStatus.textContent = describeRequestFailure(
            error,
            'Nao foi possivel salvar a visibilidade desse menu.'
          );
        }
        return;
      }
      refreshAdminPanel();
      if (adminCategoryStatus) {
        adminCategoryStatus.textContent = category.hidden
          ? `Menu "${category.label}" ocultado na pagina inicial.`
          : `Menu "${category.label}" visivel novamente na pagina inicial.`;
      }
      return;
    }
    if (action !== 'remove-category') {
      return;
    }
    if (menuCategories.length <= 1) {
      if (adminCategoryStatus) {
        adminCategoryStatus.textContent = 'Nao e possivel remover o ultimo menu/categoria.';
      }
      return;
    }
    openAdminCategoryRemoveModal(category);
  });
}

if (adminMenuEditor) {
  adminMenuEditor.addEventListener('click', async (event) => {
    const actionButton = event.target.closest('button[data-action]');
    if (!actionButton || !adminAuthenticated) {
      return;
    }
    const editor = actionButton.closest('.admin-item-editor');
    const itemId = editor?.dataset.itemId;
    const currentItem = itemId ? menuById.get(itemId) : null;
    if (!editor || !currentItem) {
      return;
    }
    const action = actionButton.dataset.action;
    if (action === 'remove-menu-item') {
      openAdminMenuItemRemoveModal(currentItem);
      return;
    }
    if (action === 'toggle-menu-visibility') {
      currentItem.hidden = !currentItem.hidden;
      try {
        await saveApplicationState();
      } catch (error) {
        await restoreAdminStateFromServer().catch(() => {});
        if (adminMenuStatus) {
          adminMenuStatus.textContent = describeRequestFailure(
            error,
            'Nao foi possivel salvar a visibilidade desse item.'
          );
        }
        return;
      }
      refreshAdminPanel();
      if (adminMenuStatus) {
        adminMenuStatus.textContent = currentItem.hidden
          ? `${currentItem.title} foi ocultado do cardapio do cliente.`
          : `${currentItem.title} voltou a aparecer no cardapio do cliente.`;
      }
      return;
    }
    if (action === 'toggle-out-of-stock') {
      currentItem.outOfStock = !currentItem.outOfStock;
      try {
        await saveApplicationState();
      } catch (error) {
        await restoreAdminStateFromServer().catch(() => {});
        if (adminMenuStatus) {
          adminMenuStatus.textContent = describeRequestFailure(
            error,
            'Nao foi possivel salvar o status de estoque desse item.'
          );
        }
        return;
      }
      refreshAdminPanel();
      if (adminMenuStatus) {
        adminMenuStatus.textContent = currentItem.outOfStock
          ? `${currentItem.title} marcado como em falta no cardapio do cliente.`
          : `${currentItem.title} marcado como disponivel no cardapio do cliente.`;
      }
      return;
    }
    if (action !== 'save-menu-item') {
      return;
    }
    const categoryInput = editor.querySelector('[data-field="category"]');
    const titleInput = editor.querySelector('[data-field="title"]');
    const priceInput = editor.querySelector('[data-field="price"]');
    const ingredientsInput = editor.querySelector('[data-field="ingredients"]');
    const rawPrice = typeof priceInput?.value === 'string' ? priceInput.value.trim() : '';
    if (!/\d/.test(rawPrice)) {
      if (adminMenuStatus) {
        adminMenuStatus.textContent = 'Informe um preco valido para salvar o item.';
      }
      return;
    }
    currentItem.category = normalizeMenuCategory(categoryInput?.value, currentItem.category);
    currentItem.title = sanitizeMenuText(titleInput?.value, currentItem.title);
    currentItem.ingredients = sanitizeMenuText(ingredientsInput?.value, currentItem.ingredients);
    currentItem.unitPrice = parseBRL(rawPrice);
    currentItem.priceText = formatBRL(currentItem.unitPrice);
    try {
      await saveApplicationState();
    } catch (error) {
      await restoreAdminStateFromServer().catch(() => {});
      if (adminMenuStatus) {
        adminMenuStatus.textContent = describeRequestFailure(error, 'Nao foi possivel salvar esse item.');
      }
      return;
    }
    refreshAdminPanel();
    if (adminMenuStatus) {
      adminMenuStatus.textContent = `${currentItem.title} atualizado com sucesso.`;
    }
  });
}

if (adminAddCategoryForm) {
  adminAddCategoryForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!adminAuthenticated) {
      return;
    }
    const categoryLabel = formatCategoryLabel(adminNewCategoryNameInput?.value, '');
    const categoryId = normalizeCategoryId(categoryLabel);
    if (!categoryLabel || !categoryId) {
      if (adminCategoryStatus) {
        adminCategoryStatus.textContent = 'Informe um nome valido para o novo menu.';
      }
      return;
    }
    if (menuCategories.some((category) => category.id === categoryId)) {
      renderCategoryOptions(adminNewCategoryInput, categoryId);
      if (adminCategoryStatus) {
        adminCategoryStatus.textContent = `O menu "${getCategoryLabel(categoryId)}" ja existe.`;
      }
      return;
    }
    menuCategories.push({ id: categoryId, label: categoryLabel, hidden: false });
    try {
      await saveApplicationState();
    } catch (error) {
      await restoreAdminStateFromServer().catch(() => {});
      if (adminCategoryStatus) {
        adminCategoryStatus.textContent = describeRequestFailure(error, 'Nao foi possivel criar esse menu.');
      }
      return;
    }
    renderCategoryOptions(adminNewCategoryInput, categoryId);
    if (activeAdminPanel === 'categories') {
      renderAdminCategoryEditor();
    }
    if (activeAdminPanel === 'menu') {
      renderAdminMenuEditor();
    }
    adminAddCategoryForm.reset();
    if (adminCategoryStatus) {
      adminCategoryStatus.textContent = `Menu "${categoryLabel}" criado com sucesso.`;
    }
  });
}

if (adminAddMenuForm) {
  adminAddMenuForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!adminAuthenticated) {
      return;
    }
    const category = normalizeMenuCategory(adminNewCategoryInput?.value, getDefaultCategoryId());
    const title = sanitizeMenuText(adminNewTitleInput?.value, '');
    const ingredients = sanitizeMenuText(adminNewIngredientsInput?.value, '');
    const rawPrice = String(adminNewPriceInput?.value || '').trim();
    if (!title || !ingredients || !/\d/.test(rawPrice)) {
      if (adminMenuStatus) {
        adminMenuStatus.textContent = 'Preencha todos os campos para adicionar um item.';
      }
      return;
    }
    const unitPrice = parseBRL(rawPrice);
    const newItem = {
      id: createNextMenuItemId(),
      title,
      priceText: formatBRL(unitPrice),
      unitPrice,
      ingredients,
      category,
      hidden: false,
      outOfStock: false
    };
    menuCatalog.push(newItem);
    menuById.set(newItem.id, newItem);
    try {
      await saveApplicationState();
    } catch (error) {
      await restoreAdminStateFromServer().catch(() => {});
      if (adminMenuStatus) {
        adminMenuStatus.textContent = describeRequestFailure(error, 'Nao foi possivel adicionar esse item.');
      }
      return;
    }
    refreshAdminPanel();
    adminAddMenuForm.reset();
    renderCategoryOptions(adminNewCategoryInput, category);
    if (adminMenuStatus) {
      adminMenuStatus.textContent = `${newItem.title} adicionado ao cardapio.`;
    }
  });
}

if (adminLoginForm && adminUsernameInput && adminPasswordInput) {
  adminLoginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      resetAdminLoginError();
      const loginResult = await loginAdmin(adminUsernameInput.value, adminPasswordInput.value);
      if (loginResult.mode === ADMIN_SESSION_MODE_SERVER) {
        await syncAdminStateFromServer();
        loadStateFromLocalStorage();
      } else {
        loadStateFromLocalStorage();
        refreshAdminPanel();
      }
      showAdminControlView();
    } catch (error) {
      setAdminLoginError(error?.message || 'Nao foi possivel fazer login.');
    }
  });
}

if (pauseOnlineOrdersButton) {
  pauseOnlineOrdersButton.addEventListener('click', async () => {
    if (!adminAuthenticated) {
      return;
    }
    ordersPaused = true;
    persistOrdersPausedToLocalStorage();
    try {
      await saveApplicationState();
      updateAdminControlStatus();
    } catch (error) {
      await restoreAdminStateFromServer().catch(() => {});
      if (ordersControlStatus) {
        ordersControlStatus.textContent = describeRequestFailure(error, 'Nao foi possivel salvar a pausa manual.');
      }
    }
  });
}

if (resumeOnlineOrdersButton) {
  resumeOnlineOrdersButton.addEventListener('click', async () => {
    if (!adminAuthenticated) {
      return;
    }
    ordersPaused = false;
    persistOrdersPausedToLocalStorage();
    try {
      await saveApplicationState();
      updateAdminControlStatus();
    } catch (error) {
      await restoreAdminStateFromServer().catch(() => {});
      if (ordersControlStatus) {
        ordersControlStatus.textContent = describeRequestFailure(
          error,
          'Nao foi possivel salvar a liberacao dos pedidos.'
        );
      }
    }
  });
}

if (saveOrdersScheduleButton && ordersOpenTimeInput && ordersCloseTimeInput) {
  saveOrdersScheduleButton.addEventListener('click', async () => {
    if (!adminAuthenticated) {
      return;
    }
    ordersOpenTime = normalizeTimeValue(ordersOpenTimeInput.value, DEFAULT_ORDERS_OPEN_TIME);
    ordersCloseTime = normalizeTimeValue(ordersCloseTimeInput.value, DEFAULT_ORDERS_CLOSE_TIME);
    ordersOpenTimeInput.value = ordersOpenTime;
    ordersCloseTimeInput.value = ordersCloseTime;
    persistOrdersScheduleToLocalStorage();
    try {
      await saveApplicationState();
      updateAdminControlStatus();
    } catch (error) {
      await restoreAdminStateFromServer().catch(() => {});
      if (ordersScheduleStatus) {
        ordersScheduleStatus.textContent = describeRequestFailure(
          error,
          'Nao foi possivel salvar o horario programado.'
        );
      }
    }
  });
}

if (adminSaveAllButton) {
  adminSaveAllButton.addEventListener('click', async () => {
    await saveAllAdminChanges();
  });
}

if (adminLogoutButton) {
  adminLogoutButton.addEventListener('click', async () => {
    try {
      if (adminSessionMode === ADMIN_SESSION_MODE_SERVER || getStoredAdminSessionMode() === ADMIN_SESSION_MODE_SERVER) {
        await requestJson(ADMIN_LOGOUT_ENDPOINT, { method: 'POST' });
      }
    } catch (_) {}
    clearAdminSessionState();
    showAdminLoginView();
  });
}

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') {
    return;
  }
  if (adminCategoryRemoveModal?.classList.contains('is-open')) {
    const removalType = pendingRemovalContext?.type || 'category';
    closeAdminCategoryRemoveModal();
    setRemovalStatus(removalType, 'Remocao cancelada.');
    return;
  }
  if (adminOrderRemoveModal?.classList.contains('is-open')) {
    closeAdminOrderRemoveModal();
  }
});

window.addEventListener('storage', (event) => {
  if (
    event.key &&
    ![
      MENU_CATEGORIES_STORAGE_KEY,
      MENU_CATALOG_STORAGE_KEY,
      ORDERS_PAUSED_STORAGE_KEY,
      ORDERS_OPEN_TIME_STORAGE_KEY,
      ORDERS_CLOSE_TIME_STORAGE_KEY,
      ORDER_HISTORY_STORAGE_KEY
    ].includes(event.key)
  ) {
    return;
  }
  loadStateFromLocalStorage();
  refreshAdminPanel();
});

async function initializeAdminApplication() {
  resetMenuCatalogToSeed();
  loadStateFromLocalStorage();
  if (isLocalAdminSessionActive()) {
    markLocalAdminSessionActive();
    refreshAdminPanel();
    showAdminControlView();
    return;
  }
  setAdminSessionMode(getStoredAdminSessionMode());
  try {
    await syncAdminStateFromServer();
    loadStateFromLocalStorage();
    refreshAdminPanel();
    showAdminControlView();
    return;
  } catch (_) {
    clearAdminSessionState();
    refreshAdminPanel();
    showAdminLoginView();
  }
}

void initializeAdminApplication();
