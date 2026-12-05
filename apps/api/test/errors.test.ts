import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { httpLogger } from '../src/lib/http-logger.js';
import { errorHandler } from '../src/middleware/error-handler.js';

describe('error envelope', () => {
  it('returns 404 NOT_FOUND for an unknown API route', async () => {
    const res = await request(createApp()).get('/api/nope');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      error: { code: 'NOT_FOUND', message: 'No route for GET /api/nope' },
    });
  });

  it('returns 400 VALIDATION_ERROR for a malformed JSON body', async () => {
    const res = await request(createApp())
      .post('/api/users')
      .set('content-type', 'application/json')
      .send('{"name":');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: { code: 'VALIDATION_ERROR', message: 'Request body is not valid JSON' },
    });
  });

  it('hides the details of an unexpected error behind a 500', async () => {
    const app = express();
    app.use(httpLogger);
    app.get('/boom', () => {
      throw new Error('secret internal detail');
    });
    app.use(errorHandler);

    const res = await request(app).get('/boom');

    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      error: { code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again.' },
    });
    expect(JSON.stringify(res.body)).not.toContain('secret');
  });
});
