// UIManager - DOM updates and components
import { state, subscribe } from '../core/GameState.js';
import { EventBus, EVENTS } from '../core/EventBus.js';
import { ITEM_DB } from '../config/item_db.js';
import { GridSystem } from '../systems/GridSystem.js';
import { AuthClient } from '../core/AuthClient.js';

let elements = {};
let currentTab = 'room';
let currentShopCategory = 'all';
let selectedItemId = null;

export function init() {
    cacheElements();
    bindEvents();
    renderAll();
}

function cacheElements() {
    elements = {
        // Stats
        money: document.getElementById('stat-money'),
        sanity: document.getElementById('stat-sanity'),
        sanityBar: document.getElementById('sanity-bar'),
        gpa: document.getElementById('stat-gpa'),
        electricity: document.getElementById('stat-electricity'),

        // Canvas
        canvas: document.getElementById('game-canvas'),

        // Sidebar tabs
        tabRoom: document.getElementById('tab-room'),
        tabInventory: document.getElementById('tab-inventory'),
        tabShop: document.getElementById('tab-shop'),
        tabSocial: document.getElementById('tab-social'),

        // Panels
        panelRoom: document.getElementById('panel-room'),
        panelInventory: document.getElementById('panel-inventory'),
        panelShop: document.getElementById('panel-shop'),
        panelSocial: document.getElementById('panel-social'),

        // Inventory
        inventoryGrid: document.getElementById('inventory-grid'),
        inventoryEmpty: document.getElementById('inventory-empty'),
        inventorySort: document.getElementById('inventory-sort'),

        // Shop
        shopGrid: document.getElementById('shop-grid'),
        shopTabs: document.querySelectorAll('.shop-tab'),

        // Buttons
        btnWork: document.getElementById('btn-work'),
        btnGacha: document.getElementById('btn-gacha'),
        btnSettings: document.getElementById('btn-settings'),
        btnProfile: document.getElementById('btn-profile'),

        // Modals
        modalGacha: document.getElementById('modal-gacha'),
        modalAuth: document.getElementById('modal-auth'),
        gachaSprite: document.getElementById('gacha-sprite'),
        gachaName: document.getElementById('gacha-name'),
        gachaRarity: document.getElementById('gacha-rarity'),
        gachaDesc: document.getElementById('gacha-desc'),

        // Auth
        authForm: document.getElementById('auth-form'),
        authEmail: document.getElementById('auth-email'),
        authPassword: document.getElementById('auth-password'),
        authUsername: document.getElementById('auth-username'),
        btnSwitchAuth: document.getElementById('btn-switch-auth'),
        btnSubmitAuth: document.getElementById('btn-submit-auth'),

        // Leaderboards
        leaderboardMoney: document.getElementById('leaderboard-money'),
        leaderboardGpa: document.getElementById('leaderboard-gpa'),

        // Toast
        toastContainer: document.getElementById('toast-container'),

        // Bottom nav (mobile)
        bottomNavItems: document.querySelectorAll('.bottom-nav-item'),

        // Item detail
        itemDetail: document.getElementById('item-detail'),
        itemDetailContent: document.getElementById('item-detail-content')
    };
}

