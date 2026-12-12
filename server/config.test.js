'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadConfig } = require('./config');

test('uses TOKEN as the NASA API key when set', () => {
  assert.equal(loadConfig({ TOKEN: 'my-key' }).apiKey, 'my-key');
});

test('falls back to DEMO_KEY when TOKEN is unset or empty', () => {
  assert.equal(loadConfig({}).apiKey, 'DEMO_KEY');
  assert.equal(loadConfig({ TOKEN: '' }).apiKey, 'DEMO_KEY');
});

test('uses PORT when set', () => {
  assert.equal(loadConfig({ PORT: '5000' }).port, 5000);
});

test('defaults to port 8080 when PORT is unset or invalid', () => {
  assert.equal(loadConfig({}).port, 8080);
  assert.equal(loadConfig({ PORT: 'abc' }).port, 8080);
});
