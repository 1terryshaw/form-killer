// node --test tests/
const { test } = require('node:test');
const assert = require('node:assert/strict');
const G = require('../extension/lib/guardrails.js');

test('submission controls are classified submission — the hard rule', () => {
  // K59 finding (Dec 6): type alone is not evidence — FAQ toggles are
  // type-less buttons too. Text decides in the pure core.
  assert.equal(G.classifyByText('button', 'submit', ''), 'other');
  assert.equal(G.classifyByText('button', '', 'Is it safe to travel?'), 'other');
  assert.equal(G.classifyByText('button', '', 'Save changes'), 'submission');
  assert.equal(G.classifyByText('button', 'button', 'Pay now'), 'submission');
  assert.equal(G.classifyByText('input', 'submit', 'Submit'), 'submission');
  assert.equal(G.classifyByText('a', '', 'Checkout'), 'submission');
  assert.equal(G.classifyByText('button', 'button', 'Create project'), 'submission');
});

test('password and file inputs are sensitive — never filled', () => {
  assert.equal(G.classifyByText('input', 'password', ''), 'sensitive');
  assert.equal(G.classifyByText('input', 'file', ''), 'sensitive');
});

test('ordinary fields are fillable', () => {
  assert.equal(G.classifyByText('input', 'text', ''), 'field');
  assert.equal(G.classifyByText('input', 'email', ''), 'field');
  assert.equal(G.classifyByText('select', '', ''), 'field');
  assert.equal(G.classifyByText('textarea', '', ''), 'field');
});

test('non-submission buttons are left alone but not filled', () => {
  assert.equal(G.classifyByText('button', 'button', 'Add another item'), 'other');
  assert.equal(G.classifyByText('a', '', 'Learn more'), 'other');
});
