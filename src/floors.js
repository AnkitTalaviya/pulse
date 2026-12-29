// The climb: four floors, each with its own look and one rule tied to the player's heart. No DOM, so `npm test` can cover it.
// ear: how well the Listener hears here (1 if left out). echo: when the Echo wakes. wet: noise of each way of moving. skip: twists that would clash with the floor's own rule.
export const FLOORS = [
  { key: 'ward', name: 'The Ward', depth: 'Floor −4', rule: 'It is blind. It hunts by the sound of your heart.', size: 17, rooms: 5, ear: 0.72, gates: 0, echo: 'none', voice: 'arrive', skip: [] },
  { key: 'flood', name: 'The Flood', depth: 'Floor −3', rule: 'Water carries every step. Crouch to move quietly, and watch for ripples that are not yours.', size: 17, rooms: 8, gates: 0, echo: 'fuse', voice: 'flood', skip: [], wet: { crouch: 1.1, walk: 3.9, sprint: 8 } },
  { key: 'nest', name: 'The Nest', depth: 'Floor −2', rule: 'The walls are alive. Some of them open for a calm heart, and close on a frightened one.', size: 19, rooms: 5, gates: 9, echo: 'fuse', voice: 'nest', skip: [] },
  { key: 'engine', name: 'The Engine', depth: 'Floor −1', rule: 'The lights run on your heartbeat. Fear lets you see. Fear lets it hear.', size: 17, rooms: 7, gates: 0, echo: 'start', voice: 'engine', skip: ['awake', 'dark'], torch: 0.4 },
];
export const LAST = FLOORS.length - 1;
/** A living wall opens for a calm heart close by, and never shuts on anyone standing in it. */
export function gateWants({ open, near, far, fear, occupied }) { return occupied || (open ? !far && fear < 0.5 : near && fear < 0.3); }
/** Join the floors of one climb into a single heart record for the end screen. */
export function joinParts(parts) {
  let off = 0; const out = { samples: [], events: [], t: 0, chases: 0, fuses: 0 };
  for (const p of parts) { out.samples.push(...p.samples.map((s) => ({ ...s, t: s.t + off }))); out.events.push(...p.events.map((e) => ({ ...e, t: e.t + off }))); out.chases += p.chases; out.fuses += p.fuses; off += p.t; }
  out.t = off; return out;
}
