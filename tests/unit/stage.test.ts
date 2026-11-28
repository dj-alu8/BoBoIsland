import { describe, expect, it } from 'vitest';
import { seating } from '../../src/story/picnic';
import {
  BUBBLE_H, CAT_BOX, GROUND_Y, PERSON_BOX, PERSON_SEATED_BOX, PICNIC_TOUCH, STAGE, W, framing,
  type Rect, circleHitsRect,
} from '../../src/story/stage';

/** A box standing on `feetY` centred on world x, converted to screen space for a camera at scrollX. */
function onScreen(worldX: number, feetY: number, box: { w: number; h: number }, scrollX: number): Rect {
  return { x: worldX - scrollX - box.w / 2, y: feetY - box.h, w: box.w, h: box.h };
}

function bubbleAbove(r: Rect): Rect {
  return { x: r.x + r.w / 2 - 60, y: r.y - BUBBLE_H - 4, w: 120, h: BUBBLE_H };
}

function assertClear(rects: Rect[], label: string) {
  for (const r of rects) {
    expect(r.x, `${label} left edge on screen`).toBeGreaterThanOrEqual(0);
    expect(r.x + r.w, `${label} right edge on screen`).toBeLessThanOrEqual(W);
    for (const b of PICNIC_TOUCH) {
      expect(circleHitsRect(b, r), `${label} overlaps the ${b.action} button`).toBe(false);
    }
  }
}

describe('phone landscape: touch buttons never cover the story', () => {
  it('the meeting shot shows the 南商 name plate, her and him, clear of the buttons', () => {
    const sx = framing(STAGE.girlStop - 20, STAGE.boyWait + 20);
    const plate: Rect = { x: STAGE.gateX - STAGE.plateW / 2 - sx, y: STAGE.plateY, w: STAGE.plateW, h: STAGE.plateH };
    const girl = onScreen(STAGE.girlStop, GROUND_Y, PERSON_BOX, sx);
    const boy = onScreen(STAGE.boyWait, GROUND_Y, PERSON_BOX, sx);
    assertClear([plate, girl, boy, bubbleAbove(girl), bubbleAbove(boy)], 'meeting');
  });

  for (const spot of ['tree', 'rock'] as const) {
    it(`sitting together at the ${spot} keeps everyone and their speech clear of the buttons`, () => {
      const x = STAGE.spots[spot];
      const feet = spot === 'tree' ? GROUND_Y : STAGE.rock.top;
      const s = seating(x);
      const sx = framing(s.boyBag - 10, s.mumu + 10);
      const boy = onScreen(s.boy, feet, PERSON_SEATED_BOX, sx);
      const girl = onScreen(s.girl, feet, PERSON_SEATED_BOX, sx);
      assertClear(
        [
          boy, girl, bubbleAbove(boy), bubbleAbove(girl),
          onScreen(s.momo, feet, CAT_BOX, sx), onScreen(s.mumu, feet, CAT_BOX, sx),
          onScreen(s.boyBag, feet, { w: 14, h: 12 }, sx), onScreen(s.girlBag, feet, { w: 14, h: 14 }, sx),
        ],
        `sitting at ${spot}`,
      );
    });
  }

  it('the tree picnic spot is only a few steps from the school gate', () => {
    expect(STAGE.spots.tree - STAGE.gateX).toBeLessThanOrEqual(260);
  });
});

describe('the reveal at 南商, walking right from the kart', () => {
  const visibleAt = (mumuX: number, worldX: number) => {
    const sx = framing(mumuX - W / 2, mumuX + W / 2);
    return worldX - sx >= 0 && worldX - sx <= W;
  };

  it('starts on the parked kart and the street, with the school still out of view', () => {
    expect(visibleAt(STAGE.mumuStart, STAGE.kartX)).toBe(true);
    expect(visibleAt(STAGE.mumuStart, STAGE.gateX - STAGE.plateW / 2)).toBe(false);
  });

  it('shows the 南商 name plate before she walks out, and both of them before the meeting starts', () => {
    expect(visibleAt(STAGE.girlTrigger, STAGE.gateX)).toBe(true);
    expect(visibleAt(STAGE.meetTrigger, STAGE.girlStop)).toBe(true);
    expect(visibleAt(STAGE.meetTrigger, STAGE.boyWait)).toBe(true);
    expect(STAGE.girlTrigger).toBeLessThan(STAGE.meetTrigger);
  });

  it('when they look back, the shot of 摸摸 climbing off the kart keeps it clear of the buttons', () => {
    const sx = framing(STAGE.kartX - 100, STAGE.kartX + 100);
    for (const x of [STAGE.kartX, STAGE.kartX + 30]) {
      const r: Rect = { x: x - sx - 25, y: GROUND_Y - 32, w: 50, h: 32 };
      for (const b of PICNIC_TOUCH) expect(circleHitsRect(b, r), `kart/摸摸 under ${b.action}`).toBe(false);
    }
  });

  it('沐沐 watching the meeting stays on screen and clear of the buttons', () => {
    const sx = framing(STAGE.girlStop - 20, STAGE.boyWait + 20);
    const r = onScreen(STAGE.mumuWatch, GROUND_Y, CAT_BOX, sx);
    assertClear([r], '沐沐 watching');
  });
});
