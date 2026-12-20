import { strict as assert } from 'node:assert';
import { after, before, test } from 'node:test';
import { MongoClient, ObjectId } from 'mongodb';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../server/app.js';

let mongod;
let client;
let db;
let server;
let base;

before(async () => {
  mongod = await MongoMemoryServer.create();
  client = await MongoClient.connect(mongod.getUri('foundit_test'));
  db = client.db();
  server = createApp(db).listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api`;
});

after(async () => {
  if (server) await new Promise(resolve => server.close(resolve));
  await client?.close();
  await mongod?.stop();
});

const validItem = {
  title: 'Green water bottle', category: 'Bottles & mugs', location: 'Library',
  foundOn: '2026-07-17', description: 'Found beside the front desk.',
};

const validClaim = {
  name: 'Test Student', email: 'student@example.test', evidence: 'Blue sticker underneath.',
};

async function send(path, body, code) {
  const response = await fetch(base + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { ...(body !== undefined && { 'Content-Type': 'application/json' }), ...(code && { 'x-listing-key': code }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, data: await response.json() };
}

test('validates input and returns consistent client errors', async () => {
  assert.equal((await send('/items', { ...validItem, foundOn: '2026-02-30' })).status, 400);
  assert.equal((await send('/items', { ...validItem, category: 'Unknown' })).status, 400);
  assert.equal((await send('/items', { ...validItem, title: '    ' })).status, 400);
  assert.equal((await send('/items', { ...validItem, photo: 'data:image/jpeg;base64,SGVsbG8=' })).status, 400);
  assert.equal((await send('/items/bad-id/claims', validClaim)).status, 400);
  assert.equal((await send(`/items/${new ObjectId()}/claims`, validClaim)).status, 404);
  const malformed = await fetch(base + '/items', {
    method: 'POST', body: '{', headers: { 'Content-Type': 'application/json' },
  });
  assert.equal(malformed.status, 400);
  assert.equal((await malformed.json()).error, 'Send valid JSON.');
});

test('stores and serves an uploaded photo without adding it to listing JSON', async () => {
  const jpeg = await import('node:fs/promises').then(fs => fs.readFile('public/photos/keys.jpg'));
  const created = await send('/items', { ...validItem, photo: `data:image/jpeg;base64,${jpeg.toString('base64')}` });
  assert.equal(created.status, 201);
  assert.equal(created.data.item.hasPhoto, true);
  assert.equal(created.data.item.photo, undefined);
  const image = await fetch(`${base}/items/${created.data.item._id}/photo`);
  assert.equal(image.headers.get('content-type'), 'image/jpeg');
  assert.deepEqual(Buffer.from(await image.arrayBuffer()), jpeg);
});

test('stores private claims and records only one return under simultaneous requests', async () => {
  const created = await send('/items', validItem);
  assert.equal(created.status, 201);
  const { item, accessCode } = created.data;
  assert.match(accessCode, /^[a-f\d]{48}$/);
  const path = `/items/${item._id}`;
  assert.equal((await send(`${path}/claims`, { ...validClaim, email: 'invalid' })).status, 400);
  assert.equal((await send(`${path}/claims`, validClaim)).status, 201);
  assert.equal((await send(`${path}/claims`, validClaim)).status, 409);
  assert.equal((await send(`${path}/claims`, { ...validClaim, email: 'second@example.test' })).status, 201);
  const publicItem = (await send('/items')).data.find(row => row._id === item._id);
  assert.equal(publicItem.claimCount, 2);
  assert.equal(publicItem.claims, undefined);
  assert.equal(publicItem.accessHash, undefined);
  const withoutCode = await send(`${path}/claims`);
  assert.equal(withoutCode.status, 403);
  assert.deepEqual(withoutCode.data, { error: 'Enter the listing access code.' });
  assert.equal((await send(`${path}/claims`, undefined, '1'.repeat(48))).status, 403);
  const { data } = await send(`${path}/claims`, undefined, accessCode);
  assert.equal(data.claims[0].evidence, validClaim.evidence);
  const attempts = await Promise.all(data.claims.map(claim =>
    send(`${path}/return`, { claimId: claim._id }, accessCode)
  ));
  assert.deepEqual(attempts.map(result => result.status).sort(), [200, 409]);
  const saved = await db.collection('items').findOne({ _id: new ObjectId(item._id) });
  assert.ok(saved.returnedAt instanceof Date);
  assert.ok(saved.claims.some(claim => saved.approvedClaimId.equals(claim._id)));
  assert.notEqual(saved.accessHash, accessCode);
  assert.equal((await send(`${path}/claims`, { ...validClaim, email: 'third@example.test' })).status, 409);
});

test('accepts only one of two simultaneous returns for the same claim', async () => {
  const { data: { item, accessCode } } = await send('/items', validItem);
  const path = `/items/${item._id}`;
  assert.equal((await send(`${path}/claims`, validClaim)).status, 201);
  const { data: { claims: [claim] } } = await send(`${path}/claims`, undefined, accessCode);
  const approve = () => send(`${path}/return`, { claimId: claim._id }, accessCode);
  const results = await Promise.all([approve(), approve()]);

  assert.deepEqual(results.map(result => result.status).sort(), [200, 409]);
  const saved = await db.collection('items').findOne({ _id: new ObjectId(item._id) });
  assert.equal(saved.approvedClaimId.toHexString(), claim._id);
  assert.equal(saved.returnedAt.toISOString(), results.find(result => result.status === 200).data.returnedAt);
});
