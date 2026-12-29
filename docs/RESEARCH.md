# The research behind PULSE

What we found, what it changed in the game, and how far to trust it. These studies inspired the design. They do not prove that PULSE itself works, which would need its own study with real players.

**How we read them:** *Full text* means we read the paper. *Partly* means a mix of full text and summary. *Abstract* means only the abstract or a summary.

| Finding | What PULSE does | Source |
|---|---|---|
| In 92 haunted house visitors, fear rose steadily with average heart rate, but **enjoyment peaked at a middle level of small, quick changes**. The authors call these "just-right" deviations. | The director no longer picks the scariest option. It learns how much each scare moves your pulse and aims for a medium jolt. | Andersen et al., 2020 [1]. *Full text* |
| *Left 4 Dead* paces itself by building up, peaking, then relaxing. | `pacing.js` runs the same cycle, using your real pulse. After a chase, monsters back off. | Booth, Valve, 2009 [2]. *Abstract, and summaries by others* |
| Unpredictable threat keeps people anxious for longer than predictable threat, if the threat is unpleasant enough. | Half the scares get a warning and half do not. Some warnings lead to nothing. Timing is irregular. | Grillon et al., 2004, and Schmitz and Grillon, 2012 [3]. *Abstract* |
| Loud sounds matched to an event cause fear. **Sounds with no visible source, at loose times**, cause suspense. Quiet sounds do little. | Medium-volume sounds from behind walls grow more frequent as tension builds. Loud ones are saved for real events. | Toprac and Abdel-Meguid, 2011 [4]. *Abstract* |
| Players preferred body controls they could use directly and **see respond**. Slow signals such as heart rate suited dramatic changes to the world. Only 10 people took part. | Focus sends out a visible ring on every heartbeat, further when you are calm. | Nacke et al., 2011 [5]. *Abstract and summaries* |
| Hearing a false, fast heartbeat made people more fearful when they were already under threat. Other studies found mixed effects on the body. | Optional **Lying heartbeat** setting, off by default: the sound can drift up to 16% fast as dread builds. The number stays true. | Studies from 1988 to 2024 [6]. *Abstract* |
| Bracing for a threat can **slow** the heart before it races. | A clear dip after a scare counts as a reaction, not as calm. | Roelofs, 2017 [7]. *Abstract* |
| A horror game that got harder under stress was rated more enjoyable than the normal version (40 players, using a smartwatch). They knew it was adapting, so expectation may explain part of this. | Panic makes PULSE harder. Your own resting pulse is measured first. | *Code: Terror*, 2025 [8]. *Partly* |
| A game with biofeedback helped people carry slow breathing into a stressful task. Six breaths a minute is a common target. | The locker guide is 4 seconds in, 6 out: six breaths a minute. The end screen shows how fast you settled. | Breathing game studies, 2021 [9]. *Abstract* |
| Wrist sensors follow trends better than sudden changes. | Scares are judged over 3 to 16 seconds, never on a single reading. | Validation study, 2025 [10]. *Abstract* |

## Limits

- **We cannot measure the "sweet spot" exactly.** The haunted house study used chest electrodes and changes lasting 5 to 10 seconds. A wrist band is too smooth for that, so our medium jolt is an approximation, and its size is our own choice.
- **Most of these studies are small**, and several were not about games.
- **Evidence is mixed.** In a study of breath control in *Maid of Sker* (20 players), using real breathing did not significantly change fear. Players who found the controls difficult were more scared, so we keep controls simple instead of confusing. [11]
- **Difficulty was tuned with bots**, not people.

## Sources

1. [Playing With Fear: A Field Study in Recreational Horror](https://pmc.ncbi.nlm.nih.gov/articles/PMC7734554), *Psychological Science*
2. [The AI Systems of Left 4 Dead](https://cdn.fastly.steamstatic.com/apps/valve/2009/ai_systems_of_l4d_mike_booth.pdf)
3. [Predictable and unpredictable threat, startle study](https://angst.dl8.umn.edu/sites/angst.umn.edu/files/files/lissek20042.pdf) and [the NPU-threat test](https://pmc.ncbi.nlm.nih.gov/articles/PMC3446242)
4. [Causing Fear, Suspense, and Anxiety Using Sound Design in Computer Games](https://www.igi-global.com/chapter/causing-fear-suspense-anxiety-using/46792)
5. [Biofeedback Game Design](https://www.cs.usfca.edu/~byuksel/affectivecomputing/readings/games/nacke2011.pdf), CHI 2011
6. [False feedback and height threat](https://spiral.imperial.ac.uk/entities/publication/005f68ba-ccf7-4f40-88ee-5cc5ebd6d650), [false feedback in panic disorder](https://www.ruhr-uni-bochum.de/klipsychologie/klipsy/public/margraf%20Journals%20with%20Peer-Review/Ehlers%20et%20al.%20(1988).%20Anxiety%20induced%20by%20false%20heart%20rate%20feedback%20in%20patients%20with%20panic%20disorders.pdf), and [a study with the opposite effect on heart rate](https://doaj.org/article/f2887adb897e48df97048b53c48baf56)
7. [Freeze for action](https://pmc.ncbi.nlm.nih.gov/articles/PMC5332864), review
8. [Code: Terror](https://www.mdpi.com/2079-9292/14/19/3870), *Electronics*
9. [Breathing guidance in game-based relaxation training](https://pmc.ncbi.nlm.nih.gov/articles/PMC8695492) and [a gameful breathing app](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC7899808/)
10. [Accuracy of wearables under transient states](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12568089/), *Sensors*
11. [Respiration control in Maid of Sker](https://projekter.aau.dk/projekter/files/513943901/Mikkel_Gede_Hansen_Master_Thesis_Paper.pdf), master's thesis, Aalborg University
