import Phaser from 'phaser';
// Test hooks. Only active when the URL contains ?test — never in normal play.
// ?test&autopilot=plain|balloon&speed=4&touch=1
const params = new URLSearchParams(location.search);

export type AutopilotPlan = 'plain' | 'balloon' | null;

export const DEBUG = {
  enabled: params.has('test'),
  autopilot: (params.has('test') ? params.get('autopilot') : null) as AutopilotPlan,
  speed: params.has('test') ? Math.max(1, Number(params.get('speed') ?? 1)) : 1,
  forceTouch: params.get('touch') === '1',
};

/** Virtual buttons the autopilot presses; they go through the same Controls path as keys and touch. */
export const virtualInput = {
  left: false,
  right: false,
  stop: false,
  drift: false,
  balloon: false,
  jump: false,
  action: false,
};

/** Facts the game reports for verification (read by tests via window.__bubble.state). */
export const report = {
  scene: '',
  strawberries: 0,
  balloonsDropped: 0,
  boxesOpened: 0,
  maxBoxesByOneBalloon: 0,
  usedDrift: false,
  usedJump: false,
  spot: '' as string,
  photoSaved: false,
  photoStrawberries: -1,
  car: { x: 0, y: 0, heading: 0, speed: 0, drifting: false },
  picnicPhase: '',
};

export function resetReport() {
  Object.assign(report, {
    strawberries: 0, balloonsDropped: 0, boxesOpened: 0, maxBoxesByOneBalloon: 0,
    usedDrift: false, usedJump: false, spot: '', photoSaved: false, photoStrawberries: -1, picnicPhase: '',
  });
}

export function applySpeed(scene: Phaser.Scene) {
  if (DEBUG.speed !== 1) {
    scene.time.timeScale = DEBUG.speed;
    scene.tweens.timeScale = DEBUG.speed;
  }
}

if (DEBUG.enabled) {
  (window as unknown as Record<string, unknown>).__bubble = { report, virtualInput, DEBUG };
}
