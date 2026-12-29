// The built-in writer: everything the creature says without any AI installed. No DOM, so `npm test` can cover it.
// A plain string always fits. [test, line] is only used when the test is true, so every claim is a fact.
const s = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const LINES = {
  arrive: [
    'Something new is beating in my dark.', (c) => `${c.bpm}. I can count you from here.`, 'Walk softly. I am not listening to your feet.', 'You brought a drum into my house.', 'Come in. I have been so bored of silence.',
    [(c) => c.runs > 0, 'I know this rhythm. You came back.'], [(c) => c.runs > 2, (c) => `${s(c.runs, 'visit')}. You must like it here.`], [(c) => c.escapes > 0, 'You left me once. I practised.'], [(c) => c.deaths > 0 && !c.escapes, 'Back again. It ended badly for you last time.'], [(c) => c.bpm < c.rest + 4, 'So calm. That will not last.'],
  ],
  flood: [
    'You wade like something wounded.', 'The water tells me where you put your feet.', 'Stand still. Let the ripples come back to me.', 'It is cold. I hear it in your chest.', 'I have been under here a long time.', (c) => `${c.bpm}. Even the water shakes.`,
  ],
  nest: [
    'These walls had names once.', 'It likes you. It is warm when you are calm.', 'Do not run in here. It closes when it is frightened. So do you.', 'Everything in here has a pulse. Yours is the one I want.', 'Lean on the wall. Go on. It leans back.',
  ],
  engine: [
    'You are keeping the lights on. Thank you.', 'This place needed a heart. You brought one.', 'Calm, and you are blind like me.', 'Light for you. Noise for me.', (c) => `${c.bpm} flickers a minute. So bright. So loud.`, 'One more door above you. I know how this ends.',
  ],
  fuse: [
    'Take it. Your hands are shaking.', (c) => `You touched it, and your heart said ${c.bpm}.`, 'I heard the metal. I heard you hope.', 'Hope makes such a loud sound.', 'Carry it carefully. I am coming to see.',
    [(c) => c.fuses === 1, 'One. You think this is going well.'], [(c) => c.fuses === 1, 'One small light. It will not save you.'], [(c) => c.fuses === 2, 'Two. Now you have something to lose.'], [(c) => c.fuses === 2, 'One more, and I stop being patient.'], [(c) => c.bpm < c.rest + 6, 'You barely flinched. I dislike that.'],
  ],
  scare: [
    'There it is.', 'I felt that one through the floor.', 'Louder. Please.', 'Oh, that was lovely. Again.', (c) => `${c.bpm}. There you are.`, 'Your chest gives you away.',
    [(c) => c.bpm - c.rest >= 12, (c) => `${c.bpm - c.rest} beats faster than when you walked in.`], [(c) => c.bpm - c.rest >= 25, 'It is trying to climb out of you.'],
    [(c) => c.scare === 'darkness', 'You do not like the dark. I live in it.'], [(c) => c.scare === 'whisper', 'You keep listening for whispers. So I whisper.'], [(c) => c.scare === 'footsteps', 'You always check behind you. Good.'], [(c) => c.scare === 'silence', 'It is the quiet that ruins you. I noticed.'], [(c) => c.scare === 'figure', 'You saw me standing there. I saw nothing. I heard everything.'],
  ],
  calm: [
    'Where did you go?', 'So quiet. Did you die without me?', 'Clever. Breathe slowly. I can wait.', 'I had you. Where is that lovely noise?', 'You learned to be still. Who taught you?', (c) => `Was it ${c.bpm}? I can hardly hear you.`, [(c) => c.escapes > 0, 'This is how you got out before.'],
  ],
  hiding: [
    'The metal hums when you are inside it.', 'Thin door. Loud heart.', 'Are you in this one?', (c) => `${c.bpm}, behind a little steel door.`, 'I can stand here all night. Can you?', 'Small box. Not much air.',
    [(c) => c.hides >= 2, 'A locker. Again.'], [(c) => c.hides >= 3, (c) => `${s(c.hides, 'time')} you have hidden. I keep count.`], [(c) => c.bpm - c.rest >= 15, 'The door is shut, and I still hear you.'],
  ],
  caught: [
    'No. Run again. It sounds better.', 'Not yet. You are not ripe.', (c) => `${c.bpm}. I want to hear it go higher.`, 'Go on. I will count to nothing.', 'That was too quick. Try again for me.', [(c) => c.fuses > 0, 'Keep your little lights. Run.'], [(c) => c.fuses === 0, 'You had not even found one.'], [(c) => c.deaths > 1, 'You always end up here, in my hands.'],
  ],
  lost: [
    'You were right here.', 'Hold your breath. It will not help.', 'Every drum tires, little one.', 'Run, then. I will follow the echo.', 'You will get loud again. They always do.', [(c) => c.hides >= 2, 'Shall I start with the lockers?'], [(c) => c.runs > 1, 'You run the way you always run.'],
  ],
  echo: [
    'I am not alone down here. Neither are you.', 'That one has no patience. It has your rhythm.', 'It walks on your heartbeat. Go on, panic.', 'I hunt you. It simply arrives.', 'Every beat brings it closer. Count with me.', (c) => `${c.bpm} steps a minute. That is how fast it comes.`,
  ],
  lured: [
    'That was not you.', 'Glass. You gave me glass.', 'A little heart in a jar. Cruel. I like it.', 'You learn. So do I.', 'It tasted of nothing.', 'Another false heart. How many have you got?',
  ],
  door: [
    'I hear the cable. I hear you waiting.', 'Slow machine. Fast heart.', 'It is a long way down to you.', 'Stand still. Let me find the door too.', 'You were so close. Stay there.', [(c) => c.escapes > 0, 'You will not leave twice.'],
  ],
  last: [
    'Leaving? I know your rhythm now.', 'The door is loud. So are you.', 'Three lights, and one of us between you and the door.', (c) => `${c.bpm}. So close. So loud.`, 'Go home. I will hear you from there.', [(c) => c.escapes > 0, 'Not this time.'],
  ],
};
export class Writer {
  constructor(rand = Math.random) { this.rand = rand; this.used = []; }
  #pick(list, c) {
    const open = list.map((l) => (Array.isArray(l) ? { l: l[1], w: l[0](c) ? 2.5 : 0 } : { l, w: 1 })).filter((o) => o.w);
    let fresh = open.filter((o) => !this.used.includes(o.l));
    if (!fresh.length) { this.used = this.used.filter((u) => !open.some((o) => o.l === u)); fresh = open; }
    let r = this.rand() * fresh.reduce((a, o) => a + o.w, 0), hit = fresh.at(-1); for (const o of fresh) if ((r -= o.w) <= 0) { hit = o; break; }
    this.used.push(hit.l); return typeof hit.l === 'function' ? hit.l(c) : hit.l;
  }
  line(kind, c) { return this.#pick(LINES[kind], c); }
  /** End-screen note. r: how, rest, peak, seconds, fuses, chases, hides, scare (label or null). */
  autopsy(r) {
    const rise = Math.round(r.peak - r.rest), pick = (...a) => a[(this.rand() * a.length) | 0], min = Math.floor(r.seconds / 60), time = min ? s(min, 'minute') : s(Math.floor(r.seconds), 'second');
    const first = { escaped: pick(`Subject walked out after ${time}, mostly intact.`, `Subject survived ${time} and will claim it was easy.`), dead: pick(`Subject lasted ${time}. Cause of failure: own heartbeat.`, `Subject was located by sound after ${time}.`), quit: pick(`Subject left after ${time}. The creature is telling everyone.`, `Subject resigned after ${time}, citing personal reasons.`) }[r.how];
    const second = rise >= 30 ? `The pulse climbed ${rise} above resting, which could be heard from the next building.` : rise >= 12 ? `The pulse rose ${rise} above resting, despite any claims of bravery.` : `The pulse rose only ${Math.max(0, rise)} above resting. Either brave or not paying attention.`;
    const third = r.scare ? `Chief weakness: ${r.scare.toLowerCase()}.` : r.hides > 2 ? `Hid in lockers ${s(r.hides, 'time')}. The lockers have asked for privacy.` : r.chases ? `Chased ${s(r.chases, 'time')}, enjoyed none of them.` : r.how === 'escaped' ? 'Never chased once. The creature is taking it personally.' : `Fuses recovered: ${r.fuses}.`;
    return `${first} ${second} ${third}`;
  }
}
