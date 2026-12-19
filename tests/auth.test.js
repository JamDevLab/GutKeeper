// Runs in its own process: requiring server/auth reads the config and opens the data folder.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'dp-auth-'));
const auth = require('../server/auth');

test('Fehlversuche: die Liste wächst nicht unbegrenzt', () => {
  for (let i = 0; i < 25000; i++) auth.recordFail('acct:flood' + i);
  assert.ok(auth.failCount() <= 20000);
});