function bindEvents() {
    // Tab switching
    const tabs = [
        { btn: elements.tabRoom, panel: elements.panelRoom, id: 'room' },
        { btn: elements.tabInventory, panel: elements.panelInventory, id: 'inventory' },
        { btn: elements.tabShop, panel: elements.panelShop, id: 'shop' },
        { btn: elements.tabSocial, panel: elements.panelSocial, id: 'social' }
    ];

    tabs.forEach(t => {
        t.btn?.addEventListener('click', () => switchTab(t.id));
    });

    // Bottom nav (mobile)
    elements.bottomNavItems.forEach(btn => {
        btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Shop category tabs
    elements.shopTabs.forEach(btn => {
        btn.addEventListener('click', () => switchShopCategory(btn.dataset.category));
    });

    // Buttons
    elements.btnWork?.addEventListener('click', () => {
        EventBus.emit('work:request');
    });

    elements.btnGacha?.addEventListener('click', () => {
        EventBus.emit('gacha:request');
    });

    // Inventory sort
    elements.inventorySort?.addEventListener('change', renderInventory);

    // Gacha modal
    document.getElementById('btn-gacha-close')?.addEventListener('click', () => hideModal('modal-gacha'));
    elements.modalGacha?.addEventListener('click', (e) => {
        if (e.target === elements.modalGacha) hideModal('modal-gacha');
    });

    // Auth modal
    elements.authForm?.addEventListener('submit', handleAuthSubmit);
    elements.btnSwitchAuth?.addEventListener('click', toggleAuthMode);
    document.querySelectorAll('.modal-overlay .btn-icon').forEach(btn => {
        btn.addEventListener('click', () => hideModal(btn.closest('.modal-overlay').id));
    });

    // Item detail close
    document.querySelector('.close-detail')?.addEventListener('click', hideItemDetail);

    // Drag from inventory (delegated)
    elements.inventoryGrid?.addEventListener('mousedown', onInventoryDragStart);
    elements.inventoryGrid?.addEventListener('touchstart', onInventoryDragStart, { passive: false });
    elements.shopGrid?.addEventListener('mousedown', onShopDragStart);
    elements.shopGrid?.addEventListener('touchstart', onShopDragStart, { passive: false });

    // Subscribe to events
    EventBus.on(EVENTS.TOAST, showToast);
    EventBus.on(EVENTS.TOAST_SUCCESS, d => showToast({ ...d, type: 'success' }));
    EventBus.on(EVENTS.TOAST_ERROR, d => showToast({ ...d, type: 'error' }));
    EventBus.on(EVENTS.TOAST_INFO, d => showToast({ ...d, type: 'info' }));
    EventBus.on(EVENTS.GACHA_RESULT, showGachaResult);
    EventBus.on(EVENTS.AUTH_SUCCESS, onAuthSuccess);
    EventBus.on(EVENTS.LEADERBOARD_MONEY, renderLeaderboardMoney);
    EventBus.on(EVENTS.LEADERBOARD_GPA, renderLeaderboardGPA);
    EventBus.on('work:request', () => import('../systems/EconomySystem.js').then(m => m.work()));
    EventBus.on('gacha:request', () => import('../systems/GachaSystem.js').then(m => m.rollGacha()));
}

function switchTab(tabId) {
    const tabs = ['room', 'inventory', 'shop', 'social'];
    tabs.forEach(t => {
        const btn = document.getElementById(`tab-${t}`);
        const panel = document.getElementById(`panel-${t}`);
        if (btn) btn.classList.toggle('active', t === tabId);
        if (btn) btn.setAttribute('aria-selected', t === tabId);
        if (panel) panel.hidden = t !== tabId;
        // Bottom nav
        const navBtn = document.querySelector(`.bottom-nav-item[data-tab="${t}"]`);
        if (navBtn) navBtn.classList.toggle('active', t === tabId);
    });
    currentTab = tabId;
    EventBus.emit(EVENTS.TAB_CHANGE, { tab: tabId });
}

function switchShopCategory(category) {
    elements.shopTabs.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.category === category);
    });
    currentShopCategory = category;
    renderShop();
}

function renderAll() {
    renderStats();
    renderInventory();
    renderShop();
    renderLeaderboards();
}

export function update(dirty) {
    if (dirty.player) renderStats();
    if (dirty.inventory) renderInventory();
    if (dirty.room) renderRoomInfo();
}

function renderStats() {
    const p = state.player;
    if (elements.money) elements.money.textContent = formatMoney(p.money);
    if (elements.sanity) elements.sanity.textContent = Math.floor(p.sanity) + '%';
    if (elements.sanityBar) {
        elements.sanityBar.style.width = p.sanity + '%';
        elements.sanityBar.classList.toggle('low', p.sanity < 30);
        elements.sanityBar.classList.toggle('critical', p.sanity < 15);
    }
    if (elements.gpa) elements.gpa.textContent = p.gpa.toFixed(2);
    if (elements.electricity) elements.electricity.textContent = formatMoney(p.electricity);
}

