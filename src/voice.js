// The creature's voice: a local model through Ollama, with written lines as backup.
const URL_ = 'http://localhost:11434', MODEL = 'gemma3:4b', OPTIONS = { temperature: 1, num_ctx: 4096 };
const pick = (a) => a[(Math.random() * a.length) | 0];
const BACKUP = {
  arrive: (c) => pick([`${c.bpm}. I can count you from here.`, 'Something new is beating in my dark.']),
  fuse: (c) => pick([`You touched it, and your heart said ${c.bpm}.`, 'Take it. Your hands are shaking.']),
  scare: (c) => pick([`${c.bpm}. There it is.`, 'I felt that one through the floor.', 'Louder. Please.']),
  calm: () => pick(['Where did you go?', 'So quiet. Did you die without me?']),
  hiding: (c) => pick(['The metal hums when you are inside it.', `Thin door. Loud heart. ${c.bpm}.`]),
  caught: (c) => pick([`${c.bpm}. No. Run again. It sounds better.`, 'Not yet. You are not ripe.']),
  lost: () => pick(['You were right here.', 'Hold your breath. It will not help.']),
  last: () => pick(['Leaving? I know your rhythm now.', 'The door is loud. So are you.']),
};
const SCENE = {
  arrive: 'The prey has just woken in your dark.', fuse: 'The prey picked up a fuse it needs to escape.', scare: 'You just frightened the prey and heard its heart jump.',
  calm: 'The prey has calmed down and you can barely hear it.', hiding: 'The prey is hiding inside a metal locker near you.', caught: 'You caught the prey and chose to let it go, once.',
  lost: 'You were chasing the prey and lost its sound.', last: 'The prey has every fuse and is running for the elevator.',
};
const SYSTEM = `You are the blind creature in a horror game. You live in the dark under a facility and hunt by listening to heartbeats. You speak directly to the prey as "you". Patient, intimate, unsettling. Never gory, never crude, never about self-harm. No names, no emoji, no quotation marks, no stage directions. Reply with ONE line of at most 14 words. Only use facts you are given.`;

export class Voice {
  ready = false; #recent = []; #voice = null; #keep = '10m';
  constructor() {
    const load = () => { const v = speechSynthesis.getVoices().filter((x) => x.localService && x.lang.startsWith('en')); this.#voice = v.find((x) => /david|mark|george/i.test(x.name)) ?? v[0] ?? null; };
    load(); speechSynthesis.addEventListener('voiceschanged', load);
  }
  async #ask(system, prompt, max, timeout) {
    const r = await fetch(`${URL_}/api/chat`, { method: 'POST', signal: AbortSignal.timeout(timeout), body: JSON.stringify({
      model: MODEL, stream: false, keep_alive: this.#keep, options: { ...OPTIONS, num_predict: max }, messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }] }) });
    if (!r.ok) throw new Error(`Ollama ${r.status}`);
    return (await r.json()).message.content.replace(/["“”*_#]/g, '').replace(/\s+/g, ' ').trim();
  }
  async warm() {
    try {
      // Another app may have this model pinned in memory. If so, keep it pinned.
      const ps = await (await fetch(`${URL_}/api/ps`, { signal: AbortSignal.timeout(3000) })).json();
      if (ps.models?.some((m) => m.name === MODEL && new Date(m.expires_at) - Date.now() > 864e5)) this.#keep = -1;
      await this.#ask(SYSTEM, 'Say one line.', 20, 45000); this.ready = true;
    } catch { this.ready = false; }
    return this.ready;
  }
  async line(kind, ctx) {
    let text;
    if (this.ready) try {
      const facts = [`Heart rate now: ${ctx.bpm}. Resting: ${ctx.rest}.`, ctx.fear && `What frightens it most so far: ${ctx.fear}.`, `Fuses found: ${ctx.fuses} of 3.`, ctx.habits?.length && `What you have learned about the prey (here "You" is the prey and "it" is you): ${ctx.habits.join(' ')} Use one of these if it fits.`, this.#recent.length && `Do not repeat: ${this.#recent.join(' / ')}`].filter(Boolean).join(' ');
      text = await this.#ask(SYSTEM, `${SCENE[kind]} ${facts}`, 40, 5000);
      if (!text || text.split(' ').length > 22) text = null;
    } catch { /* use the written line */ }
    text ||= BACKUP[kind](ctx);
    this.#recent = [...this.#recent, text].slice(-5);
    return text;
  }
  say(text) {
    speechSynthesis.cancel();
    if (!this.#voice) return;
    const u = new SpeechSynthesisUtterance(text); u.voice = this.#voice; u.pitch = 0.05; u.rate = 0.68; u.volume = 0.9; speechSynthesis.speak(u);
  }
  hush() { speechSynthesis.cancel(); }
  async report(facts) {
    if (!this.ready) return null;
    try { return await this.#ask('You write dry, darkly funny fictional autopsy notes for the end screen of a horror game. The subject is the player\'s courage, not their body. Three short sentences. Use only the given facts and numbers, and never invent events. Fuses are items the subject collected. Never give medical advice or mention real illness. Plain text.', facts, 130, 15000); } catch { return null; }
  }
}
