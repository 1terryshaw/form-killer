// node --test tests/
const { test } = require('node:test');
const assert = require('node:assert/strict');
const M = require('../extension/lib/mapper.js');

const FIELDS = [
  { index: 0, tag: 'input', type: 'text', name: 'full_name', id: '', label: 'Your name' },
  { index: 1, tag: 'input', type: 'email', name: 'email', id: '', label: 'Email address' },
  { index: 2, tag: 'input', type: 'tel', name: 'phone', id: '', label: 'Phone number' },
  { index: 3, tag: 'input', type: 'password', name: 'pw', id: '', label: 'Password' },
];

test('maps a claim-form intent set to the right fields', () => {
  const { plan, unmatched } = M.buildPlan(FIELDS, [
    { key: 'owner_name', patterns: ['your name', 'full name'], value: 'Ada' },
    { key: 'owner_email', patterns: ['email'], value: 'ada@example.com' },
    { key: 'business_phone', patterns: ['phone'], value: '555-0100' },
  ]);
  assert.equal(plan.length, 3);
  assert.equal(plan.find((p) => p.intent === 'owner_email').index, 1);
  assert.equal(plan.find((p) => p.intent === 'business_phone').index, 2);
  assert.equal(unmatched.length, 0);
});

test('an intent never steals a field already claimed by a better match', () => {
  const { plan } = M.buildPlan(FIELDS, [
    { key: 'owner_email', patterns: ['email'], value: 'a@b.c' },
    { key: 'backup_email', patterns: ['email'], value: 'd@e.f' },
  ]);
  assert.equal(plan.length, 1);
  assert.equal(plan[0].intent, 'owner_email');
});

test('unmatched intents are reported, not guessed', () => {
  const { plan, unmatched } = M.buildPlan(FIELDS, [
    { key: 'favourite_colour', patterns: ['favourite colour'], value: 'blue' },
  ]);
  assert.equal(plan.length, 0);
  assert.equal(unmatched.length, 1);
  assert.equal(unmatched[0].intent, 'favourite_colour');
});

test('an email input belongs to the email intent, not business name', () => {
  // The live claim page (Dec 6 2026): one "Business Email" input. The
  // business-name intent (pattern "business") must not steal it, whatever
  // order the intents arrive in.
  const fields = [{ index: 0, tag: 'input', type: 'email', label: 'Business Email', name: 'email', id: 'email' }];
  const intents = [
    { key: 'business name', patterns: ['business name', 'company name', 'business'], value: '1-Lad Electric' },
    { key: 'email', patterns: ['email'], value: 'terenceshaw@muse.ai' },
  ];
  const { plan, unmatched } = M.buildPlan(fields, intents);
  assert.equal(plan.length, 1);
  assert.equal(plan[0].intent, 'email');
  assert.equal(plan[0].value, 'terenceshaw@muse.ai');
  assert.deepEqual(unmatched.map((u) => u.intent), ['business name']);
});

test('a checkbox never takes a text intent, whatever its label says', () => {
  const fields = [{ index: 0, tag: 'input', type: 'checkbox', label: 'Yes, email me listing updates', name: 'optin', id: 'optin' }];
  const intents = [{ key: 'email', patterns: ['email'], value: 'a@b.c' }];
  const { plan, unmatched } = M.buildPlan(fields, intents);
  assert.equal(plan.length, 0);
  assert.equal(unmatched.length, 1);
});