function renderRoomInfo() {
    const sizeEl = document.getElementById('room-size');
    if (sizeEl) sizeEl.textContent = `Ukuran: ${state.room.gridSize}×${state.room.gridSize}`;
}

function renderInventory() {
    const grid = elements.inventoryGrid;
    const empty = elements.inventoryEmpty;
    if (!grid) return;

    if (state.inventory.length === 0) {
        grid.innerHTML = '';
        if (empty) empty.hidden = false;
        return;
    }

    if (empty) empty.hidden = true;

    // Count items
    const counts = {};
    state.inventory.forEach(id => counts[id] = (counts[id] || 0) + 1);

    // Sort
    const sortBy = elements.inventorySort?.value || 'name';
    const items = Object.entries(counts).sort((a, b) => {
        const defA = ITEM_DB[a[0]];
        const defB = ITEM_DB[b[0]];
        if (!defA || !defB) return 0;
        switch (sortBy) {
            case 'rarity': return rarityOrder(defB.rarity) - rarityOrder(defA.rarity);
            case 'value': return (defB.baseValue || 0) - (defA.baseValue || 0);
            default: return (defA.name || a[0]).localeCompare(defB.name || b[0]);
        }
    });

    grid.innerHTML = items.map(([id, qty]) => {
        const def = ITEM_DB[id];
        if (!def) return '';
        return `
            <article class="item-card" data-item-id="${id}" data-rarity="${def.rarity}" role="listitem">
                <div class="item-preview">
                    <canvas class="item-sprite" width="64" height="64" data-sprite="${def.sprite || id}"></canvas>
                    <span class="rarity-badge ${def.rarity}">${def.rarity}</span>
                    ${qty > 1 ? `<span class="item-qty">×${qty}</span>` : ''}
                </div>
                <div class="item-info">
                    <h4 class="item-name">${def.name}</h4>
                    <p class="item-desc">${def.description || ''}</p>
                    <div class="item-stats">
                        ${def.baseValue ? `<span class="stat">💰 ${def.baseValue}/dtk</span>` : ''}
                        ${def.electricityCost ? `<span class="stat">⚡ ${def.electricityCost}/dtk</span>` : ''}
                    </div>
                </div>
                <div class="item-actions">
                    <button class="btn btn-primary btn-sm btn-place" data-action="place" data-item-id="${id}">Pasang</button>
                    <button class="btn btn-ghost btn-sm btn-sell" data-action="sell" data-item-id="${id}">Jual ${formatMoney(def.sellPrice || Math.floor((def.shopPrice || 0) * 0.5))}</button>
                </div>
            </article>
        `;
    }).join('');

    // Draw sprites
    grid.querySelectorAll('.item-sprite').forEach(c => drawSprite(c, c.dataset.sprite));

    // Bind actions
    grid.querySelectorAll('.btn-place').forEach(btn => {
        btn.addEventListener('click', () => placeFromInventory(btn.dataset.itemId));
    });
    grid.querySelectorAll('.btn-sell').forEach(btn => {
        btn.addEventListener('click', () => sellItem(btn.dataset.itemId));
    });

    // Drag start
    grid.querySelectorAll('.item-card').forEach(card => {
        card.addEventListener('mousedown', onInventoryDragStart);
        card.addEventListener('touchstart', onInventoryDragStart, { passive: false });
    });
}

function onInventoryDragStart(e) {
    const card = e.target.closest('.item-card');
    if (!card) return;

    e.preventDefault();
    const itemId = card.dataset.itemId;
    const clientX = e.clientX || e.touches?.[0]?.clientX;
    const clientY = e.clientY || e.touches?.[0]?.clientY;

    GridSystem.startDragFromInventory(itemId, clientX, clientY);
}

function onShopDragStart(e) {
    // Similar for shop - but shop items need purchase first
}

