/**
 * Math Utilities for Ngekos.io
 */

/**
 * Weighted random selection from pool
 * @param {Array<{id: string, weight: number}>} pool
 * @returns {string} selected id
 */
export function weightedRandom(pool) {
  const totalWeight = pool.reduce((sum, item) => sum + item.weight, 0);
  if (totalWeight <= 0) return null;

  let random = Math.random() * totalWeight;
  for (const item of pool) {
    if (item.weight <= 0) continue;
    random -= item.weight;
    if (random <= 0) return item.id;
  }
  return pool[pool.length - 1]?.id;
}

/**
 * Clamp number between min and max
 */
export function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

/**
 * Linear interpolation
 */
export function lerp(start, end, t) {
  return start + (end - start) * clamp(t, 0, 1);
}

/**
 * Random integer between min (inclusive) and max (inclusive)
 */
export function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Random float between min and max
 */
export function randomFloat(min, max) {
  return Math.random() * (max - min) + min;
}

/**
 * Format number as Indonesian Rupiah
 */
export function formatMoney(amount) {
  if (amount < 0) return '-' + formatMoney(-amount);
  if (amount < 1000) return amount.toString();
  return amount.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/**
 * Format percentage
 */
export function formatPercent(value, decimals = 0) {
  return (value * 100).toFixed(decimals) + '%';
}

/**
 * Format GPA to 2 decimal places
 */
export function formatGPA(gpa) {
  return gpa.toFixed(2);
}

/**
 * Calculate passive income from placed items
 * @param {Array} placedItems - items in room
 * @param {Object} itemDb - item definitions
 * @param {boolean} hasElectricity - if power is available
 * @returns {number} income per tick
 */
export function calculatePassiveIncome(placedItems, itemDb, hasElectricity) {
  if (!hasElectricity) return 0;

  let totalIncome = 0;
  for (const item of placedItems) {
    const def = itemDb[item.id];
    if (!def) continue;
    totalIncome += def.baseValue * (def.level || 1);
  }
  return totalIncome * 0.01;
}

/**
 * Calculate sanity drain based on trash items
 * @param {number} trashCount - number of trash items
 * @returns {number} drain per tick
 */
export function calculateSanityDrain(trashCount) {
  return 0.5 + (0.1 * trashCount);
}

/**
 * Calculate electricity drain from placed items
 */
export function calculateElectricityDrain(placedItems, itemDb) {
  let totalDrain = 10; // base drain
  for (const item of placedItems) {
    const def = itemDb[item.id];
    if (!def || def.electricityCost <= 0) continue;
    totalDrain += def.electricityCost;
  }
  return totalDrain;
}

/**
 * Calculate work income based on GPA
 */
export function calculateWorkIncome(gpa) {
  const base = randomInt(5000, 10000);
  const gpaMultiplier = 1 + (gpa / 4.0);
  return Math.floor(base * gpaMultiplier);
}

/**
 * Calculate gym income based on sanity
 */
export function calculateGymIncome(sanity) {
  const base = randomInt(3000, 7000);
  const sanityMultiplier = sanity / 100;
  return Math.floor(base * sanityMultiplier);
}