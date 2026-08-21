// CanvasEngine - 2D Canvas Rendering
import { state } from '../core/GameState.js';
import { ITEM_DB } from '../config/item_db.js';
import { GAME_CONSTANTS } from '../config/constants.js';
import { GridSystem } from '../systems/GridSystem.js';

const CELL_SIZE = GAME_CONSTANTS.CELL_SIZE_PX;

let canvas = null;
let ctx = null;
let camera = { x: 0, y: 0, zoom: 1 };
let spriteCache = new Map();
let animationFrame = 0;

export function init(c) {
    canvas = c;
    ctx = canvas.getContext('2d');
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
}

function resizeCanvas() {
    const container = canvas.parentElement;
    const rect = container.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;

    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    canvas.style.width = rect.width + 'px';
    canvas.style.height = rect.height + 'px';
    ctx.scale(dpr, dpr);
}

export function render(gameState, dragState) {
    if (!ctx) return;

    const { room } = gameState;
    const gridSize = room.gridSize;
    const worldSize = gridSize * CELL_SIZE;

    // Clear
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Apply camera transform
    ctx.translate(canvas.width / 2 / (window.devicePixelRatio || 1), canvas.height / 2 / (window.devicePixelRatio || 1));
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(-camera.x, -camera.y);
    ctx.translate(-worldSize / 2, -worldSize / 2);

    // Draw background
    drawBackground(worldSize);

    // Draw grid
    drawGrid(gridSize);

    // Draw placed items
    for (const item of room.placedItems) {
        drawItem(item, false);
    }

    // Draw drag preview
    if (dragState) {
        drawItem(dragState.item, true, dragState.currentX, dragState.currentY, dragState.valid);
    }

    ctx.restore();
}

function drawBackground(size) {
    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(0, 0, size, size);

    // Subtle pattern
    ctx.fillStyle = '#16213e';
    for (let x = 0; x < size; x += 64) {
        for (let y = 0; y < size; y += 64) {
            if ((x + y) % 128 === 0) {
                ctx.fillRect(x, y, 64, 64);
            }
        }
    }
}

function drawGrid(gridSize) {
    ctx.strokeStyle = '#2c3e50';
    ctx.lineWidth = 1 / camera.zoom;

    for (let i = 0; i <= gridSize; i++) {
        const pos = i * CELL_SIZE;

        // Vertical
        ctx.beginPath();
        ctx.moveTo(pos, 0);
        ctx.lineTo(pos, gridSize * CELL_SIZE);
        ctx.stroke();

        // Horizontal
        ctx.beginPath();
        ctx.moveTo(0, pos);
        ctx.lineTo(gridSize * CELL_SIZE, pos);
        ctx.stroke();
    }

    // Origin marker
    ctx.fillStyle = 'rgba(78, 205, 196, 0.3)';
    ctx.fillRect(0, 0, CELL_SIZE, CELL_SIZE);
}

function drawItem(item, isPreview, previewX, previewY, isValid) {
    const def = ITEM_DB[item.id];
    if (!def) return;

    const rotation = item.rotation || 0;
    const w = rotation % 2 === 0 ? def.width : def.height;
    const h = rotation % 2 === 0 ? def.height : def.width;

    const x = isPreview ? previewX * CELL_SIZE : item.x * CELL_SIZE;
    const y = isPreview ? previewY * CELL_SIZE : item.y * CELL_SIZE;

    ctx.save();
    ctx.translate(x + w * CELL_SIZE / 2, y + h * CELL_SIZE / 2);
    ctx.rotate(rotation * Math.PI / 2);
    ctx.translate(-w * CELL_SIZE / 2, -h * CELL_SIZE / 2);

    if (isPreview) {
        // Preview: semi-transparent with validity color
        ctx.fillStyle = isValid
            ? 'rgba(46, 204, 113, 0.4)'
            : 'rgba(231, 76, 60, 0.4)';
        ctx.fillRect(0, 0, w * CELL_SIZE, h * CELL_SIZE);

        // Border
        ctx.strokeStyle = isValid ? '#2ecc71' : '#e74c3c';
        ctx.lineWidth = 2 / camera.zoom;
        ctx.strokeRect(0, 0, w * CELL_SIZE, h * CELL_SIZE);

        // Grid snap indicators
        ctx.strokeStyle = isValid ? 'rgba(46, 204, 113, 0.5)' : 'rgba(231, 76, 60, 0.5)';
        ctx.lineWidth = 1 / camera.zoom;
        ctx.setLineDash([5 / camera.zoom, 5 / camera.zoom]);
        ctx.strokeRect(0, 0, w * CELL_SIZE, h * CELL_SIZE);
        ctx.setLineDash([]);
    } else {
        // Normal item rendering
        drawItemSprite(def, w, h);
    }

    ctx.restore();
}

