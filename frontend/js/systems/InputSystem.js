// InputSystem - Keyboard, Touch, Virtual Joystick
import { EventBus, EVENTS } from '../core/EventBus.js';
import { state } from '../core/GameState.js';
import { CanvasEngine } from '../render/CanvasEngine.js';

let joystickActive = false;
let joystickStart = { x: 0, y: 0 };
let joystickCurrent = { x: 0, y: 0 };

export function init() {
    // Keyboard
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    // Virtual joystick (mobile)
    initVirtualJoystick();

    // Touch for canvas panning
    initTouchPan();
}

function onKeyDown(e) {
    // Don't handle if typing in input
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

    switch (e.key) {
        case 'w': case 'W': case 'ArrowUp':
            CanvasEngine.pan(0, -1); break;
        case 's': case 'S': case 'ArrowDown':
            CanvasEngine.pan(0, 1); break;
        case 'a': case 'A': case 'ArrowLeft':
            CanvasEngine.pan(-1, 0); break;
        case 'd': case 'D': case 'ArrowRight':
            CanvasEngine.pan(1, 0); break;
        case '+': case '=':
            CanvasEngine.zoom(0.1); break;
        case '-': case '_':
            CanvasEngine.zoom(-0.1); break;
        case '0':
            CanvasEngine.resetView(); break;
        case ' ': // Space - pause
            EventBus.emit(EVENTS.TOGGLE_PAUSE);
            break;
    }
}

function onKeyUp(e) {
    // Key release handling if needed
}

function initVirtualJoystick() {
    const joystick = document.getElementById('virtual-joystick');
    const base = document.getElementById('joystick-base');
    const stick = document.getElementById('joystick-stick');
    const actionBtn = document.getElementById('joystick-action');

    if (!joystick || !base || !stick) return;

    // Show on mobile
    const isMobile = /Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
                     window.innerWidth < 768;

    if (isMobile) {
        joystick.hidden = false;
    }

    const maxDist = 50; // pixels

    function handleStart(e) {
        const touch = e.touches?.[0] || e;
        const rect = base.getBoundingClientRect();
        joystickStart = {
            x: touch.clientX - rect.left - rect.width / 2,
            y: touch.clientY - rect.top - rect.height / 2
        };
        joystickActive = true;
        e.preventDefault();
    }

    function handleMove(e) {
        if (!joystickActive) return;

        const touch = e.touches?.[0] || e;
        const rect = base.getBoundingClientRect();
        const dx = touch.clientX - rect.left - rect.width / 2 - joystickStart.x;
        const dy = touch.clientY - rect.top - rect.height / 2 - joystickStart.y;

        const dist = Math.sqrt(dx * dx + dy * dy);
        const angle = Math.atan2(dy, dx);
        const cappedDist = Math.min(dist, maxDist);

        joystickCurrent = {
            x: Math.cos(angle) * cappedDist,
            y: Math.sin(angle) * cappedDist
        };

        // Move stick visual
        stick.style.transform = `translate(${joystickCurrent.x}px, ${joystickCurrent.y}px)`;

        // Pan camera based on joystick
        const panSpeed = 0.5;
        CanvasEngine.pan(joystickCurrent.x * panSpeed, joystickCurrent.y * panSpeed);

        e.preventDefault();
    }

    function handleEnd() {
        joystickActive = false;
        joystickCurrent = { x: 0, y: 0 };
        stick.style.transform = 'translate(0, 0)';
    }

    base.addEventListener('touchstart', handleStart, { passive: false });
    base.addEventListener('touchmove', handleMove, { passive: false });
    base.addEventListener('touchend', handleEnd);
    base.addEventListener('touchcancel', handleEnd);

    // Mouse support for testing
    base.addEventListener('mousedown', handleStart);
    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleEnd);

    // Action button
    if (actionBtn) {
        actionBtn.addEventListener('click', () => {
            EventBus.emit(EVENTS.JOYSTICK_ACTION);
        });
    }
}

function initTouchPan() {
    const canvas = document.getElementById('game-canvas');
    if (!canvas) return;

    let lastTouch = null;

    canvas.addEventListener('touchstart', (e) => {
        if (e.touches.length === 1) {
            lastTouch = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        } else if (e.touches.length === 2) {
            // Pinch zoom - could implement
        }
    }, { passive: true });

    canvas.addEventListener('touchmove', (e) => {
        if (e.touches.length === 1 && lastTouch) {
            const dx = e.touches[0].clientX - lastTouch.x;
            const dy = e.touches[0].clientY - lastTouch.y;

            CanvasEngine.pan(-dx * 0.5, -dy * 0.5);

            lastTouch = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        }
    }, { passive: true });

    canvas.addEventListener('touchend', () => {
        lastTouch = null;
    });
}