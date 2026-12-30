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

test('Fehlversuche: ein sehr langer Name belegt keinen Speicher', () => {
  const cfg = require('../server/config'), before = cfg.MULTIUSER;
  cfg.MULTIUSER = true;
  try {
    assert.ok(auth.failKey('x'.repeat(1_000_000)).length < 100);
    assert.equal(auth.failKey(' Bob '), auth.failKey('bob'));
  } finally { cfg.MULTIUSER = before; }
});

test('Proxy: ein gefälschter Kopf macht aus einer öffentlichen Adresse keine private', () => {
  const cfg = require('../server/config'), before = cfg.TRUST_PROXY;
  cfg.TRUST_PROXY = true;
  const ip = (headers) => auth.clientIp({ headers, socket: { remoteAddress: '127.0.0.1' } });
  try {
    // Caddy setzt nur X-Forwarded-For und reicht ein X-Real-IP des Besuchers unverändert durch
    assert.equal(auth.isPrivate(ip({ 'x-real-ip': '192.168.1.2', 'x-forwarded-for': '203.0.113.9' })), false);
    // nginx nur mit X-Real-IP: ein gefälschtes X-Forwarded-For hilft auch nicht
    assert.equal(auth.isPrivate(ip({ 'x-real-ip': '203.0.113.9', 'x-forwarded-for': '192.168.1.2' })), false);
    assert.equal(auth.isPrivate(ip({ 'x-forwarded-for': '192.168.1.2, 203.0.113.9' })), false);
    assert.equal(ip({ 'x-real-ip': '192.168.1.5', 'x-forwarded-for': '192.168.1.5' }), '192.168.1.5');
    assert.equal(ip({ 'x-real-ip': '192.168.1.5' }), '192.168.1.5');
    assert.equal(ip({}), '127.0.0.1');
  } finally { cfg.TRUST_PROXY = before; }
  for (const bad of ['fc', 'fd-irgendwas', '10.0.0.999', '10.0.0.1, 8.8.8.8']) assert.equal(auth.isPrivate(bad), false, bad);
  for (const good of ['10.1.2.3', '::ffff:192.168.1.5', 'fd12:3456::1', 'fe80::1', '::1']) assert.equal(auth.isPrivate(good), true, good);
});
