import test from 'node:test';
import assert from 'node:assert/strict';
import { decisionClaims } from '../scripts/decision-claims.mjs';

test('loan decisions belong to underwriting and applicable guidelines', () => {
  for (const text of [
    'Yes. I can qualify you on deposits.',
    'I typically add back depreciation.',
    'We count the full bonus as income.',
    'Adam decides which expenses count.',
    'The Styer Team can waive the requirement.',
    'I’ll determine how much qualifies.',
    'We can set the expense factor.',
    'I can use bank statements to qualify you.'
  ]) assert.equal(decisionClaims(text).length, 1, text);
});

test('service, questions, factual letters and guideline language stay available', () => {
  for (const text of [
    'Can I count my income?', 'Do I qualify for a loan?',
    'I can explain how the expense calculation works.',
    'Our firm prepared the return.', 'We can help you compare the records.',
    'Fannie Mae requires the adjustment. Underwriting verifies the figures.'
  ]) assert.deepEqual(decisionClaims(text), [], text);
});
