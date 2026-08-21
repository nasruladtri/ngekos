# Frontend Development Guide

## Architecture Overview

```
frontend/
├── public/
│   ├── index.html          # Entry HTML
│   ├── manifest.json       # PWA manifest
│   └── sw.js               # Service Worker
├── css/
│   ├── variables.css       # Design tokens
│   ├── reset.css           # Normalize
│   ├── layout.css          # Grid/Flex utilities
│   ├── components/         # One file per component
│   ├── screens/            # Page-level styles
│   └── themes/             # Theme variants
├── js/
│   ├── app.js              # Bootstrap
│   ├── config/             # Constants, item DB
│   ├── core/               # State, loop, events
│   ├── systems/            # Game logic
│   ├── render/             # DOM + Canvas
│   └── utils/              # Helpers
└── assets/                 # Sprites, audio, fonts
```

## Module System

- **ES Modules** via `<script type="module">` in index.html
- **Import Map** for CDN deps (`@supabase/supabase-js`)
- **No bundler** - browser loads modules directly

```html
<!-- public/index.html -->
<script type="importmap">
{
  "imports": {
    "@supabase/supabase-js": "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm",
    "/js/": "./js/",
    "/css/": "./css/"
  }
}
</script>
<script type="module" src="./js/app.js"></script>
```

## Core Modules

### EventBus (`js/core/EventBus.js`)
Typed pub/sub for decoupled communication.

```js
// Events (defined in EVENTS constant)
EventBus.on('tick', handler);           // { dt: 1000 }
EventBus.on('render', handler);         // { alpha: 0-1 }
EventBus.on('economy:change', handler); // { money, sanity, gpa, electricity }
EventBus.on('item:placed', handler);    // { itemId, x, y, rotation }
EventBus.on('gacha:result', handler);   // { itemId, rarity }
EventBus.emit('save:local', state);
```

### GameState (`js/core/GameState.js`)
Single source of truth. Mutable state + subscribers.

```js
import { state, subscribe, markDirty, saveLocal, loadLocal } from './core/GameState.js';

subscribe((state, dirty) => {
  if (dirty.player) updateHUD(state.player);
  if (dirty.room) canvasEngine.draw(state.room);
});
```

### MainLoop (`js/core/MainLoop.js`)
Fixed timestep (1s) + interpolation.

```js
MainLoop.start(); // Call once in app.js

// Emits:
// 'tick'   - every 1000ms (game logic)
// 'render' - every frame (interpolation alpha)
```

## Systems (Game Logic)

| System | Responsibility | Key Exports |
|--------|---------------|-------------|
| `EconomySystem` | Money, sanity, GPA, electricity drains/income | `work()` |
| `GachaSystem` | Weighted RNG, courier delay | `rollGacha()` |
| `GridSystem` | Drag-drop, collision, stacking | `init(canvas)`, `canPlace()` |
| `RealtimeSystem` | Supabase Realtime subscriptions | `initRealtime()`, `trackPresence()` |
| `SaveSystem` | LocalStorage + remote sync | `queueRemoteSave()` |
| `InputSystem` | Keyboard, touch, virtual joystick | `init()` |
| `TutorialSystem` | Onboarding steps | `start()` |

## Render Layer

### UIManager (`js/render/UIManager.js`)
DOM updates only. Receives dirty flags from GameState.

```js
UIManager.init(); // Bind DOM elements
// Auto-updates on GameState.subscribe
```

### CanvasEngine (`js/render/CanvasEngine.js`)
Stateless canvas drawing. Receives full state each frame.

```js
CanvasEngine.draw(ctx, state, dragState);
// Draws: grid, placed items, drag preview, particles
```

## State Flow

```
User Input → GridSystem → GameState.mutate() → markDirty()
                                    ↓
                              EventBus.emit()
                                    ↓
                    ┌───────────────┴───────────────┐
                    ▼                               ▼
              UIManager.update()              CanvasEngine.draw()
              (DOM)                              (Canvas)
```

## Adding New Features

1. **New System**: Create `js/systems/NewSystem.js`, import in `app.js`
2. **New UI Component**: Add CSS in `css/components/`, update `UIManager.js`
3. **New Event**: Add to `EVENTS` in `EventBus.js`, emit/handle
4. **New Item**: Add to `js/config/item_db.js` (auto-picked by systems)

## Development Workflow

```bash
# Serve locally (no build step)
cd frontend && npx serve .

# Or with Docker
docker compose up frontend

# Lint
npx stylelint "css/**/*.css"
npx eslint "js/**/*.js"
```

## Performance Guidelines

- **Canvas**: Single draw call per frame, batch sprite rendering
- **DOM**: Batch updates, use `requestAnimationFrame` for animations
- **State**: Minimize dirty flags, only mark what changed
- **Assets**: Sprite sheets, WebP images, compressed audio

## Testing

```bash
# Unit tests
npm test -- --coverage

# E2E (Playwright)
npx playwright test

# Visual regression
npx playwright test --project=visual
```