function drawItemSprite(def, w, h) {
    // Try to draw cached sprite
    const cacheKey = `${def.id}_${w}x${h}`;
    let sprite = spriteCache.get(cacheKey);

    if (!sprite) {
        sprite = createItemSprite(def, w, h);
        spriteCache.set(cacheKey, sprite);
    }

    ctx.drawImage(sprite, 0, 0, w * CELL_SIZE, h * CELL_SIZE);
}

function createItemSprite(def, w, h) {
    const size = Math.max(w, h) * CELL_SIZE;
    const offscreen = document.createElement('canvas');
    offscreen.width = w * CELL_SIZE;
    offscreen.height = h * CELL_SIZE;
    const octx = offscreen.getContext('2d');

    // Rarity glow
    const rarity = RARITY_CONFIG[def.rarity] || RARITY_CONFIG.common;
    octx.shadowColor = rarity.color;
    octx.shadowBlur = 8;

    // Base shape
    const gradient = octx.createLinearGradient(0, 0, w * CELL_SIZE, h * CELL_SIZE);
    gradient.addColorStop(0, lightenColor(rarity.color, 30));
    gradient.addColorStop(1, darkenColor(rarity.color, 20));
    octx.fillStyle = gradient;
    octx.fillRect(0, 0, w * CELL_SIZE, h * CELL_SIZE);

    // Border
    octx.strokeStyle = rarity.color;
    octx.lineWidth = 2;
    octx.strokeRect(1, 1, w * CELL_SIZE - 2, h * CELL_SIZE - 2);

    // Category icon
    drawCategoryIcon(octx, def.category, w * CELL_SIZE / 2, h * CELL_SIZE / 2);

    // Name label
    octx.fillStyle = '#fff';
    octx.font = 'bold 10px monospace';
    octx.textAlign = 'center';
    octx.textBaseline = 'bottom';
    const name = def.nameShort || def.name || def.id;
    octx.fillText(name, w * CELL_SIZE / 2, h * CELL_SIZE - 4);

    // Level indicator
    if (def.level > 1) {
        octx.fillStyle = '#f39c12';
        octx.font = 'bold 8px monospace';
        octx.textAlign = 'right';
        octx.fillText(`Lv.${def.level}`, w * CELL_SIZE - 4, h * CELL_SIZE - 4);
    }

    octx.shadowBlur = 0;
    return offscreen;
}

function drawCategoryIcon(ctx, category, cx, cy) {
    const icons = {
        electronics: '⚡',
        furniture: '🪑',
        decor: '🌿',
        appliance: '❄️',
        trash: '🗑️',
        special: '⭐'
    };
    ctx.font = '20px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(icons[category] || '📦', cx, cy);
}

function lightenColor(hex, percent) {
    const num = parseInt(hex.replace('#', ''), 16);
    const amt = Math.round(2.55 * percent);
    const R = Math.min(255, (num >> 16) + amt);
    const G = Math.min(255, ((num >> 8) & 0x00FF) + amt);
    const B = Math.min(255, (num & 0x0000FF) + amt);
    return `#${(0x1000000 + (R << 16) + (G << 8) + B).toString(16).slice(1)}`;
}

function darkenColor(hex, percent) {
    const num = parseInt(hex.replace('#', ''), 16);
    const amt = Math.round(2.55 * percent);
    const R = Math.max(0, (num >> 16) - amt);
    const G = Math.max(0, ((num >> 8) & 0x00FF) - amt);
    const B = Math.max(0, (num & 0x0000FF) - amt);
    return `#${(0x1000000 + (R << 16) + (G << 8) + B).toString(16).slice(1)}`;
}

// Camera controls
export function pan(dx, dy) {
    camera.x += dx * 20 / camera.zoom;
    camera.y += dy * 20 / camera.zoom;
}

export function zoom(delta) {
    const newZoom = Math.max(0.5, Math.min(3, camera.zoom + delta));
    camera.zoom = newZoom;
}

export function resetView() {
    camera = { x: 0, y: 0, zoom: 1 };
}

export function getCamera() {
    return { ...camera };
}