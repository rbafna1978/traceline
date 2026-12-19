import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readJson } from '../src/http.js';

// Jira answers some writes (create issue link, transition) with 201/204 and an empty body.
const fakeResponse = (text) => ({ text: async () => text });

test('empty body reads as null', async () => {
  assert.equal(await readJson(fakeResponse('')), null);
});

test('JSON body is parsed', async () => {
  assert.deepEqual(await readJson(fakeResponse('{"id":"1"}')), { id: '1' });
});
