import test from 'node:test';
import assert from 'node:assert/strict';

test('API package declares Node 22 or newer and isolated start script', async () => {
  const pkg = await import('../package.json', { with: { type: 'json' } });
  assert.match(pkg.default.engines.node, />=22/);
  assert.equal(pkg.default.scripts.start, 'node src/server.js');
});