function placeFromInventory(itemId) {
    // Remove from inventory
    const idx = state.inventory.indexOf(itemId);
    if (idx === -1) return;

    state.inventory.splice(idx, 1);
    markDirty('inventory');

    // Start drag
    const canvas = elements.canvas;
    const rect = canvas.getBoundingClientRect();
    GridSystem.startDragFromInventory(itemId, rect.left + 50, rect.top + 50);
}

function sellItem(itemId) {
    const def = ITEM_DB[itemId];
    if (!def) return;

    const idx = state.inventory.indexOf(itemId);
    if (idx === -1) return;

    state.inventory.splice(idx, 1);
    state.player.money += def.sellPrice || Math.floor((def.shopPrice || 0) * 0.5);
    markDirty('player');
    markDirty('inventory');
    EventBus.emit(EVENTS.TOAST_SUCCESS, { message: `💰 Dijual ${formatMoney(def.sellPrice || 0)}` });
}

function renderShop() {
    const grid = elements.shopGrid;
    if (!grid) return;

    const filtered = Object.entries(ITEM_DB)
        .filter(([_, def]) => def.shopPrice && currentShopCategory === 'all' || def.category === currentShopCategory)
        .map(([id, def]) => ({ id, ...def }));

    grid.innerHTML = filtered.map(({ id, ...def }) => `
        <article class="item-card shop-item" data-item-id="${id}" data-rarity="${def.rarity}" role="listitem">
            <div class="item-preview">
                <canvas class="item-sprite" width="64" height="64" data-sprite="${def.sprite || id}"></canvas>
                <span class="rarity-badge ${def.rarity}">${def.rarity}</span>
            </div>
            <div class="item-info">
                <h4 class="item-name">${def.name}</h4>
                <p class="item-desc">${def.description || ''}</p>
                <div class="item-stats">
                    ${def.baseValue ? `<span class="stat">💰 ${def.baseValue}/dtk</span>` : ''}
                    ${def.electricityCost ? `<span class="stat">⚡ ${def.electricityCost}/dtk</span>` : ''}
                </div>
            </div>
            <div class="item-actions">
                <button class="btn btn-primary btn-sm btn-buy" data-item-id="${id}" ${state.player.money < (def.shopPrice || 0) ? 'disabled' : ''}>
                    Beli ${formatMoney(def.shopPrice || 0)}
                </button>
            </div>
        </article>
    `).join('');

    grid.querySelectorAll('.item-sprite').forEach(c => drawSprite(c, c.dataset.sprite));
    grid.querySelectorAll('.btn-buy').forEach(btn => {
        btn.addEventListener('click', () => buyItem(btn.dataset.itemId));
    });
}

function buyItem(itemId) {
    const def = ITEM_DB[itemId];
    if (!def || !def.shopPrice) return;

    if (state.player.money < def.shopPrice) {
        EventBus.emit(EVENTS.TOAST_ERROR, { message: 'Uang tidak cukup!' });
        return;
    }

    state.player.money -= def.shopPrice;
    state.inventory.push(itemId);
    markDirty('player');
    markDirty('inventory');
    EventBus.emit(EVENTS.TOAST_SUCCESS, { message: `🛒 ${def.name} dibeli!` });
}

function renderLeaderboardMoney(data) {
    const list = elements.leaderboardMoney;
    if (!list) return;
    list.innerHTML = (data || []).slice(0, 10).map((entry, i) => `
        <li class="leaderboard-entry">
            <span class="rank">${i + 1}</span>
            <span class="name">${entry.username}</span>
            <span class="value">${formatMoney(entry.value)}</span>
        </li>
    `).join('');
}

function renderLeaderboardGPA(data) {
    const list = elements.leaderboardGpa;
    if (!list) return;
    list.innerHTML = (data || []).slice(0, 10).map((entry, i) => `
        <li class="leaderboard-entry">
            <span class="rank">${i + 1}</span>
            <span class="name">${entry.username}</span>
            <span class="value">${entry.value.toFixed(2)}</span>
        </li>
    `).join('');
}

