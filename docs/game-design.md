# Ngekos.io - Game Design Document

## Core Concept

**Genre**: Idle Simulation / Room Decoration / Collection
**Platform**: Web Browser (Desktop & Mobile)
**Target Audience**: Indonesian students/young adults, casual gamers
**Session Length**: 5-15 minutes active, passive income 24/7
**Monetization**: None (non-commercial/portfolio project)

---

## Game Loop

```
┌─────────────────────────────────────────────────────────────┐
│                        GAME LOOP                             │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│   ┌──────────┐     ┌──────────┐     ┌──────────┐           │
│   │  LOGIN   │────▶│  ROOM    │────▶│  WORK/   │           │
│   │  /LOAD   │     │  VIEW    │     │  GACHA   │           │
│   └──────────┘     └────┬─────┘     └────┬─────┘           │
│                         │                │                  │
│                         ▼                ▼                  │
│                  ┌──────────┐     ┌──────────┐             │
│                  │  PLACE   │     │  EARN    │             │
│                  │  ITEMS   │     │  MONEY   │             │
│                  └────┬─────┘     └────┬─────┘             │
│                       │                │                    │
│                       └───────┬────────┘                    │
│                               ▼                             │
│                      ┌──────────────┐                       │
│                      │  PASSIVE     │                       │
│                      │  INCOME      │                       │
│                      │  (1s tick)   │                       │
│                      └──────┬───────┘                       │
│                             │                               │
│                             ▼                               │
│                      ┌──────────────┐                       │
│                      │  DRAIN       │                       │
│                      │  SANITY/     │                       │
│                      │  ELECTRICITY │                       │
│                      └──────┬───────┘                       │
│                             │                               │
│                             ▼                               │
│                      ┌──────────────┐                       │
│                      │  CHECK       │                       │
│                      │  BLACKOUT/   │                       │
│                      │  GAME OVER   │                       │
│                      └──────┬───────┘                       │
│                             │                               │
│                             ▼                               │
│                      ┌──────────────┐                       │
│                      │  AUTO-SAVE   │                       │
│                      │  (local +    │                       │
│                      │   remote)    │                       │
│                      └──────────────┘                       │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

---

## Core Resources

### 1. Money (Uang) 💰
- **Primary currency** for buying items, gacha, upgrading
- **Sources**: Passive income, Work (active), Selling items
- **Sinks**: Shop purchases, Gacha (25,000), Electricity bills (future)
- **Cap**: None (soft cap via diminishing returns)

### 2. Sanity (Kewarasan) 🧠
- **Range**: 0-100
- **Drain**: 0.5/sec base + 0.1/sec per trash item in room
- **Restore**: Sleep (future), Items (coffee, snacks), Time (slow)
- **At 0**: Cannot work, passive income -50%, visual effects (blur, shake)
- **Critical**: Game over risk if sustained

### 3. GPA (IPK) 🎓
- **Range**: 0.00 - 4.00
- **Gain**: Study items (desk, lamp, books), Library visits (future)
- **Drain**: Party items, skipping class (future events), low sanity
- **Effect**: Unlocks better jobs, higher work income, prestige items

### 4. Electricity (Listrik) ⚡
- **Range**: 0 - 10,000 (token PLN)
- **Drain**: 10/tick per powered item + base 5/tick
- **At 0**: BLACKOUT - all electronic items stop producing income
- **Restore**: Buy token (future: auto-topup), Solar panel item

---

## Economy Mathematics

### Passive Income Formula
```
Income_per_tick = Σ(item.base_value × item.level) × PowerModifier

PowerModifier = 1.0 if electricity > 0 else 0.0
```

### Item Value Tiers
| Rarity | Base Value | Level Multiplier | Electricity Cost |
|--------|------------|------------------|------------------|
| Trash | 10-50 | 1.0x | 0 |
| Common | 100-500 | 1.2x | 5-10 |
| Rare | 1,000-5,000 | 1.5x | 10-25 |
| Epic | 10,000-50,000 | 2.0x | 25-50 |
| Legendary | 100,000+ | 3.0x | 50-100 |

### Work Action
```
Money_Gained = Random(5,000 - 10,000) × (1 + GPA/4.0)
Sanity_Lost = 5 × (1 - GPA/4.0)  // Higher GPA = less stress
Cooldown: 30 seconds
```

### Sanity Drain
```
Drain_per_sec = 0.5 + (0.1 × TrashCount) + (0.05 × ElectronicCount)
If sanity ≤ 20: Drain × 1.5 (panic modifier)
If sanity = 0: Cannot work, passive income × 0.5
```

### Electricity Drain
```
Drain_per_tick = 5 (base) + Σ(item.electricity_cost for powered items)
```

---

## Gacha System

### Weighted Random Algorithm
```javascript
// Pool built from item_db.js at runtime
const pool = items
  .filter(i => i.gachaWeight > 0)
  .map(i => ({ id: i.id, weight: i.gachaWeight }));

