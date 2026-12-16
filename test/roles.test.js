import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectRoleMap, roleOf } from '../src/engine/roles.js';

const issue = (type, labels = []) => ({ key: 'X-1', type, labels });

test('a role label beats the issue type', () => {
  const map = detectRoleMap(['Story', 'Bug']);
  assert.equal(roleOf(issue('Story', ['trace-risk']), map), 'risk');
});

test('with a Requirement type, Story and Epic are changes', () => {
  const map = detectRoleMap(['Requirement', 'Story', 'Epic', 'Test', 'Risk']);
  assert.equal(roleOf(issue('Story'), map), 'change');
  assert.equal(roleOf(issue('Epic'), map), 'change');
  assert.equal(roleOf(issue('Requirement'), map), 'requirement');
});

test('without a Requirement type, Story is a requirement and Epic is grouping', () => {
  const map = detectRoleMap(['Story', 'Epic', 'Task', 'Bug']);
  assert.equal(roleOf(issue('Story'), map), 'requirement');
  assert.equal(roleOf(issue('Epic'), map), 'grouping');
  assert.equal(roleOf(issue('Bug'), map), 'change');
});

test('test and risk type synonyms match case-insensitively', () => {
  const map = detectRoleMap(['test case', 'VERIFICATION', 'Hazard']);
  assert.equal(roleOf(issue('Test Case'), map), 'test');
  assert.equal(roleOf(issue('Verification'), map), 'test');
  assert.equal(roleOf(issue('hazard'), map), 'risk');
});

test('an override beats the type default', () => {
  const map = detectRoleMap(['Story', 'Task'], { Task: 'requirement' });
  assert.equal(roleOf(issue('Task'), map), 'requirement');
});

test('an unknown type is a change', () => {
  assert.equal(roleOf(issue('Spike'), detectRoleMap(['Story'])), 'change');
});
