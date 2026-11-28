import { describe, expect, it } from 'vitest';
import { MAT_HALF, seating, snackSpread, swatTarget } from '../../src/story/picnic';

describe('沐沐 swats a snack while everyone looks at 摸摸', () => {
  it('swats a cookie when the trip brought no strawberries', () => {
    expect(swatTarget(0)).toBe('cookie');
  });

  it('swats a strawberry when there is at least one', () => {
    expect(swatTarget(1)).toBe('strawberry');
    expect(swatTarget(3)).toBe('strawberry');
  });
});

describe('sitting down together', () => {
  const s = seating(500);

  it('the boy moves his bag to his far side, leaving the space next to him for her', () => {
    expect(s.boyBag).toBeLessThan(s.boy);
    expect(s.girl).toBeGreaterThan(s.boy);
  });

  it('摸摸 ends up squeezed between the two of them', () => {
    expect(s.momo).toBeGreaterThan(s.boy);
    expect(s.momo).toBeLessThan(s.girl);
  });

  it('everyone fits on the mat, with 沐沐 at the end next to the snacks', () => {
    for (const x of [s.boyBag, s.boy, s.momo, s.girl, s.girlBag, s.mumu]) {
      expect(Math.abs(x - 500)).toBeLessThanOrEqual(MAT_HALF);
    }
    expect(s.mumu).toBe(Math.max(s.boyBag, s.boy, s.momo, s.girl, s.girlBag, s.mumu));
  });
});

describe('snacks on the mat', () => {
  it('shows every strawberry the trip brought plus the packed cookies', () => {
    const items = snackSpread(3, 3);
    expect(items.filter((i) => i.key === 'strawberry')).toHaveLength(3);
    expect(items.filter((i) => i.key === 'cookie')).toHaveLength(3);
  });

  it('has only cookies when no strawberries were picked', () => {
    const items = snackSpread(0, 3);
    expect(items.map((i) => i.key)).toEqual(['cookie', 'cookie', 'cookie']);
  });

  it('switches to a full basket when there are too many strawberries to lay out', () => {
    const items = snackSpread(13, 3);
    expect(items.filter((i) => i.key === 'strawberry')).toHaveLength(0);
    expect(items.filter((i) => i.key === 'basket')).toHaveLength(1);
  });

  it('keeps all snacks on the mat', () => {
    for (const it of snackSpread(12, 3)) expect(Math.abs(it.dx)).toBeLessThanOrEqual(MAT_HALF);
  });
});
