// Item Database - All game items
import { RARITY_CONFIG, ITEM_CATEGORIES } from './constants.js';

export const ITEM_DB = {
    // ─── TRASH ───
    id_kardus: {
        id: 'id_kardus',
        name: 'Kardus Bekas',
        nameShort: 'Kardus',
        description: 'Bisa dijual ke pengepul, tapi bikin ruangan kotor',
        category: 'trash',
        rarity: 'trash',
        width: 1,
        height: 1,
        baseValue: 10,
        electricityCost: 0,
        level: 1,
        maxLevel: 1,
        gachaWeight: 1000,
        shopPrice: null,
        sellPrice: 5,
        sprite: 'kardus.png',
        spriteOffset: { x: 0, y: 0 },
        stackable: false,
        stackableOn: [],
        effects: { sanityDrain: 0.1 },
        unlockCondition: null
    },

    id_botol: {
        id: 'id_botol',
        name: 'Botol Plastik',
        nameShort: 'Botol',
        description: 'Botol bekas minuman, nilai jual kecil',
        category: 'trash',
        rarity: 'trash',
        width: 1,
        height: 1,
        baseValue: 5,
        electricityCost: 0,
        level: 1,
        maxLevel: 1,
        gachaWeight: 1000,
        shopPrice: null,
        sellPrice: 2,
        sprite: 'botol.png',
        spriteOffset: { x: 0, y: 0 },
        stackable: false,
        stackableOn: [],
        effects: { sanityDrain: 0.1 },
        unlockCondition: null
    },

    // ─── COMMON ───
    id_tanaman: {
        id: 'id_tanaman',
        name: 'Tanaman Plastik',
        nameShort: 'Tanaman',
        description: 'Tidak perlu disiram, hanya buat dekorasi',
        category: 'decor',
        rarity: 'common',
        width: 1,
        height: 1,
        baseValue: 100,
        electricityCost: 0,
        level: 1,
        maxLevel: 3,
        gachaWeight: 800,
        shopPrice: 5000,
        sellPrice: 2500,
        sprite: 'tanaman.png',
        spriteOffset: { x: 0, y: 0 },
        stackable: true,
        stackableOn: ['furniture'],
        effects: { sanityRegen: 0.05 },
        unlockCondition: null
    },

    id_lampu: {
        id: 'id_lampu',
        name: 'Lampu Meja',
        nameShort: 'Lampu',
        description: 'Mencerahkan ruangan, butuh listrik',
        category: 'electronics',
        rarity: 'common',
        width: 1,
        height: 1,
        baseValue: 200,
        electricityCost: 5,
        level: 1,
        maxLevel: 3,
        gachaWeight: 800,
        shopPrice: 8000,
        sellPrice: 4000,
        sprite: 'lampu.png',
        spriteOffset: { x: 0, y: 0 },
        stackable: true,
        stackableOn: ['furniture'],
        effects: { passiveIncome: 200 },
        unlockCondition: null
    },

    id_meja: {
        id: 'id_meja',
        name: 'Meja Belajar',
        nameShort: 'Meja',
        description: 'Meja sederhana untuk belajar/kerja',
        category: 'furniture',
        rarity: 'common',
        width: 2,
        height: 1,
        baseValue: 500,
        electricityCost: 0,
        level: 1,
        maxLevel: 5,
        gachaWeight: 600,
        shopPrice: 15000,
        sellPrice: 7500,
        sprite: 'meja.png',
        spriteOffset: { x: 0, y: 0 },
        stackable: false,
        stackableOn: [],
        effects: { sanityRegen: 0.1, stackBase: true },
        unlockCondition: null
    },

    id_kursi: {
        id: 'id_kursi',
        name: 'Kursi Kayu',
        nameShort: 'Kursi',
        description: 'Kursi kayu sederhana, nyaman dipakai',
        category: 'furniture',
        rarity: 'common',
        width: 1,
        height: 1,
        baseValue: 300,
        electricityCost: 0,
        level: 1,
        maxLevel: 3,
        gachaWeight: 600,
        shopPrice: 10000,
        sellPrice: 5000,
        sprite: 'kursi.png',
        spriteOffset: { x: 0, y: 0 },
        stackable: false,
        stackableOn: [],
        effects: { sanityRegen: 0.05 },
        unlockCondition: null
    },

    // ─── RARE ───
    id_kipas: {
        id: 'id_kipas',
        name: 'Kipas Angin',
        nameShort: 'Kipas',
        description: 'Mendinginkan ruangan, hemat listrik',
        category: 'appliance',
        rarity: 'rare',
        width: 1,
        height: 1,
        baseValue: 1000,
        electricityCost: 10,
        level: 1,
        maxLevel: 3,
        gachaWeight: 400,
        shopPrice: 35000,
        sellPrice: 17500,
        sprite: 'kipas.png',
        spriteOffset: { x: 0, y: 0 },
        stackable: false,
        stackableOn: [],
        effects: { passiveIncome: 1000, sanityRegen: 0.02 },
        unlockCondition: null
    },

    id_kulkas: {
        id: 'id_kulkas',
        name: 'Kulkas Mini',
        nameShort: 'Kulkas',
        description: 'Menyimpan makanan/minuman, boros listrik',
        category: 'appliance',
        rarity: 'rare',
        width: 1,
        height: 2,
        baseValue: 2000,
        electricityCost: 25,
        level: 1,
        maxLevel: 3,
        gachaWeight: 300,
        shopPrice: 75000,
        sellPrice: 37500,
        sprite: 'kulkas.png',
        spriteOffset: { x: 0, y: 0 },
        stackable: false,
        stackableOn: [],
        effects: { passiveIncome: 2000, sanityRegen: 0.05 },
        unlockCondition: null
    },

    id_pc_kentang: {
        id: 'id_pc_kentang',
        name: 'PC Kentang',
        nameShort: 'PC',
        description: 'Lama tapi masih bisa nge-game & nugas',
        category: 'electronics',
        rarity: 'rare',
        width: 2,
        height: 1,
        baseValue: 3000,
        electricityCost: 15,
        level: 1,
        maxLevel: 5,
        gachaWeight: 300,
        shopPrice: 100000,
        sellPrice: 50000,
        sprite: 'pc_kentang.png',
        spriteOffset: { x: 0, y: 0 },
        stackable: true,
        stackableOn: ['furniture'],
        effects: { passiveIncome: 3000, sanityDrain: 0.1 },
        unlockCondition: null
    },

    // ─── EPIC ───
    id_ranjang: {
        id: 'id_ranjang',
        name: 'Ranjang Springbed',
        nameShort: 'Ranjang',
        description: 'Tidur nyenyak, regenerasi kewarasan maksimal',
        category: 'furniture',
        rarity: 'epic',
        width: 2,
        height: 2,
        baseValue: 10000,
        electricityCost: 0,
        level: 1,
        maxLevel: 3,
        gachaWeight: 200,
        shopPrice: 300000,
        sellPrice: 150000,
        sprite: 'ranjang.png',
        spriteOffset: { x: 0, y: 0 },
        stackable: false,
        stackableOn: [],
        effects: { sanityRegen: 0.5, sleepBonus: true },
        unlockCondition: { gpa: 2.5, money: 200000 }
    },

    id_ac: {
        id: 'id_ac',
        name: 'AC Split',
        nameShort: 'AC',
        description: 'Ruangan selalu dingin, tapi listrik melonjak',
        category: 'appliance',
        rarity: 'epic',
        width: 1,
        height: 2,
        baseValue: 15000,
        electricityCost: 50,
        level: 1,
        maxLevel: 3,
        gachaWeight: 150,
        shopPrice: 500000,
        sellPrice: 250000,
        sprite: 'ac.png',
        spriteOffset: { x: 0, y: 0 },
        stackable: false,
        stackableOn: [],
        effects: { passiveIncome: 15000, sanityRegen: 0.1 },
        unlockCondition: { gpa: 3.0, money: 400000 }
    },

    id_laptop: {
        id: 'id_laptop',
        name: 'Laptop Gaming',
        nameShort: 'Laptop',
        description: 'Portable, powerful, cocok nugas & main game',
        category: 'electronics',
        rarity: 'epic',
        width: 1,
        height: 1,
        baseValue: 20000,
        electricityCost: 20,
        level: 1,
        maxLevel: 5,
        gachaWeight: 100,
        shopPrice: 800000,
        sellPrice: 400000,
        sprite: 'laptop.png',
        spriteOffset: { x: 0, y: 0 },
        stackable: true,
        stackableOn: ['furniture'],
        effects: { passiveIncome: 20000, gpaBoost: 0.01 },
        unlockCondition: { gpa: 3.0, money: 500000 }
    },

    // ─── LEGENDARY ───
    id_solar: {
        id: 'id_solar',
        name: 'Solar Panel',
        nameShort: 'Solar',
        description: 'Menghasilkan listrik gratis dari matahari!',
        category: 'special',
        rarity: 'legendary',
        width: 2,
        height: 1,
        baseValue: 50000,
        electricityCost: -30,  // Generates electricity
        level: 1,
        maxLevel: 3,
        gachaWeight: 50,
        shopPrice: 2000000,
        sellPrice: 1000000,
        sprite: 'solar.png',
        spriteOffset: { x: 0, y: 0 },
        stackable: false,
        stackableOn: [],
        effects: { passiveIncome: 50000, electricityGen: 30 },
        unlockCondition: { gpa: 3.5, money: 1500000 }
    },

    id_gen: {
        id: 'id_gen',
        name: 'Generator Listrik',
        nameShort: 'Genset',
        description: 'Listrik tidak pernah mati lagi (butuh bahan bakar)',
        category: 'special',
        rarity: 'legendary',
        width: 1,
        height: 2,
        baseValue: 100000,
        electricityCost: -100,  // Generates electricity
        level: 1,
        maxLevel: 3,
        gachaWeight: 30,
        shopPrice: 5000000,
        sellPrice: 2500000,
        sprite: 'generator.png',
        spriteOffset: { x: 0, y: 0 },
        stackable: false,
        stackableOn: [],
        effects: { passiveIncome: 100000, electricityGen: 100 },
        unlockCondition: { gpa: 3.8, money: 4000000 }
    },

    id_waifu: {
        id: 'id_waifu',
        name: 'Bodi Pillow Waifu',
        nameShort: 'Waifu',
        description: 'Pendamping tidur tercinta, harga tak ternilai',
        category: 'decor',
        rarity: 'legendary',
        width: 1,
        height: 1,
        baseValue: 1000000,
        electricityCost: 0,
        level: 1,
        maxLevel: 1,
        gachaWeight: 10,
        shopPrice: null,
        sellPrice: 0,
        sprite: 'waifu.png',
        spriteOffset: { x: 0, y: 0 },
        stackable: true,
        stackableOn: ['furniture'],
        effects: { sanityRegen: 1.0, happiness: true },
        unlockCondition: null
    }
};

// Helper: Get all items as array
export function getAllItems() {
    return Object.values(ITEM_DB);
}

// Helper: Get items by category
export function getItemsByCategory(category) {
    return Object.values(ITEM_DB).filter(item => item.category === category);
}

// Helper: Get items by rarity
export function getItemsByRarity(rarity) {
    return Object.values(ITEM_DB).filter(item => item.rarity === rarity);
}

// Helper: Get shop items (has price)
export function getShopItems() {
    return Object.values(ITEM_DB).filter(item => item.shopPrice !== null);
}

// Helper: Get gacha pool items
export function getGachaPool() {
    return Object.values(ITEM_DB).filter(item => item.gachaWeight > 0);
}