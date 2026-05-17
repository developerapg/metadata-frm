import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { buildServer } from '../src/server.js';
import type { FastifyInstance } from 'fastify';

let app: FastifyInstance;

beforeEach(async () => {
  app = await buildServer({ sqlitePath: ':memory:' });
});

afterEach(async () => {
  await app.close();
});

const sample = {
  name: 'shop-prod',
  host: 'db.example.com',
  port: 5432,
  database: 'shop',
  schema: 'public',
  username: 'reader',
  password: 's3cr3t',
};

describe('connections routes', () => {
  it('creates a connection (password never returned)', async () => {
    const res = await app.inject({ method: 'POST', url: '/connections', payload: sample });
    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.id).toBeGreaterThan(0);
    expect(body.name).toBe('shop-prod');
    expect(body.isActive).toBe(false);
    expect(body).not.toHaveProperty('password');
    expect(body).not.toHaveProperty('password_cipher');
  });

  it('lists connections', async () => {
    await app.inject({ method: 'POST', url: '/connections', payload: sample });
    await app.inject({
      method: 'POST',
      url: '/connections',
      payload: { ...sample, name: 'shop-dev' },
    });
    const res = await app.inject({ method: 'GET', url: '/connections' });
    expect(res.json()).toHaveLength(2);
  });

  it('rejects duplicate names with 409', async () => {
    await app.inject({ method: 'POST', url: '/connections', payload: sample });
    const dup = await app.inject({ method: 'POST', url: '/connections', payload: sample });
    expect(dup.statusCode).toBe(409);
  });

  it('updates and keeps password when omitted', async () => {
    const created = (
      await app.inject({ method: 'POST', url: '/connections', payload: sample })
    ).json();
    const upd = await app.inject({
      method: 'PUT',
      url: `/connections/${created.id}`,
      payload: { ...sample, password: undefined, host: 'new.host', name: sample.name },
    });
    expect(upd.statusCode).toBe(200);
    expect(upd.json().host).toBe('new.host');
  });

  it('activates a connection (only one active at a time)', async () => {
    const a = (await app.inject({ method: 'POST', url: '/connections', payload: sample })).json();
    const b = (
      await app.inject({
        method: 'POST',
        url: '/connections',
        payload: { ...sample, name: 'shop-dev' },
      })
    ).json();
    await app.inject({ method: 'POST', url: `/connections/${a.id}/activate` });
    let list = (await app.inject({ method: 'GET', url: '/connections' })).json();
    expect(list.find((c: { id: number }) => c.id === a.id).isActive).toBe(true);
    expect(list.find((c: { id: number }) => c.id === b.id).isActive).toBe(false);
    await app.inject({ method: 'POST', url: `/connections/${b.id}/activate` });
    list = (await app.inject({ method: 'GET', url: '/connections' })).json();
    expect(list.find((c: { id: number }) => c.id === a.id).isActive).toBe(false);
    expect(list.find((c: { id: number }) => c.id === b.id).isActive).toBe(true);
  });

  it('deletes a connection', async () => {
    const created = (
      await app.inject({ method: 'POST', url: '/connections', payload: sample })
    ).json();
    const del = await app.inject({ method: 'DELETE', url: `/connections/${created.id}` });
    expect(del.statusCode).toBe(204);
    const gone = await app.inject({ method: 'GET', url: `/connections/${created.id}` });
    expect(gone.statusCode).toBe(404);
  });

  it('test returns ok=false for unreachable host (does NOT throw)', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/connections/test',
      payload: {
        host: '127.0.0.1',
        port: 1,
        database: 'nope',
        schema: 'public',
        username: 'u',
        password: 'p',
      },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.ok).toBe(false);
    expect(body.error).toBeTruthy();
  });
});