const totalWeight = pool.reduce((sum, p) => sum + p.weight, 0);

function roll() {
  let r = Math.random() * totalWeight;
  for (const p of pool) {
    r -= p.weight;
    if (r <= 0) return p.id;
  }
  return pool[0].id;
}
```

### Rarity Weights (Default)
| Rarity | Weight | % Chance | Pity |
|--------|--------|----------|------|
| Trash | 1000 | 40% | - |
| Common | 800 | 32% | - |
| Rare | 400 | 16% | - |
| Epic | 200 | 8% | 50 rolls |
| Legendary | 100 | 4% | 200 rolls |

### Pity System
- **Soft Pity**: After 40 rolls, Epic rate increases linearly
- **Hard Pity**: Guaranteed Epic at 50, Legendary at 200
- **Pity Counter**: Persisted per player, resets on Epic/Legendary

### Courier Delivery
- **Delay**: 3 seconds (configurable)
- **Visual**: Courier sprite walks across screen
- **Notification**: Toast + sound when delivered

---

## Room System

### Grid Specifications
- **Default Size**: 4×4 (16 cells)
- **Max Size**: 10×10 (unlockable via GPA/money)
- **Cell Size**: 64×64 pixels (Canvas)
- **Coordinate System**: (0,0) = top-left

### Item Dimensions
| Category | Size (cells) | Examples |
|----------|--------------|----------|
| Small | 1×1 | Trash, Plant, Clock |
| Medium | 1×2 or 2×1 | Desk, Fridge, AC |
| Large | 2×2 | Bed, Wardrobe, PC Setup |
| Huge | 2×3 or 3×2 | Luxury items |

### Placement Rules
1. **Bounds Check**: Item must fit within grid
2. **Collision Check**: No overlapping occupied cells
3. **Rotation**: 0°, 90°, 180°, 270° (R key / double-tap)
4. **Stacking**: 
   - Small decoration ON medium/large furniture (max 3 high)
   - Electronics ON desk only
   - No stacking on trash items

### Item Categories & Effects

| Category | Examples | Effect |
|----------|----------|--------|
| **Electronics** | PC, Laptop, Monitor, Lamp | Passive income, needs electricity |
| **Furniture** | Bed, Desk, Chair, Wardrobe | Sanity regen, stacking base |
| **Decor** | Plant, Poster, Figurine | Aesthetic, small sanity bonus |
| **Appliance** | Fridge, AC, Microwave | Sanity/food (future), high electricity |
| **Trash** | Cardboard, Bottles, Pizza Box | Negative sanity drain, free/cheap |
| **Special** | Solar Panel, Generator | Electricity production |

---

## Progression Systems

### Player Level (Future)
- XP from: Work, Gacha, Placing items, Visits
- Rewards: Grid size +1, New shop unlocks, Cosmetic titles

### Achievements (Future)
| Category | Examples |
|----------|----------|
| Wealth | First 1M, 10M, 100M |
| Collection | Own 10/50/100 unique items |
| Social | Visit 10 rooms, Host 10 visitors |
| Survival | 7 days no blackout, Sanity 100 for 1hr |

### Daily/Weekly Tasks (Future)
- "Work 3 times today" → 10,000 money
- "Place 5 items" → 1 Gacha ticket
- "Visit a friend's room" → 5,000 money

---

## Social Features

### Leaderboards
- **Money**: Top 100 by total wealth
- **GPA**: Top 100 by academic performance
- **Room Value**: Top 100 by total item value (future)
- **Refresh**: Every 30 seconds via Realtime

### Room Visits
- **Initiation**: Click player on leaderboard → "Visit"
- **Capacity**: Max 5 visitors per room
- **Duration**: 10 minutes or until visitor leaves
- **Actions**: Emotes, Chat (preset), Gift items (future)
- **Rewards**: Host gets small money bonus per visitor minute

### Friends System (Future)
- Friend requests via username
- Friend list with online status
- Quick visit button
- Gift sending (cost: money)

---

## Balance Targets

### Time to Milestones (Active Play)
| Milestone | Estimated Time |
|-----------|----------------|
| First Gacha | 2 minutes |
| 10 Items | 15 minutes |
| Grid 6×6 | 1 hour |
| First Legendary | 5-10 hours (or lucky) |
| Max Grid 10×10 | 20+ hours |

### Passive Income Targets
| Stage | Items | Income/sec | Electricity/sec |
|-------|-------|------------|-----------------|
| Early | 3-5 | 50-200 | 15-40 |
| Mid | 10-15 | 500-2,000 | 100-300 |
| Late | 20+ | 5,000+ | 500+ |

### Sanity Management
- **Casual play** (15 min/day): Sanity stable with 1-2 decor items
- **Active play** (1 hr/day): Need coffee items or bed
- **Hardcore** (4+ hr/day): Requires optimization, automation items

---

## Content Pipeline

### Item Database Structure (item_db.js)
```javascript
{
  id: "id_pc_kentang",
  name: "PC Kentang",
  nameShort: "PC",
  description: "Lama tapi masih bisa nge-game",
  category: "electronics",
  rarity: "common",
  width: 2,
  height: 1,
  baseValue: 500,
  electricityCost: 15,
  level: 1,
  maxLevel: 5,
  gachaWeight: 800,
  shopPrice: 15000,
  sellPrice: 7500,
  sprite: "pc_kentang.png",
  spriteOffset: { x: 0, y: 0 },
  stackable: false,
  stackableOn: ["desk"],
  effects: {
    passiveIncome: 500,
    sanityDrain: 0.1
  },
  unlockCondition: null // or { gpa: 2.5, money: 50000 }
}
```

### Initial Item Set (15 Items)

| ID | Name | Category | Rarity | Size | Value | Elec | Weight |
|----|------|----------|--------|------|-------|------|--------|
| id_kardus | Kardus Bekas | Trash | trash | 1×1 | 10 | 0 | 1000 |
| id_botol | Botol Plastik | Trash | trash | 1×1 | 5 | 0 | 1000 |
| id_tanaman | Tanaman Plastik | Decor | common | 1×1 | 100 | 0 | 800 |
| id_lampu | Lampu Meja | Electronics | common | 1×1 | 200 | 5 | 800 |
| id_meja | Meja Belajar | Furniture | common | 2×1 | 500 | 0 | 600 |
| id_kursi | Kursi Kayu | Furniture | common | 1×1 | 300 | 0 | 600 |
| id_kipas | Kipas Angin | Electronics | rare | 1×1 | 1,000 | 10 | 400 |
| id_kulkas | Kulkas Mini | Appliance | rare | 1×2 | 2,000 | 25 | 300 |
| id_pc_kentang | PC Kentang | Electronics | rare | 2×1 | 3,000 | 15 | 300 |
| id_ranjang | Ranjang Springbed | Furniture | epic | 2×2 | 10,000 | 0 | 200 |
| id_ac | AC Split | Appliance | epic | 1×2 | 15,000 | 50 | 150 |
| id_laptop | Laptop Gaming | Electronics | epic | 1×1 | 20,000 | 20 | 100 |
| id_solar | Solar Panel | Special | legendary | 2×1 | 50,000 | -30* | 50 |
| id_gen | Generator | Special | legendary | 1×2 | 100,000 | -100* | 30 |
| id_waifu | Bodi Pillow | Decor | legendary | 1×1 | 1,000,000 | 0 | 10 |

*Negative electricity = generates power

---

## Technical Constraints

| Constraint | Value |
|------------|-------|
| Max Grid Cells | 100 (10×10) |
| Max Items in Room | 50 |
| Max Inventory Slots | 200 |
| Gacha History Retention | 1000 rolls |
| Leaderboard Size | 100 entries |
| Realtime Message Rate | 10/sec per client |
| Save Interval | 60 seconds (remote) |
| Local Save Debounce | 500ms |

---

## Future Expansions (Post-MVP)

1. **Mini-games**: Typing test for study, Clicker for work
2. **Events**: Seasonal (Lebaran, Christmas), Limited gacha
3. **Pets**: Cat/Dog that gives sanity, needs food
4. **Roommates**: NPC with dialogue, quests
5. **Part-time Jobs**: Different work types with schedules
6. **Room Themes**: Cyberpunk, Minimalist, Cozy, Gamer
7. **Trading**: Player-to-player item exchange
8. **Guilds/Kost**: Shared building, collective leaderboard