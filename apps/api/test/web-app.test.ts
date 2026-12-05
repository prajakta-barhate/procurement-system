import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

let distDir: string;

beforeAll(() => {
  distDir = mkdtempSync(path.join(tmpdir(), 'web-dist-'));
  mkdirSync(path.join(distDir, 'assets'));
  writeFileSync(path.join(distDir, 'index.html'), '<!doctype html><title>Procurement</title>');
  writeFileSync(path.join(distDir, 'assets', 'app-abc123.js'), 'console.info("app")');
});

afterAll(() => {
  rmSync(distDir, { recursive: true, force: true });
});

describe('serving the web app', () => {
  it('serves index.html at the root without long caching', async () => {
    const res = await request(createApp({ webDistDir: distDir })).get('/');

    expect(res.status).toBe(200);
    expect(res.text).toContain('<title>Procurement</title>');
    expect(res.headers['cache-control']).toBe('no-cache');
  });

  it('serves index.html for client-side routes', async () => {
    const res = await request(createApp({ webDistDir: distDir })).get('/vendors/123/edit');

    expect(res.status).toBe(200);
    expect(res.text).toContain('<title>Procurement</title>');
  });

  it('serves hashed assets with long-lived caching', async () => {
    const res = await request(createApp({ webDistDir: distDir })).get('/assets/app-abc123.js');

    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('public, max-age=31536000, immutable');
  });

  it('keeps unknown API routes as JSON 404s', async () => {
    const res = await request(createApp({ webDistDir: distDir })).get('/api/nope');

    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ error: { code: 'NOT_FOUND' } });
  });

  it('still answers API routes', async () => {
    const res = await request(createApp({ webDistDir: distDir })).get('/api/health');

    expect(res.status).toBe(200);
  });

  it('returns a JSON 404 for non-GET requests outside the API', async () => {
    const res = await request(createApp({ webDistDir: distDir })).post('/vendors');

    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ error: { code: 'NOT_FOUND' } });
  });
});

describe('without a web build', () => {
  it('does not serve pages', async () => {
    const res = await request(createApp()).get('/');

    expect(res.status).toBe(404);
  });
});
