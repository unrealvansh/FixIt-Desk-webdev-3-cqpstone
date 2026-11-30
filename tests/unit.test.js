const { describe, test, before: beforeAll, after: afterAll } = require('node:test');
const assert = require('node:assert/strict');
require('./setup');
const { retrieve, tokenize } = require('../src/services/retriever');
const { ruleTriage } = require('../src/services/aiService');

describe('retriever (RAG retrieval step)', () => {
  const docs = [
    { _id: '1', title: 'Water timings', content: 'Hot water from 6 AM to 9 AM.\n\nNo water? Raise a high priority complaint.' },
    { _id: '2', title: 'Wi-Fi', content: 'Connect to HOSTEL-WIFI with your student ID.' },
  ];

  test('ranks the most relevant chunk first', () => {
    const [top] = retrieve('when is hot water available', docs);
    assert.equal(top.title, 'Water timings');
    assert.equal(top.part, 1);
  });

  test('returns nothing for unrelated questions', () => {
    assert.deepEqual(retrieve('canteen menu biryani', docs), []);
  });

  test('tokenizer drops stop words and stems', () => {
    assert.deepEqual(tokenize('The fans are leaking'), ['fan', 'leak']);
  });
});

describe('rule-based triage fallback', () => {
  test('detects category and urgent priority', () => {
    assert.partialDeepStrictEqual(ruleTriage('Socket sparking', 'sparks from the switch'), { category: 'electrical', priority: 'high' });
  });
  test('defaults to other/medium', () => {
    assert.partialDeepStrictEqual(ruleTriage('Help', 'something is wrong'), { category: 'other', priority: 'medium' });
  });
});
