/*
 * Server-side authentication helpers.
 * Passwords are hashed with scrypt + per-user salt. Sessions are random tokens
 * stored hashed in MongoDB and sent to the browser as an httpOnly cookie.
 */

import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { getDb } from '@/db';

export const SESSION_COOKIE = process.env.SESSION_COOKIE_NAME || 'eklakshya_session';
const SESSION_TTL_DAYS = Number(process.env.SESSION_TTL_DAYS || 14);
if (!Number.isInteger(SESSION_TTL_DAYS) || SESSION_TTL_DAYS < 1 || SESSION_TTL_DAYS > 365) {
  throw new Error('SESSION_TTL_DAYS must be a whole number between 1 and 365.');
}

/** Initialize MongoDB collections and indexes on first use. */
export async function ensureSchema() { await getDb(); }

export function publicUser(user) {
  if (!user) return null;
  const { id, name, email, role, last_login_at, created_at } = user;
  return { id, name, email, role, last_login_at, created_at };
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password, stored) {
  const [algo, salt, hash] = String(stored || '').split('$');
  if (algo !== 'scrypt' || !salt || !hash) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

export async function createSession(userId, request) {
  await ensureSchema();
  const token = crypto.randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + SESSION_TTL_DAYS * 86400000);
  const db = await getDb();
  await db.collection('sessions').insertOne({
    _id: hashToken(token), user_id: userId, expires_at: expires, created_at: new Date(),
  });
  const secure = String(request?.url || '').startsWith('https');
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    expires,
    secure,
  });
  return token;
}

export async function destroySession() {
  await ensureSchema();
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await db.collection('sessions').deleteOne({ _id: hashToken(token) });
  }
  cookieStore.delete(SESSION_COOKIE);
}

export async function getCurrentUser() {
  await ensureSchema();
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const db = await getDb();
  const session = await db.collection('sessions').findOne({
    _id: hashToken(token), expires_at: { $gt: new Date() },
  });
  if (!session) return null;
  return publicUser(await db.collection('users').findOne({ _id: session.user_id }));
}

export async function countUsers() {
  const db = await getDb();
  return db.collection('users').countDocuments();
}

/* ---- simple in-process login throttling ---- */
const failures = new Map();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_FAILURES = 6;

export function isRateLimited(key) {
  const now = Date.now();
  const list = (failures.get(key) || []).filter((t) => now - t < WINDOW_MS);
  failures.set(key, list);
  return list.length >= MAX_FAILURES;
}

export function recordFailure(key) {
  const now = Date.now();
  const list = (failures.get(key) || []).filter((t) => now - t < WINDOW_MS);
  list.push(now);
  failures.set(key, list);
}

export function clearFailures(key) {
  failures.delete(key);
}

export function clientIp(request) {
  return (
    request?.headers?.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request?.headers?.get('x-real-ip') ||
    'local'
  );
}

export function isValidEmail(email) {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);
}
