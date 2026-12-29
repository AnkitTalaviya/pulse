# PULSE

![The Listener galloping down a corridor on all fours, eyeless, with a huge torn mouth.](docs/beast.jpg)

A first-person horror game that hunts you by your real heartbeat.

You are trapped in the dark with two monsters. One is blind and listens for your heart, read live from a Bluetooth heart rate band. The other takes one step every time that heart beats. Panic and they find you. Calm down, for real, and you might get out.

![Watching the creature through the slats of a locker, with a breathing guide on the left and the map on the right.](docs/locker.jpg)

*Hiding only works if your heart slows down.*

![The Echo, a blindfolded figure with its ribcage pulled open around a glowing heart.](docs/echo.jpg)

*The Echo. Its heart is in step with yours.*

## Play

**[Play in your browser](https://ankittalaviya.github.io/pulse/)**. Nothing to install. Use Chrome or Edge on a computer.

Turn on heart rate broadcast on your band, then choose **Connect heart rate band**. No band? Use the simulated pulse.

### Run it yourself

You need [Node.js](https://nodejs.org). Download or clone this repository, then double-click `Play PULSE.bat` on Windows, or run `node server.mjs` and open http://localhost:8666 in Chrome.

Find 3 fuses, return to the elevator and stay alive until it arrives. Controls are listed on the title screen.

- **The Listener** is blind and hears your heart. Calm down, hide, or drop a **decoy heart** to lure it away. Later it hunts from the ceiling.
- **The Echo** wakes after the first fuse. It takes one step with every beat of your heart, and only your flashlight holds it still.
- **Focus** (hold R or L1) shuts your eyes and listens. Each heartbeat shows what is near, through walls, and further when you are calm. The Echo can move while you do it.
- **The elevator** comes faster when you are calm.
- **Twists** change the rules of every run after your first.
- **The heartbeat you hear is yours.** Sound, controller, Focus and the Echo all follow your band's measured rate, and the exact time between beats if your band sends it. For extra dread, turn on **Lying heartbeat** on the title screen.

> **Warning:** loud jump scares and flickering lights. Do not play if you have a heart condition, panic disorder or photosensitive epilepsy. Not a medical device.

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

## Built on research

The pacing, scares and heartbeat mechanics follow published studies on fear, enjoyment and biofeedback games. [What we used, and how sure we are](docs/RESEARCH.md).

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
| `src/world.js` | 3D level and lighting |
| `src/creatures.js` | Models and movement of the Listener and the Echo |
| `src/pacing.js` | Build, peak and relax cycle, omens, run twists |
| `src/sense.js` | The Focus ability |
| `src/heartsound.js` | Synthesised lub-dub |
| `src/map.js` | Minimap of explored areas (never shows the creature) |
| `src/lines.js` | Everything the creature says without AI. Add your own lines here |
| `src/heart.js`, `src/voice.js`, `src/audio.js`, `src/report.js` | Band, speech and optional AI, sound, end screen |

## License

[MIT](LICENSE). The bundled three.js is also MIT, under [its own license](vendor/three/LICENSE).
