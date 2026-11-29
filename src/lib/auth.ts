import crypto from "node:crypto";
import { cookies } from "next/headers";
import { prisma } from "./prisma";

const SESSION_COOKIE = "ft_session";
const VAULT_COOKIE = "ft_vault";
const SESSION_SHORT_MS = 1000 * 60 * 60 * 24; // 24 hours (browser session cookie)
const SESSION_REMEMBER_SECONDS = 60 * 60 * 24 * 30; // 30 days
const VAULT_MAX_AGE = 60 * 30; // 30 minutes

function getSecret(): string {
  return process.env.AUTH_SECRET || "dev-fallback-secret-change-me-in-env";
}

function signPayload(payload: object): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

function verifyToken<T>(token: string | undefined): T | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getSecret())
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const data = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as T & {
      exp?: number;
    };
    if (!data.exp || Date.now() > data.exp) return null;
    return data;
  } catch {
    return null;
  }
}

export interface SessionUser {
  id: string;
  name: string;
  username: string;
  role: string;
  avatarColor: string;
}

export interface SessionPayload {
  userId: string;
  name?: string;
  username?: string;
  role: string;
  avatarColor?: string;
  exp: number;
}

export interface VaultPayload {
  userId: string;
  exp: number;
}

export async function setSessionCookie(
  user: SessionUser,
  rememberMe = false
) {
  const ttlMs = rememberMe ? SESSION_REMEMBER_SECONDS * 1000 : SESSION_SHORT_MS;
  const token = signPayload({
    userId: user.id,
    name: user.name,
    username: user.username,
    role: user.role,
    avatarColor: user.avatarColor,
    exp: Date.now() + ttlMs,
  });
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    ...(rememberMe ? { maxAge: SESSION_REMEMBER_SECONDS } : {}),
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
  cookieStore.delete(VAULT_COOKIE);
}

export async function setVaultCookie(userId: string) {
  const token = signPayload({
    userId,
    exp: Date.now() + VAULT_MAX_AGE * 1000,
  });
  const cookieStore = await cookies();
  cookieStore.set(VAULT_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: VAULT_MAX_AGE,
  });
}

export async function clearVaultCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(VAULT_COOKIE);
}

/**
 * Fast, 0-DB-query session verification from signed httpOnly cookie.
 * Falls back to DB once only if cookie came from an older format missing profile fields.
 */
export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  const payload = verifyToken<SessionPayload>(token);
  if (!payload) return null;

  if (payload.name && payload.username && payload.avatarColor) {
    return {
      id: payload.userId,
      name: payload.name,
      username: payload.username,
      role: payload.role,
      avatarColor: payload.avatarColor,
    };
  }

  return prisma.user.findUnique({
    where: { id: payload.userId },
    select: {
      id: true,
      name: true,
      username: true,
      role: true,
      avatarColor: true,
    },
  });
}

/**
 * Full user record from DB (used where live monthlyBudgetPaise is needed).
 */
export async function getCurrentUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  const payload = verifyToken<SessionPayload>(token);
  if (!payload) return null;

  return prisma.user.findUnique({
    where: { id: payload.userId },
    select: {
      id: true,
      name: true,
      username: true,
      role: true,
      avatarColor: true,
      monthlyBudgetPaise: true,
      createdAt: true,
    },
  });
}

export async function isVaultUnlockedForUser(userId: string): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(VAULT_COOKIE)?.value;
  const payload = verifyToken<VaultPayload>(token);
  if (!payload) return false;
  return payload.userId === userId;
}
