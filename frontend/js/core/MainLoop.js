// MainLoop - Fixed Timestep Game Loop
import { EventBus, EVENTS } from './EventBus.js';

const TICK_RATE = 1000; // 1 second
let lastTime = 0;
let accumulator = 0;
let running = false;

export function start() {
    if (running) return;
    running = true;
    lastTime = performance.now();
    requestAnimationFrame(loop);
}

export function stop() {
    running = false;
}

function loop(time) {
    if (!running) return;

    const delta = time - lastTime;
    lastTime = time;
    accumulator += delta;

    // Fixed timestep updates
    while (accumulator >= TICK_RATE) {
        EventBus.emit(EVENTS.TICK, { dt: TICK_RATE });
        accumulator -= TICK_RATE;
    }

    // Render with interpolation
    const alpha = accumulator / TICK_RATE;
    EventBus.emit(EVENTS.RENDER, { alpha });

    requestAnimationFrame(loop);
}

// Export for testing
export const __internals = { TICK_RATE, getAccumulator: () => accumulator };