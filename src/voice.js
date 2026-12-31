// The creature's voice. The built-in writer always works; if the player happens to run Ollama, it improvises instead.
import { Writer } from './lines.js';
const URL_ = 'http://localhost:11434', OPTIONS = { temperature: 1, num_ctx: 4096 };
const SCENE = {
  arrive: 'The prey has just woken in your dark.', fuse: 'The prey picked up a fuse it needs to escape.', flood: 'The prey climbed to a flooded floor, where water carries every step.', nest: 'The prey climbed to a floor with living flesh walls that open only for a calm heart.', engine: 'The prey reached the machine floor, where the lights are powered by its own heartbeat.', scare: 'You just frightened the prey and heard its heart jump.',
  calm: 'The prey has calmed down and you can barely hear it.', hiding: 'The prey is hiding inside a metal locker near you.', caught: 'You caught the prey and chose to let it go, once.',
  echo: 'A second monster has woken. It takes one step with every beat of the prey\'s heart.', lured: 'The prey tricked you with a decoy heart in a jar.', door: 'The prey is standing still, waiting for a slow elevator.',
  lost: 'You were chasing the prey and lost its sound.', last: 'The prey has every fuse and is running for the elevator.',
};
const SYSTEM = `You are the blind creature in a horror game. You live in the dark under a facility and hunt by listening to heartbeats. You speak directly to the prey as "you". Patient, intimate, unsettling. Never gory, never crude, never about self-harm. No names, no emoji, no quotation marks, no stage directions. Reply with ONE line of at most 14 words. Only use facts you are given.`;

/** Best installed chat model that runs on the player's own computer, or null. */
export function chooseModel(models = []) {
  const ok = models.filter((m) => m?.name && !m.remote_host && !/cloud/i.test(m.name) && !/embed|bge|minilm|coder|code|r1|qwq|think|reason|gpt-oss|qwen3|guard|ocr/i.test(m.name) && m.size > 5e8 && m.size < 1e10);
  const rank = (m) => { const i = ['gemma3:4b', 'gemma3', 'llama3.2', 'llama3.1', 'qwen2.5', 'mistral', 'phi'].findIndex((p) => m.name.startsWith(p)); return i < 0 ? 99 : i; };
  return ok.sort((a, b) => rank(a) - rank(b) || a.size - b.size)[0]?.name ?? null;
}

export class Voice {
  ready = false; model = null; writer = new Writer(); #recent = []; #voice = null; #keep = '10m';
  constructor() {
    if (!window.speechSynthesis) return; // lines still appear as text
    const load = () => { const v = speechSynthesis.getVoices().filter((x) => x.localService && x.lang.startsWith('en')); this.#voice = v.find((x) => /david|mark|george|daniel|alex/i.test(x.name)) ?? v[0] ?? null; };
    load(); speechSynthesis.addEventListener?.('voiceschanged', load);
  }
  async #ask(prompt, max, timeout) {
    const r = await fetch(`${URL_}/api/chat`, { method: 'POST', signal: AbortSignal.timeout(timeout), body: JSON.stringify({
      model: this.model, stream: false, keep_alive: this.#keep, options: { ...OPTIONS, num_predict: max }, messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: prompt }] }) });
    if (!r.ok) throw new Error(`Ollama ${r.status}`);
    return (await r.json()).message.content.replace(/["“”*_#]/g, '').replace(/\s+/g, ' ').trim();
  }
  /** Look for Ollama. Not finding it is normal and changes nothing for the player. */
  async warm() {
    this.ready = false;
    // Only when run locally: a public website poking at localhost would be blocked, or prompt for permission.
    if (!['localhost', '127.0.0.1'].includes(location.hostname)) return false;
    try {
      const get = async (path) => (await fetch(URL_ + path, { signal: AbortSignal.timeout(3000) })).json();
      this.model = chooseModel((await get('/api/tags')).models); if (!this.model) return false;
      // Another app may have this model pinned in memory. If so, keep it pinned.
      if ((await get('/api/ps')).models?.some((m) => m.name === this.model && new Date(m.expires_at) - Date.now() > 864e5)) this.#keep = -1;
      await this.#ask('Say one line.', 20, 45000); this.ready = true;
    } catch { /* built-in writer it is */ }
    return this.ready;
  }
  async line(kind, ctx) {
    let text;
    if (this.ready) try {
      const facts = [`Heart rate now: ${ctx.bpm}. Resting: ${ctx.rest}.`, ctx.fear && `What frightens it most so far: ${ctx.fear}.`, `Fuses found: ${ctx.fuses} of 3.`, ctx.habits?.length && `What you have learned about the prey (here "You" is the prey and "it" is you): ${ctx.habits.join(' ')} Use one of these if it fits.`, this.#recent.length && `Do not repeat: ${this.#recent.join(' / ')}`].filter(Boolean).join(' ');
      text = await this.#ask(`${SCENE[kind]} ${facts}`, 40, 4000);
      if (!text || text.split(' ').length > 22) text = null;
    } catch { this.misses = (this.misses ?? 0) + 1; if (this.misses >= 2) this.ready = false; } // too slow for this computer
    text ||= this.writer.line(kind, ctx);
    this.#recent = [...this.#recent, text].slice(-5);
    return text;
  }
  say(text) {
    if (!this.#voice) return;
    speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.voice = this.#voice; u.pitch = 0.05; u.rate = 0.68; u.volume = 0.9; speechSynthesis.speak(u);
  }
  hush() { window.speechSynthesis?.cancel(); }
}
