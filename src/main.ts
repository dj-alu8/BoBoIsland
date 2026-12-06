import Phaser from 'phaser';
import { H, W } from './config';
import './debug';
import { AlbumScene } from './scenes/Album';
import { BootScene } from './scenes/Boot';
import { DriveScene } from './scenes/Drive';
import { IntroScene } from './scenes/Intro';
import { Intro2Scene } from './scenes/Intro2';
import { Meet2Scene } from './scenes/Meet2';
import { LongDistanceScene } from './scenes/LongDistance';
import { EveningScene } from './scenes/Evening';
import { GraduationScene } from './scenes/Graduation';
import { ZhubeiScene } from './scenes/Zhubei';
import { TravelsScene } from './scenes/Travels';
import { TrainScene } from './scenes/Train';
import { PhotoScene } from './scenes/Photo';
import { PicnicScene } from './scenes/Picnic';
import { PrologueScene } from './scenes/Prologue';
import { TitleScene } from './scenes/Title';

/** Integer zoom when it fills most of the screen; otherwise fit exactly (small phones). */
function computeZoom() {
  const s = Math.min(window.innerWidth / W, window.innerHeight / H);
  const whole = Math.floor(s);
  return whole >= 1 && whole / s >= 0.8 ? whole : s;
}

async function boot() {
  try {
    await Promise.race([document.fonts.load('12px Cubic11'), new Promise((r) => setTimeout(r, 3000))]);
  } catch {
    /* fall back to system font */
  }
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: W,
    height: H,
    pixelArt: true,
    backgroundColor: '#fde9f0',
    scale: { mode: Phaser.Scale.NONE, autoCenter: Phaser.Scale.CENTER_BOTH, zoom: computeZoom() },
    input: { activePointers: 4 },
    render: { preserveDrawingBuffer: false },
    scene: [BootScene, TitleScene, PrologueScene, IntroScene, DriveScene, PicnicScene, PhotoScene, AlbumScene, TrainScene, Intro2Scene, Meet2Scene, LongDistanceScene, EveningScene, GraduationScene, ZhubeiScene, TravelsScene],
  });
  const onResize = () => game.scale.setZoom(computeZoom());
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', () => setTimeout(onResize, 200));
  (window as unknown as Record<string, unknown>).__game = game;
}

void boot();

declare const __BUILD_ID__: string;

// the worker's URL carries the build: a new build installs a new worker, which clears the old caches
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register(`sw.js?v=${__BUILD_ID__}`).catch(() => {}));
}
