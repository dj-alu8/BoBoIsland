// Dumps the game's city map (route, ground, landmarks) for draw_route_map.py. Run: npx vite-node docs/route/dump-game.ts
import { writeFileSync } from 'node:fs';
import { CITY } from '../../src/drive/layouts';
import { buildWorld } from '../../src/drive/world';

const w = buildWorld(CITY);
writeFileSync(new URL('./data/game_city.json', import.meta.url), JSON.stringify({
  mapW: CITY.mapW, mapH: CITY.mapH, tile: 16,
  route: w.route.map((s) => [+(s.x / 16).toFixed(2), +(s.y / 16).toFixed(2)]),
  ground: Array.from(w.ground), tiles: w.tiles,
  landmarks: CITY.landmarks, plaza: CITY.plaza, boxTiles: CITY.boxTiles, roundabout: CITY.roundabout,
  roadSign: CITY.roadSign, streetNames: CITY.streetNames,
}));
console.log('route samples', w.route.length);
