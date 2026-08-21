import { weightedRandom, calculatePassiveIncome, calculateSanityDrain } from '../../js/utils/math.js';

describe('Math Utilities', () => {
  describe('weightedRandom', () => {
    test('returns item from pool', () => {
      const pool = [
        { id: 'a', weight: 50 },
        { id: 'b', weight: 50 }
      ];
      const result = weightedRandom(pool);
      expect(['a', 'b']).toContain(result);
    });

    test('handles single item pool', () => {
      const pool = [{ id: 'only', weight: 100 }];
      expect(weightedRandom(pool)).toBe('only');
    });

    test('handles zero weight items', () => {
      const pool = [
        { id: 'a', weight: 0 },
        { id: 'b', weight: 100 }
      ];
      expect(weightedRandom(pool)).toBe('b');
    });
  });

  describe('calculatePassiveIncome', () => {
    const itemDb = {
      item1: { baseValue: 100, level: 1 },
      item2: { baseValue: 200, level: 2 },
      item3: { baseValue: 50, level: 1 }
    };

    test('calculates income correctly with electricity', () => {
      const placedItems = [
        { id: 'item1' },
        { id: 'item2' }
      ];
      const income = calculatePassiveIncome(placedItems, itemDb, true);
      // (100*1 + 200*2) * 0.01 = 5
      expect(income).toBe(5);
    });

    test('returns 0 without electricity', () => {
      const placedItems = [{ id: 'item1' }];
      const income = calculatePassiveIncome(placedItems, itemDb, false);
      expect(income).toBe(0);
    });

    test('handles unknown items gracefully', () => {
      const placedItems = [{ id: 'unknown' }];
      const income = calculatePassiveIncome(placedItems, itemDb, true);
      expect(income).toBe(0);
    });
  });

  describe('calculateSanityDrain', () => {
    test('base drain', () => {
      expect(calculateSanityDrain(0)).toBe(0.5);
    });

    test('increases with trash count', () => {
      expect(calculateSanityDrain(5)).toBe(1.0); // 0.5 + 0.1*5
    });
  });
});