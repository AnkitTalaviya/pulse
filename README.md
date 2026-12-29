# PULSE

![The creature, tall and eyeless with a hanging jaw, caught in a flashlight beam. The heart rate display reads 95.](docs/beast.jpg)

A first-person horror game that hunts you by your real heartbeat.

You are trapped in the dark with something blind. It listens for your heart, read live from a Bluetooth heart rate band. Panic and it finds you. Calm down, for real, and it walks past.

![Watching the creature through the slats of a locker, with a breathing guide on the left and the map on the right.](docs/locker.jpg)

*Hiding only works if your heart slows down.*

## Play

**[Play in your browser](https://ankittalaviya.github.io/pulse/)**. Nothing to install. Use Chrome or Edge on a computer.

Turn on heart rate broadcast on your band, then choose **Connect heart rate band**. No band? Use the simulated pulse.

### Run it yourself

You need [Node.js](https://nodejs.org). Download or clone this repository, then double-click `Play PULSE.bat` on Windows, or run `node server.mjs` and open http://localhost:8666 in Chrome.

Find 3 fuses and return to the elevator. Controls are listed on the title screen.

> **Warning:** loud jump scares and flickering lights. Do not play if you have a heart condition or photosensitive epilepsy. Not a medical device.

## Will my device work?

PULSE needs a device that broadcasts heart rate over **standard Bluetooth**. Look for a setting called **HR broadcast** or **Share heart rate**. If your device works with apps like Zwift over Bluetooth, it should work here.

Only the first row has been tested. The rest is what we expect, and it varies by model.

| Device | Works? | Status |
|---|---|---|
| Xiaomi Smart Band 10 Pro | Yes, with HR broadcast on | **Tested** |
| Other Xiaomi bands with HR broadcast | Should work | Untested |
| Bluetooth chest straps and armbands (Polar, Wahoo, Coospo, Garmin HRM-Dual) | Should work, and react faster than a wrist band | Untested |
| Amazfit, Huawei, Coros, Polar watches, Whoop | Many models, if they have a broadcast setting | Untested |
| Garmin watches | Some. ANT+ only models will not work | Untested |
| Fitbit, Pixel Watch | Only some newer models, such as the Charge 6 | Untested |
| Apple Watch, Samsung Galaxy Watch | Not directly. Needs a third-party app that rebroadcasts heart rate | Untested |
| Bands with no broadcast setting | No | |

**Browser:** use Chrome or Edge on a computer with Bluetooth. Firefox, Safari and iPhones cannot connect to Bluetooth devices this way.

**Band not showing up?** Turn on the broadcast, start a workout on the band and keep it running, then try **Show all Bluetooth devices** on the title screen. Pairing it in your system's Bluetooth settings is not needed.

**No device?** Choose **Play with a simulated pulse**. It reacts to scares, running and hiding, but it is not your real heart.

Tried another device? Please open an issue and say whether it worked.

## Details

- **Band:** any monitor using the standard Bluetooth heart rate service. Turn on heart rate broadcast first. A simulated pulse is available without one.
- **Creature's voice:** built in. It reacts to your pulse, your habits and your past runs, with no AI, account or download needed.
- **Optional AI voice (only when you run the game yourself):** if you already run [Ollama](https://ollama.com), the game finds it and lets a small model improvise the lines instead. Any suitable model works; `ollama pull gemma3:4b` is a good one. If it is missing or slow, the built-in voice takes over.
- **Privacy:** your pulse and the creature's memory of you stay on your own computer.
- **Tests:** `npm test`. Adding `?test` to the address exposes `window.__pulse` for debugging.

| File | Contains |
|---|---|
| `src/logic.js` | Fear model, level generator, hearing, scare director (difficulty lives in `hearingRadius`) |
| `src/mind.js` | Creature memory, habits, tactics, adaptive cunning (`cunning`) |
| `src/main.js` | Game loop, controls, creature behaviour (`stepBeast`), scares |
| `src/world.js` | 3D level and creature model |
| `src/map.js` | Minimap of explored areas (never shows the creature) |
| `src/lines.js` | Everything the creature says without AI. Add your own lines here |
| `src/heart.js`, `src/voice.js`, `src/audio.js`, `src/report.js` | Band, speech and optional AI, sound, end screen |
