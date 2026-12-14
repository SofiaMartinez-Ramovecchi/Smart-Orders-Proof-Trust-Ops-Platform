import request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '@/app.module';

import { freshDatabaseUrl } from '../db.helper';

process.env.JWT_SECRET = 'test-secret-of-sufficient-length';

/** In-memory by default; with TEST_DATABASE_URL each app gets its own empty PostgreSQL schema. */
export async function createApp(): Promise<INestApplication> {
  const url = await freshDatabaseUrl();
  if (url) process.env.DATABASE_URL = url;
  else delete process.env.DATABASE_URL;
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication({ logger: false });
  await app.init();
  return app;
}

export const PASSWORD = 'clave-segura-2026';

let n = 0;
export async function register(app: INestApplication, overrides: Record<string, unknown> = {}) {
  n += 1;
  const res = await request(app.getHttpServer())
    .post('/auth/register')
    .send({ name: 'Ana Pérez', company: `Empresa ${n}`, email: `ana${n}@empresa.test`, password: PASSWORD, ...overrides })
    .expect(201);
  return { token: res.body.session.token as string, body: res.body, email: res.body.identity.email as string };
}

export const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

/** Invites someone and accepts the invitation; returns their session token and id. */
export async function addMember(app: INestApplication, adminToken: string, role: string, name = 'Persona') {
  n += 1;
  const server = app.getHttpServer();
  const invite = await request(server)
    .post('/org/members')
    .set(auth(adminToken))
    .send({ name, email: `${role}${n}@empresa.test`, role })
    .expect(201);
  const token = new URLSearchParams(invite.body.inviteUrl.split('?')[1]).get('token');
  const accepted = await request(server).post('/auth/invite/accept').send({ token, password: PASSWORD }).expect(200);
  return { token: accepted.body.session.token as string, id: invite.body.id as string, email: invite.body.email as string };
}