function renderLeaderboards() {
    // Initial load from API
    AuthClient.LeaderboardAPI.getMoney().then(renderLeaderboardMoney).catch(console.warn);
    AuthClient.LeaderboardAPI.getGPA().then(renderLeaderboardGPA).catch(console.warn);
}

function showToast({ message, type = 'info' }) {
    const container = elements.toastContainer;
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
        <span class="toast-icon">${type === 'success' ? '✓' : type === 'error' ? '✕' : 'ℹ'}</span>
        <span class="toast-message">${message}</span>
        <button class="toast-close" aria-label="Tutup">✕</button>
    `;
    toast.querySelector('.toast-close').addEventListener('click', () => toast.remove());
    container.appendChild(toast);

    setTimeout(() => toast.remove(), 4000);
}

function showGachaResult({ itemId, rarity, name }) {
    const def = ITEM_DB[itemId];
    if (!def) return;

    elements.gachaName.textContent = name || def.name;
    elements.gachaRarity.textContent = rarity;
    elements.gachaRarity.className = `rarity-badge ${rarity}`;
    elements.gachaDesc.textContent = def.description || '';
    drawSprite(elements.gachaSprite, def.sprite || itemId, 128);

    elements.modalGacha.hidden = false;
    elements.modalGacha.querySelector('.modal-container').style.animation = 'modalEnter 0.2s ease-out';
}

function onAuthSuccess(session) {
    hideModal('modal-auth');
    EventBus.emit(EVENTS.TOAST_SUCCESS, { message: '🎉 Selamat datang!' });
}

function showAuthModal() {
    elements.modalAuth.hidden = false;
}

function hideAuthModal() {
    elements.modalAuth.hidden = true;
}

function hideModal(id) {
    const modal = document.getElementById(id);
    if (!modal) return;
    modal.querySelector('.modal-container').style.animation = 'modalExit 0.15s ease-in';
    setTimeout(() => modal.hidden = true, 150);
}

function hideItemDetail() {
    elements.itemDetail.hidden = true;
    selectedItemId = null;
}

function handleAuthSubmit(e) {
    e.preventDefault();
    const email = elements.authEmail.value;
    const password = elements.authPassword.value;
    const username = elements.authUsername.value;
    const isRegister = elements.btnSwitchAuth.textContent.includes('Masuk');

    if (isRegister) {
        AuthClient.signUp(email, password, username)
            .then(data => {
                if (data.session) AuthClient.setSession(data.session);
            })
            .catch(err => EventBus.emit(EVENTS.TOAST_ERROR, { message: err.message }));
    } else {
        AuthClient.signIn(email, password)
            .then(data => {
                if (data.session) AuthClient.setSession(data.session);
            })
            .catch(err => EventBus.emit(EVENTS.TOAST_ERROR, { message: err.message }));
    }
}

function toggleAuthMode() {
    const isRegister = elements.btnSwitchAuth.textContent.includes('Masuk');
    elements.btnSwitchAuth.textContent = isRegister ? 'Daftar' : 'Masuk';
    elements.btnSubmitAuth.textContent = isRegister ? 'Masuk' : 'Daftar';
    elements.authUsername.hidden = isRegister;
    elements.authUsername.required = !isRegister;
    document.getElementById('auth-title').textContent = isRegister ? 'Masuk' : 'Daftar';
}

function drawSprite(canvas, spriteName, size = 64) {
    const ctx = canvas.getContext('2d');
    canvas.width = size;
    canvas.height = size;

    // Placeholder - draw colored rect based on item
    const hash = spriteName.split('').reduce((a, b) => a + b.charCodeAt(0), 0);
    const hue = hash % 360;
    ctx.fillStyle = `hsl(${hue}, 60%, 50%)`;
    ctx.fillRect(0, 0, size, size);

    // Draw initial
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${size * 0.3}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(spriteName.charAt(0).toUpperCase(), size / 2, size / 2);
}

function rarityOrder(r) {
    const order = { legendary: 5, epic: 4, rare: 3, common: 2, trash: 1 };
    return order[r] || 0;
}

function formatMoney(n) {
    return n.toLocaleString('id-ID');
}