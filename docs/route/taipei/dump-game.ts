// Dumps chapter 2's Taipei map (route, ground, landmarks) for draw_route_map.py. Run: npx vite-node docs/route/taipei/dump-game.ts
import { writeFileSync } from 'node:fs';
import { TAIPEI } from '../../../src/drive/layouts';
import { buildWorld } from '../../../src/drive/world';

const w = buildWorld(TAIPEI);
writeFileSync(new URL('./data/game_taipei.json', import.meta.url), JSON.stringify({
  mapW: TAIPEI.mapW, mapH: TAIPEI.mapH,
  route: w.route.map((s) => [+(s.x / 16).toFixed(2), +(s.y / 16).toFixed(2)]),
  ground: Array.from(w.ground), tiles: w.tiles,
  landmarks: TAIPEI.landmarks, roundabout: TAIPEI.roundabout, streetNames: TAIPEI.streetNames, park: TAIPEI.park,
}));
console.log('route samples', w.route.length);
