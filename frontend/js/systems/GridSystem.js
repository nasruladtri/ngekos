// GridSystem - Drag & Drop, Collision, Stacking
import { state, markDirty } from '../core/GameState.js';
import { EventBus, EVENTS } from '../core/EventBus.js';
import { ITEM_DB } from '../config/item_db.js';
import { GAME_CONSTANTS } from '../config/constants.js';

const CELL_SIZE = GAME_CONSTANTS.CELL_SIZE_PX;

let dragState = null;
let canvas = null;

export function init(c) {
    canvas = c;

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointerleave', onPointerUp);
    canvas.addEventListener('contextmenu', e => e.preventDefault()); // Disable right-click menu

    // Keyboard rotation
    window.addEventListener('keydown', onKeyDown);
}

function onPointerDown(e) {
    if (e.target !== canvas) return;

    const { x, y } = screenToGrid(e.clientX, e.clientY);

    // Check if clicking on placed item (pick up)
    const placedIdx = state.room.placedItems.findIndex(i => i.x === x && i.y === y);
    if (placedIdx !== -1) {
        const item = state.room.placedItems[placedIdx];
        dragState = {
            type: 'placed',
            item: { ...item },
            originX: x,
            originY: y,
            currentX: x,
            currentY: y,
            valid: true
        };
        state.room.placedItems.splice(placedIdx, 1);
        markDirty('room');
        EventBus.emit(EVENTS.RENDER);
        return;
    }

    // Check inventory click (handled by UIManager, but we can support drag from canvas too)
    // UIManager handles inventory drag start
}

function onPointerMove(e) {
    if (!dragState) return;

    const { x, y } = screenToGrid(e.clientX, e.clientY);
    dragState.currentX = x;
    dragState.currentY = y;
    dragState.valid = canPlace(dragState.item.id, x, y, dragState.item.rotation || 0);

    EventBus.emit(EVENTS.RENDER);
}

function onPointerUp(e) {
    if (!dragState) return;

    if (dragState.valid) {
        // Place item
        state.room.placedItems.push({
            id: dragState.item.id,
            x: dragState.currentX,
            y: dragState.currentY,
            rotation: dragState.item.rotation || 0
        });
        markDirty('room');
        EventBus.emit(EVENTS.ITEM_PLACED, {
            itemId: dragState.item.id,
            x: dragState.currentX,
            y: dragState.currentY,
            rotation: dragState.item.rotation || 0
        });
        EventBus.emit(EVENTS.TOAST_SUCCESS, { message: '✅ Barang dipasang' });
    } else {
        // Return to origin
        if (dragState.type === 'placed') {
            state.room.placedItems.push(dragState.item);
            markDirty('room');
        }
        EventBus.emit(EVENTS.TOAST_ERROR, { message: '❌ Tidak bisa dipasang di sini' });
    }

    dragState = null;
    EventBus.emit(EVENTS.RENDER);
}

function onKeyDown(e) {
    if (!dragState) return;
    if (e.key === 'r' || e.key === 'R') {
        dragState.item.rotation = (dragState.item.rotation + 1) % 4;
        dragState.valid = canPlace(dragState.item.id, dragState.currentX, dragState.currentY, dragState.item.rotation);
        EventBus.emit(EVENTS.RENDER);
    } else if (e.key === 'Escape') {
        // Cancel drag
        if (dragState.type === 'placed') {
            state.room.placedItems.push(dragState.item);
            markDirty('room');
        }
        dragState = null;
        EventBus.emit(EVENTS.RENDER);
    }
}

export function startDragFromInventory(itemId, clientX, clientY) {
    const def = ITEM_DB[itemId];
    if (!def) return false;

    const { x, y } = screenToGrid(clientX, clientY);
    dragState = {
        type: 'inventory',
        item: { id: itemId, rotation: 0 },
        originX: x,
        originY: y,
        currentX: x,
        currentY: y,
        valid: canPlace(itemId, x, y, 0)
    };
    EventBus.emit(EVENTS.RENDER);
    return true;
}

export function getDragState() {
    return dragState;
}

function screenToGrid(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scale = canvas.width / rect.width;
    return {
        x: Math.floor((clientX - rect.left) * scale / CELL_SIZE),
        y: Math.floor((clientY - rect.top) * scale / CELL_SIZE)
    };
}

export function canPlace(itemId, x, y, rotation = 0) {
    const def = ITEM_DB[itemId];
    if (!def) return false;

    const w = rotation % 2 === 0 ? def.width : def.height;
    const h = rotation % 2 === 0 ? def.height : def.width;

    // Bounds check
    if (x < 0 || y < 0 || x + w > state.room.gridSize || y + h > state.room.gridSize) {
        return false;
    }

    // Collision check
    for (const placed of state.room.placedItems) {
        const pDef = ITEM_DB[placed.id];
        if (!pDef) continue;

        const pw = placed.rotation % 2 === 0 ? pDef.width : pDef.height;
        const ph = placed.rotation % 2 === 0 ? pDef.height : pDef.width;

        if (rectsOverlap(x, y, w, h, placed.x, placed.y, pw, ph)) {
            // Check stacking rules
            if (canStack(def, pDef, placed)) continue;
            return false;
        }
    }

    return true;
}

function canStack(movingDef, placedDef, placedItem) {
    // Small items can stack on furniture
    if (movingDef.stackableOn && movingDef.stackableOn.includes(placedDef.category)) {
        // Check stack height
        const stackCount = state.room.placedItems.filter(i =>
            i.x === placedItem.x && i.y === placedItem.y &&
            ITEM_DB[i.id]?.stackableOn?.includes(placedDef.category)
        ).length;
        return stackCount < GAME_CONSTANTS.MAX_STACK_HEIGHT;
    }
    return false;
}

function rectsOverlap(x1, y1, w1, h1, x2, y2, w2, h2) {
    return x1 < x2 + w2 && x1 + w1 > x2 && y1 < y2 + h2 && y1 + h1 > y2;
}

export function gridToScreen(gridX, gridY) {
    return {
        x: gridX * CELL_SIZE,
        y: gridY * CELL_SIZE
    };
}

export function getCellSize() {
    return CELL_SIZE;
}