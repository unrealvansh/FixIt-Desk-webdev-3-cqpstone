const Anthropic = require('@anthropic-ai/sdk');
const { CATEGORIES, PRIORITIES } = require('../models/Ticket');

// Rule-based fallback so the app still works (and tests run) without an API key.
const KEYWORDS = {
  plumbing: ['water', 'leak', 'tap', 'pipe', 'flush', 'toilet', 'drain', 'geyser', 'shower', 'basin'],
  electrical: ['light', 'fan', 'switch', 'power', 'socket', 'plug', 'bulb', 'tube', 'wire', 'ac', 'mcb', 'electric'],
  internet: ['wifi', 'wi-fi', 'internet', 'lan', 'router', 'network', 'slow'],
  carpentry: ['door', 'bed', 'chair', 'table', 'cupboard', 'almirah', 'window', 'lock', 'hinge', 'drawer'],
  cleaning: ['dust', 'garbage', 'dirty', 'clean', 'pest', 'cockroach', 'rat', 'smell', 'mosquito'],
};
const URGENT = ['spark', 'shock', 'fire', 'smoke', 'burning', 'flood', 'overflow', 'no water', 'gas', 'short circuit', 'injur'];
const MINOR = ['slow', 'squeak', 'loose', 'minor', 'paint', 'dust'];

function ruleTriage(title, description) {
  const text = `${title} ${description}`.toLowerCase();
  const words = new Set(text.split(/[^a-z-]+/));
  let category = 'other';
  let best = 0;
  for (const [cat, keys] of Object.entries(KEYWORDS)) {
    const hits = keys.filter((k) => (k.includes(' ') ? text.includes(k) : words.has(k) || words.has(k + 's'))).length;
    if (hits > best) [best, category] = [hits, cat];
  }
  const priority = URGENT.some((k) => text.includes(k)) ? 'high' : MINOR.some((k) => text.includes(k)) ? 'low' : 'medium';
  return { category, priority, reason: 'Matched keywords in the complaint text', source: 'rules' };
}

class AiService {
  constructor(client = process.env.ANTHROPIC_API_KEY ? new Anthropic() : null) {
    this.client = client;
    this.model = process.env.CLAUDE_MODEL || 'claude-opus-5-5';
  }

  get enabled() {
    return this.client !== null;
  }

  async #ask(system, prompt) {
    const res = await this.client.beta.messages.create({
      model: this.model,
      max_tokens: 4000,
      output_config: { effort: 'low' },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default', // if the model declines, the API retries on a fallback model in the same call
      system,
      messages: [{ role: 'user', content: prompt }],
    });
    if (res.stop_reason === 'refusal') throw new Error('Model declined the request');
    return res.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
  }

  async triage(title, description) {
    if (!this.enabled) return ruleTriage(title, description);
    try {
      const text = await this.#ask(
        `You triage hostel maintenance complaints. Reply with only a JSON object: ` +
          `{"category": one of ${JSON.stringify(CATEGORIES)}, "priority": one of ${JSON.stringify(PRIORITIES)}, "reason": short sentence}. ` +
          `high = safety risk or a basic need (water, power) is down; low = cosmetic or minor.`,
        `Title: ${title}\nDescription: ${description}`
      );
      const out = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
      if (!CATEGORIES.includes(out.category) || !PRIORITIES.includes(out.priority)) throw new Error('Bad AI output');
      return { category: out.category, priority: out.priority, reason: String(out.reason || ''), source: 'ai' };
    } catch (err) {
      console.warn('AI triage failed, using rules:', err.message);
      return ruleTriage(title, description);
    }
  }

  // Generation step of RAG: answer only from the retrieved chunks.
  async answer(question, chunks) {
    const sources = chunks.map((c) => ({ title: c.title, part: c.part, score: Math.round(c.score * 100) / 100 }));
    if (chunks.length === 0) {
      return { answer: "I couldn't find this in the hostel help documents. Please raise a complaint so the warden can help.", sources, source: 'none' };
    }
    if (!this.enabled) {
      return { answer: chunks[0].text, sources, source: 'retrieval-only' };
    }
    try {
      const context = chunks.map((c, i) => `[${i + 1}] ${c.title}\n${c.text}`).join('\n\n');
      const answer = await this.#ask(
        'You are the help desk of a hostel maintenance office. Answer the resident using ONLY the numbered context. ' +
          'Cite sources like [1]. If the context does not contain the answer, say so and suggest raising a complaint. Keep it under 120 words.',
        `Context:\n${context}\n\nQuestion: ${question}`
      );
      return { answer, sources, source: 'ai' };
    } catch (err) {
      console.warn('AI answer failed, returning best chunk:', err.message);
      return { answer: chunks[0].text, sources, source: 'retrieval-only' };
    }
  }
}

module.exports = new AiService();
module.exports.AiService = AiService;
module.exports.ruleTriage = ruleTriage;
