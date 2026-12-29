# PULSE

![The creature, tall and eyeless with a hanging jaw, caught in a flashlight beam. The heart rate display reads 95.](docs/beast.jpg)

A first-person horror game that hunts you by your real heartbeat.

You are trapped in the dark with something blind. It listens for your heart, read live from a Bluetooth heart rate band. Panic and it finds you. Calm down, for real, and it walks past.

![Watching the creature through the slats of a locker, with a breathing guide on the left and the map on the right.](docs/locker.jpg)

*Hiding only works if your heart slows down.*

## Play

You need Windows, Chrome and [Node.js](https://nodejs.org).

1. Download or clone this repository.
2. Double-click `Play PULSE.bat`. The first run installs three.js.
3. Turn on heart rate broadcast on your band, then choose **Connect heart rate band**.

On other systems, run `npm install` and `node server.mjs`, then open http://localhost:8666 in Chrome.

Find 3 fuses and return to the elevator. Controls are listed on the title screen.

> **Warning:** loud jump scares and flickering lights. Do not play if you have a heart condition or photosensitive epilepsy. Not a medical device.

## Details

- **Band:** any monitor using the standard Bluetooth heart rate service. Turn on heart rate broadcast first. A simulated pulse is available without one.
- **Creature's voice:** Ollama `gemma3:4b` on this PC, with written backup lines if Ollama is off.
- **Tests:** `npm test`. Adding `?test` to the address exposes `window.__pulse` for debugging.

| File | Contains |
|---|---|
| `src/logic.js` | Fear model, level generator, hearing, scare director (difficulty lives in `hearingRadius`) |
| `src/mind.js` | Creature memory, habits, tactics, adaptive cunning (`cunning`) |
| `src/main.js` | Game loop, controls, creature behaviour (`stepBeast`), scares |
| `src/world.js` | 3D level and creature model |
| `src/map.js` | Minimap of explored areas (never shows the creature) |
| `src/heart.js`, `src/voice.js`, `src/audio.js`, `src/report.js` | Band, AI lines, sound, end screen |
