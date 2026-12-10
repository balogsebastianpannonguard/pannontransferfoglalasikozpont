import bcrypt from "bcryptjs";
import { getCollection } from "./db";
import { ObjectId } from "mongodb";

export const DIEHL_BCRYPT_ROUNDS = 12;
export const DIEHL_INVITE_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface DiehlPortalUser {
  _id?: string | ObjectId;
  email: string;
  normalizedEmail: string;
  hashedPassword: string | null;
  inviteRawToken: string;
  inviteTokenHash: string;
  inviteIssuedAt: number;
  inviteExpiresAt: number;
  isActivated: boolean;
  activatedAt: number | null;
  requireTwoFactor: boolean;
  twoFactorSecret: string | null;
  twoFactorEnabled: boolean;
  welcomeEmailSent: boolean;
  createdAt: number;
  updatedAt: number;
  lastLoginAt: number | null;
}

const COLLECTION_NAME = "diehl_portal_users";

export async function getDiehlPortalCollection() {
  return getCollection<DiehlPortalUser>(COLLECTION_NAME);
}

export async function initDiehlUserIndexes() {
  const col = await getDiehlPortalCollection();
  try {
    await col.createIndex({ normalizedEmail: 1 }, { unique: true });
    await col.createIndex({ inviteTokenHash: 1 });
    await col.createIndex({ inviteExpiresAt: 1 }, { expireAfterSeconds: 0 });
  } catch {}
}

export function normalizeDiehlEmail(email: string) {
  return email.trim().toLowerCase();
}

export function generateDiehlInviteToken() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  let token = "";
  const arr = new Uint8Array(32);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  for (let i = 0; i < arr.length; i++) token += chars[arr[i] % chars.length];
  return token;
}

export async function hashDiehlToken(token: string) {
  const { createHash } = await import("node:crypto");
  return createHash("sha256").update(token).digest("hex");
}

export async function createOrResetDiehlInvite(
  email: string,
  opts: { requireTwoFactor: boolean }
): Promise<{ user: DiehlPortalUser; rawToken: string }> {
  await initDiehlUserIndexes();
  const normalizedEmail = normalizeDiehlEmail(email);
  const col = await getDiehlPortalCollection();
  const now = Date.now();

  const rawToken = generateDiehlInviteToken();
  const inviteTokenHash = await hashDiehlToken(rawToken);
  const inviteExpiresAt = now + DIEHL_INVITE_TOKEN_TTL_MS;

  const existing = await col.findOne({ normalizedEmail });
  if (existing) {
    await col.updateOne(
      { _id: existing._id },
      {
        $set: {
          hashedPassword: null,
          isActivated: false,
          activatedAt: null,
          requireTwoFactor: !!opts.requireTwoFactor,
          twoFactorSecret: null,
          twoFactorEnabled: false,
          welcomeEmailSent: false,
          inviteRawToken: rawToken,
          inviteTokenHash,
          inviteIssuedAt: now,
          inviteExpiresAt,
          updatedAt: now,
        },
      }
    );
    const fresh = await col.findOne({ _id: existing._id });
    if (!fresh) throw new Error("Diehl Aviation user update failed");
    return { user: fresh as DiehlPortalUser, rawToken };
  }

  const newUser: DiehlPortalUser = {
    email: email.trim(),
    normalizedEmail,
    hashedPassword: null,
    inviteRawToken: rawToken,
    inviteTokenHash,
    inviteIssuedAt: now,
    inviteExpiresAt,
    isActivated: false,
    activatedAt: null,
    requireTwoFactor: !!opts.requireTwoFactor,
    twoFactorSecret: null,
    twoFactorEnabled: false,
    welcomeEmailSent: false,
    createdAt: now,
    updatedAt: now,
    lastLoginAt: null,
  };
  const r = await col.insertOne(newUser as any);
  const created = await col.findOne({ _id: r.insertedId });
  if (!created) throw new Error("Diehl Aviation user insert failed");
  return { user: created as DiehlPortalUser, rawToken };
}

export async function listDiehlPortalUsers(): Promise<DiehlPortalUser[]> {
  await initDiehlUserIndexes();
  const col = await getDiehlPortalCollection();
  const docs = await col.find({}).sort({ createdAt: -1 }).toArray();
  return docs.map((d) => ({ ...d, _id: d._id.toString() }) as unknown as DiehlPortalUser);
}

export async function findDiehlUserByInviteToken(
  rawToken: string
): Promise<DiehlPortalUser | null> {
  await initDiehlUserIndexes();
  const col = await getDiehlPortalCollection();
  const hash = await hashDiehlToken(rawToken);
  const user = (await col.findOne({
    inviteTokenHash: hash,
    inviteExpiresAt: { $gt: Date.now() },
  })) as DiehlPortalUser | null;
  return user;
}

export async function setDiehlUserPasswordAndActivate(
  id: ObjectId,
  password: string
): Promise<DiehlPortalUser | null> {
  const col = await getDiehlPortalCollection();
  const hashed = await bcrypt.hash(password, DIEHL_BCRYPT_ROUNDS);
  const now = Date.now();
  await col.updateOne(
    { _id: id },
    {
      $set: {
        hashedPassword: hashed,
        isActivated: true,
        activatedAt: now,
        updatedAt: now,
        inviteRawToken: "",
        inviteTokenHash: "",
        inviteIssuedAt: now,
        inviteExpiresAt: now - 1,
      },
    }
  );
  const updated = await col.findOne({ _id: id });
  return (updated as DiehlPortalUser) || null;
}

export async function markDiehlWelcomeEmailSent(id: ObjectId) {
  const col = await getDiehlPortalCollection();
  await col.updateOne({ _id: id }, { $set: { welcomeEmailSent: true } });
}

export async function compareDiehlPassword(user: DiehlPortalUser, password: string) {
  if (!user.hashedPassword) return false;
  return bcrypt.compare(password, user.hashedPassword);
}

export async function deleteDiehlPortalUser(id: ObjectId) {
  const col = await getDiehlPortalCollection();
  const res = await col.deleteOne({ _id: id });
  return res.deletedCount > 0;
}

export async function recordDiehlSuccessfulLogin(id: ObjectId) {
  const col = await getDiehlPortalCollection();
  await col.updateOne({ _id: id }, { $set: { lastLoginAt: Date.now(), updatedAt: Date.now() } });
}

export async function findDiehlUserByEmail(email: string): Promise<DiehlPortalUser | null> {
  await initDiehlUserIndexes();
  const col = await getDiehlPortalCollection();
  const normalizedEmail = normalizeDiehlEmail(email);
  return (await col.findOne({ normalizedEmail })) as DiehlPortalUser | null;
}

export async function listDiehlInvites(): Promise<DiehlPortalUser[]> {
  await initDiehlUserIndexes();
  const col = await getDiehlPortalCollection();
  const docs = await col
    .find({})
    .sort({ createdAt: -1 })
    .toArray();
  return docs.map((d) => ({ ...d, _id: d._id.toString() }) as unknown as DiehlPortalUser);
}

export async function deleteDiehlInvite(email: string): Promise<boolean> {
  await initDiehlUserIndexes();
  const col = await getDiehlPortalCollection();
  const normalizedEmail = normalizeDiehlEmail(email);
  const res = await col.deleteOne({ normalizedEmail });
  return res.deletedCount > 0;
}
