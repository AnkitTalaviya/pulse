// Everything the title page can do without: 3D, the monsters, the voice, the map and the end screen.
// main.js loads it once the words and buttons are there, so nobody waits for 3D to read them.
export * as THREE from '../vendor/three/three.slim.js';
export { World, C, H, at } from './world.js';
export { Picture } from './picture.js';
export { Sense } from './sense.js';
export { Voice } from './voice.js';
export { drawMap } from './map.js';
export { drawReport, clock } from './report.js';
