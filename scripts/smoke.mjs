import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const base = 'http://127.0.0.1:3000/api/v1';
async function request(path, actor = 'guest', body) {
  const headers = { 'X-Demo-Actor': actor };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  return fetch(`${base}/${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
}
async function data(path, actor, body) {
  const response = await request(path, actor, body);
  const result = await response.json();
  assert.equal(response.status, 200, result.error);
  return result.data;
}
const health = await (await request('health')).json();
assert.equal(
  health.mode,
  'demo',
  'Run smoke checks against the disposable local demo only.',
);
const before = await data('progress', 'yassir');
const form = new FormData();
form.set(
  'image',
  new Blob([readFileSync('apps/mobile/assets/icon.png')], {
    type: 'image/png',
  }),
  'fixture.png',
);
const uploadResponse = await fetch(`${base}/uploads`, {
  method: 'POST',
  headers: { 'X-Demo-Actor': 'yassir' },
  body: form,
});
assert.equal(uploadResponse.status, 200);
const uploaded = (await uploadResponse.json()).data.path;
const report = await data('cleanups', 'yassir', {
  title: 'Lokaler Integrationstest',
  description: 'Synthetische Testmeldung für die lokale Entwicklung.',
  latitude: 50.7565,
  longitude: 6.0964,
  photoPath: uploaded,
});
assert.equal(report.analysis.outcome, 'inconclusive');
assert.equal((await data(`cleanups/${report.id}`)).status, 'hazard_review');
assert.equal(
  (await request(`cleanups/${report.id}/join`, 'yassir', {})).status,
  409,
);
assert.equal(
  (await request(`evidence?path=${encodeURIComponent(uploaded)}`)).status,
  401,
);
assert.equal(
  (await request(`evidence?path=${encodeURIComponent(uploaded)}`, 'yannick'))
    .status,
  403,
);
await data(`cleanups/${report.id}/review`, 'reviewer', {
  decision: 'release_report',
  reason: 'Nur synthetische Testdaten, zur Ablaufprüfung freigegeben',
});
for (const actor of ['yassir', 'yassir', 'yannick', 'yannick'])
  await data(`cleanups/${report.id}/join`, actor, {});
assert.equal((await data(`cleanups/${report.id}`)).participantCount, 2);
assert.equal(
  (
    await request(`cleanups/${report.id}/submit`, 'yassir', {
      photoPath: 'missing',
      disposalNote: 'Test der unterbrochenen Übertragung',
    })
  ).status,
  400,
);
assert.equal((await data(`cleanups/${report.id}`)).status, 'in_progress');
await data(`cleanups/${report.id}/submit`, 'yassir', {
  photoPath: uploaded,
  disposalNote: 'Synthetischer Nachweis, kein realer Umweltbeitrag.',
});
assert.equal(
  (
    await request(`cleanups/${report.id}/review`, 'yassir', {
      decision: 'approve',
      reason: 'Eigener Vorgang',
    })
  ).status,
  403,
);
for (let i = 0; i < 2; i++)
  await data(`cleanups/${report.id}/review`, 'reviewer', {
    decision: 'approve',
    reason: 'Synthetischen Integrationsablauf geprüft',
  });
const after = await data('progress', 'yassir');
assert.equal(after.communityCleanups, before.communityCleanups + 1);
assert.equal(after.approvedParticipations, before.approvedParticipations + 1);
assert.equal((await fetch('http://127.0.0.1:8000/health')).status, 200);
assert.equal((await fetch('http://127.0.0.1:8000/ready')).status, 503);
console.log(
  'PASS: shared local API → upload → hazard review → join retry → submission retry → independent approval → exactly one completion.',
);
