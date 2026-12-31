import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { inventory, pngInfo, prepare, publicReference, recordFor, trackUrl } from './soundcloud-track-banners.mjs';

const owner = 'iyari-c';
const track = 'https://soundcloud.com/iyari-c/example';
const cover = 'https://i1.sndcdn.com/artworks-fixture-t500x500.jpg';
const evidence = { [track]: { state: 'missing', note: 'Fixture: control visible y vacío', observedAt: '2026-12-08T00:00:00Z' } };
const item = (permalink_url, opts = {}) => ({ permalink_url, title: permalink_url, sharing: 'public', artwork_url: cover, created_at: '2026-12-08T00:00:00Z', ...opts });
const fixture = async (link, opts) => {
  assert.equal(opts.redirect, 'error');
  assert.equal(opts.method ?? 'GET', 'GET');
  if (String(link).startsWith('https://soundcloud.com/oembed')) return Response.json({ title: 'Test', thumbnail_url: cover });
  if (link === cover) return new Response(Buffer.alloc(32), { headers: { 'Content-Type': 'image/jpeg' } });
  throw Error('Unexpected URL');
};

test('preserves exact version and rejects another owner, playlists and secret links', () => {
  assert.equal(trackUrl(track + '/', owner), track);
  for (const x of [track + '?secret_token=s-example', 'https://soundcloud.com/other/example', track + '/extra', 'https://soundcloud.com/iyari-c/sets/test']) assert.throws(() => trackUrl(x, owner));
});

test('oEmbed ref is read-only and reports waveform as unknown', async () => {
  const x = await publicReference(fixture, track, owner);
  assert.equal(x.cover, cover); assert.equal(x.waveform, 'unknown');
  await assert.rejects(publicReference(async () => Response.json({ title: 'Bad', thumbnail_url: 'https://example.org/a.jpg' }), track, owner), /autorizada/);
});

test('inventory sorts, skips scheduled/private/foreign and reads all pages', async () => {
  let calls = 0;
  const out = await inventory(async (link, opts) => {
    assert.equal(opts.headers.Authorization, 'OAuth fixture');
    assert.equal(opts.redirect, 'error');
    calls++;
    return Response.json(calls === 1 ? {
      collection: [item(track, { created_at: '2026-12-05T00:00:00Z' }), item(track + '-private', { sharing: 'private' }), item(track + '-scheduled', { scheduled_release_date: '2027-01-01' })],
      next_href: 'https://api.soundcloud.com/me/tracks?page=2'
    } : { collection: [item(track + '-new'), item('https://soundcloud.com/other/test')] });
  }, 'fixture', owner, 12, evidence);
  assert.deepEqual(out.map(x => [x.track, x.waveform.state]), [[track + '-new', 'unknown'], [track, 'missing']]);
  assert.equal(calls, 2);
});

test('never sends OAuth to a different host or follows a cyclic pagination', async () => {
  for (const next_href of ['https://example.org/me/tracks', 'https://api.soundcloud.com/me/tracks?linked_partitioning=true&limit=50']) {
    let calls = 0;
    await assert.rejects(inventory(async () => { calls++; return Response.json({ collection: [], next_href }); }, 'fixture', owner, 12, evidence));
    assert.equal(calls, 1);
  }
});

test('a square cover never becomes missing-banner evidence by itself', () => {
  assert.equal(recordFor(track, { [track]: { state: 'missing' } }).state, 'unknown');
  assert.equal(recordFor(track, { [track]: { ...evidence[track], state: 'present' } }).state, 'present');
});

test('preparation reaches a durable prompt and a manifest, without rewriting existing work', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'sc-banner-'));
  try {
    const input = { fetcher: fixture, owner, track, evidence, out: dir };
    const a = await prepare(input);
    assert.equal(a.manifest.apply.remoteWrite, false);
    assert.equal(a.manifest.generation.provider, 'prompt_only');
    assert.match(await readFile(join(a.output, 'prompt.txt'), 'utf8'), /waveform/);
    await assert.rejects(prepare(input), { code: 'EEXIST' });
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('no evidence, no provider authorization, and non-PNG stop early', async () => {
  const deny = () => { throw Error('must not reach network'); };
  await assert.rejects(prepare({ fetcher: deny, owner, track, out: '/tmp', evidence: {} }), /evidencia/);
  await assert.rejects(prepare({ fetcher: deny, owner, track, out: '/tmp', evidence, generatePaid: true, apiKey: 'fixture' }), /allow-costs/);
  assert.throws(() => pngInfo(Buffer.from('not-a-png')), /PNG/);
});

test('apply exits before any upload or login', () => {
  const a = spawnSync(process.execPath, ['scripts/soundcloud-track-banners.mjs', 'apply'], { encoding: 'utf8' });
  assert.equal(a.status, 3);
  assert.match(a.stderr, /no se envió/);
});

