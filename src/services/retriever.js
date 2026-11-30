// Retrieval step of RAG: split documents into chunks, turn each chunk into a TF-IDF vector,
// and rank chunks by cosine similarity with the question.
// shortcut: TF-IDF instead of neural embeddings + vector DB; fine for a few hundred docs,
// swap for an embeddings API + Atlas Vector Search / pgvector when the knowledge base grows.

const STOP = new Set('a an the is are was were be to of in on for and or with at by it this that my our your i we you how what when where who can do does not no from as if me'.split(' '));

const tokenize = (text) =>
  String(text).toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/)
    .filter((w) => w.length > 1 && !STOP.has(w))
    .map((w) => w.replace(/(ing|es|s)$/, '')); // tiny stemmer: "leaking"->"leak", "fans"->"fan"

function chunkDocs(docs) {
  const chunks = [];
  for (const doc of docs) {
    const paras = String(doc.content).split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
    paras.forEach((text, i) => chunks.push({ docId: String(doc._id), title: doc.title, part: i + 1, text }));
  }
  return chunks;
}

function retrieve(question, docs, k = 3) {
  const chunks = chunkDocs(docs);
  const tokenLists = chunks.map((c) => tokenize(c.title + ' ' + c.text));
  const df = new Map();
  tokenLists.forEach((tokens) => new Set(tokens).forEach((t) => df.set(t, (df.get(t) || 0) + 1)));
  const idf = (t) => Math.log((chunks.length + 1) / ((df.get(t) || 0) + 1)) + 1;

  const vector = (tokens) => {
    const v = new Map();
    tokens.forEach((t) => v.set(t, (v.get(t) || 0) + 1));
    for (const [t, tf] of v) v.set(t, tf * idf(t));
    return v;
  };
  const norm = (v) => Math.sqrt([...v.values()].reduce((s, x) => s + x * x, 0)) || 1;

  const q = vector(tokenize(question));
  const qn = norm(q);
  return chunks
    .map((chunk, i) => {
      const v = vector(tokenLists[i]);
      let dot = 0;
      for (const [t, w] of q) dot += w * (v.get(t) || 0);
      return { ...chunk, score: dot / (qn * norm(v)) };
    })
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}

module.exports = { retrieve, tokenize, chunkDocs };
