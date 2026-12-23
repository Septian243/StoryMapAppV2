import request from 'supertest';
import { describe, expect, it } from 'vitest';
import app from '../src/app';

describe('Health Check API', () => {
  it('GET /api/v1/health returns 200 with ok status', async () => {
    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.service).toBe('storymapapp-backend');
    expect(typeof res.body.data.timestamp).toBe('string');
  });

  it('GET /api/v1/unknown-route returns 404 NOT_FOUND', async () => {
    const res = await request(app).get('/api/v1/unknown-route');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: 'Route not found',
      },
    });
  });
});
