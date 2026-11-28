// Pure rules of the picnic: what's on the mat, who sits where. Shared by the Picnic scene and the memory photo
// so the photo shows exactly the picnic that just happened.

export type Snack = 'strawberry' | 'cookie';

/** 沐沐 paws at a strawberry if the trip brought any, otherwise at one of the packed cookies. */
export function swatTarget(strawberries: number): Snack {
  return strawberries > 0 ? 'strawberry' : 'cookie';
}

/** Half the width of the laid-out mat (px). Everything sits within ±MAT_HALF of the spot. */
export const MAT_HALF = 66;

/** Where everyone sits, as world x positions, for a mat centred at `x`. */
export function seating(x: number) {
  return {
    boyBag: x - 52, // pushed to his far side to leave room for her
    boy: x - 34,
    momo: x - 10, // squeezed in between
    girl: x + 14,
    girlBag: x + 36,
    mumu: x + 54, // at the end, right next to the snacks
  };
}

export interface SnackItem {
  key: 'strawberry' | 'cookie' | 'basket';
  dx: number;
  dy: number;
}

/** Snacks laid along the front of the mat: cookies, then the strawberries (or one full basket past 12). */
export function snackSpread(strawberries: number, cookies: number): SnackItem[] {
  const items: SnackItem[] = [];
  for (let i = 0; i < cookies; i++) items.push({ key: 'cookie', dx: -36 + i * 8, dy: 0 });
  if (strawberries > 12) {
    items.push({ key: 'basket', dx: 4, dy: 0 });
  } else {
    for (let i = 0; i < strawberries; i++) {
      const row = Math.floor(i / 6);
      items.push({ key: 'strawberry', dx: -8 + (i % 6) * 7 + row * 3, dy: -row * 4 });
    }
  }
  return items;
}
