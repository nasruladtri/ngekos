/**
 * Validation Utilities for Ngekos.io
 */

/**
 * Validate email format
 */
export function isValidEmail(email) {
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return re.test(email);
}

/**
 * Validate username (3-20 chars, alphanumeric + underscore)
 */
export function isValidUsername(username) {
  return /^[a-zA-Z0-9_]{3,20}$/.test(username);
}

/**
 * Validate password (min 8 chars)
 */
export function isValidPassword(password) {
  return typeof password === 'string' && password.length >= 8;
}

/**
 * Validate money amount
 */
export function isValidMoney(amount, playerMoney) {
  return typeof amount === 'number' && amount > 0 && amount <= playerMoney && Number.isInteger(amount);
}

/**
 * Validate item quantity
 */
export function isValidQuantity(qty) {
  return typeof qty === 'number' && qty > 0 && Number.isInteger(qty) && qty <= 99;
}

/**
 * Validate grid position
 */
export function isValidGridPos(x, y, gridSize = 4) {
  return (
    typeof x === 'number' &&
    typeof y === 'number' &&
    x >= 0 && x < gridSize &&
    y >= 0 && y < gridSize
  );
}

/**
 * Validate room placement
 */
export function canPlaceItem(room, itemDef, x, y) {
  if (!isValidGridPos(x, y)) return { valid: false, reason: 'Posisi tidak valid' };

  const { width = 1, height = 1 } = itemDef;
  if (!isValidGridPos(x + width - 1, y + height - 1)) {
    return { valid: false, reason: 'Item keluar dari grid' };
  }

  // Check collision
  for (const placed of room.placedItems) {
    const placedDef = room.getItemDef?.(placed.id);
    if (!placedDef) continue;

    const pw = placedDef.width || 1;
    const ph = placedDef.height || 1;

    if (
      x < placed.x + pw &&
      x + width > placed.x &&
      y < placed.y + ph &&
      y + height > placed.y
    ) {
      return { valid: false, reason: 'Bertabrakan dengan item lain' };
    }
  }

  // Check stackable
  if (itemDef.stackable) {
    const canStack = itemDef.stackableOn?.some(cat =>
      room.placedItems.some(p => {
        const def = room.getItemDef?.(p.id);
        return def?.category === cat;
      })
    );
    if (!canStack && room.placedItems.length > 0) {
      return { valid: false, reason: 'Hanya bisa ditaruh di atas furnitur' };
    }
  }

  return { valid: true };
}

/**
 * Validate gacha purchase
 */
export function canGacha(money, gachaCost = 25000) {
  return money >= gachaCost;
}

/**
 * Sanitize string (remove HTML tags)
 */
export function sanitize(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

/**
 * Form validation helper
 */
export function validateForm(formData, rules) {
  const errors = {};

  for (const [field, value] of Object.entries(formData)) {
    const fieldRules = rules[field];
    if (!fieldRules) continue;

    for (const rule of fieldRules) {
      const result = rule(value, formData);
      if (result) {
        errors[field] = result;
        break;
      }
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors
  };
}

// Common validation rules
export const rules = {
  required: (msg = 'Wajib diisi') => (val) => !val ? msg : null,
  email: (msg = 'Email tidak valid') => (val) => !isValidEmail(val) ? msg : null,
  minLength: (min, msg) => (val) => val.length < min ? (msg || `Minimal ${min} karakter`) : null,
  maxLength: (max, msg) => (val) => val.length > max ? (msg || `Maksimal ${max} karakter`) : null,
  pattern: (re, msg) => (val) => !re.test(val) ? msg : null,
  match: (field, msg) => (val, data) => val !== data[field] ? msg : null,
  min: (min, msg) => (val) => val < min ? (msg || `Minimal ${min}`) : null,
  max: (max, msg) => (val) => val > max ? (msg || `Maksimal ${max}`) : null,
};