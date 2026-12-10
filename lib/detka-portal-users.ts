import bcrypt from "bcryptjs";
import { getCollection } from "./db";
import { ObjectId } from "mongodb";

export const DETKA_BCRYPT_ROUNDS = 12;
export const DETKA_INVITE_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface DetkaPortalUser {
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

const COLLECTION_NAME = "detka_portal_users";

export async function getDetkaPortalCollection() {
  return getCollection<DetkaPortalUser>(COLLECTION_NAME);
}

export async function initDetkaUserIndexes() {
  const col = await getDetkaPortalCollection();
  try {
    await col.createIndex({ normalizedEmail: 1 }, { unique: true });
    await col.createIndex({ inviteTokenHash: 1 });
    await col.createIndex({ inviteExpiresAt: 1 }, { expireAfterSeconds: 0 });
  } catch {}
}

export function normalizeDetkaEmail(email: string) {
  return email.trim().toLowerCase();
}

export function generateDetkaInviteToken() {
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

export async function hashDetkaToken(token: string) {
  const { createHash } = await import("node:crypto");
  return createHash("sha256").update(token).digest("hex");
}

export async function createOrResetDetkaInvite(
  email: string,
  opts: { requireTwoFactor: boolean }
): Promise<{ user: DetkaPortalUser; rawToken: string }> {
  await initDetkaUserIndexes();
  const normalizedEmail = normalizeDetkaEmail(email);
  const col = await getDetkaPortalCollection();
  const now = Date.now();

  const rawToken = generateDetkaInviteToken();
  const inviteTokenHash = await hashDetkaToken(rawToken);
  const inviteExpiresAt = now + DETKA_INVITE_TOKEN_TTL_MS;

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
    if (!fresh) throw new Error("DETKA user update failed");
    return { user: fresh as DetkaPortalUser, rawToken };
  }

  const newUser: DetkaPortalUser = {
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
  if (!created) throw new Error("DETKA user insert failed");
  return { user: created as DetkaPortalUser, rawToken };
}

export async function listDetkaPortalUsers(): Promise<DetkaPortalUser[]> {
  await initDetkaUserIndexes();
  const col = await getDetkaPortalCollection();
  const docs = await col.find({}).sort({ createdAt: -1 }).toArray();
  return docs.map((d) => ({ ...d, _id: d._id.toString() }) as unknown as DetkaPortalUser);
}

export async function findDetkaUserByInviteToken(
  rawToken: string
): Promise<DetkaPortalUser | null> {
  await initDetkaUserIndexes();
  const col = await getDetkaPortalCollection();
  const hash = await hashDetkaToken(rawToken);
  const user = (await col.findOne({
    inviteTokenHash: hash,
    inviteExpiresAt: { $gt: Date.now() },
  })) as DetkaPortalUser | null;
  return user;
}

export async function setDetkaUserPasswordAndActivate(
  id: ObjectId,
  password: string
): Promise<DetkaPortalUser | null> {
  const col = await getDetkaPortalCollection();
  const hashed = await bcrypt.hash(password, DETKA_BCRYPT_ROUNDS);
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
  return (updated as DetkaPortalUser) || null;
}

export async function markDetkaWelcomeEmailSent(id: ObjectId) {
  const col = await getDetkaPortalCollection();
  await col.updateOne({ _id: id }, { $set: { welcomeEmailSent: true } });
}

export async function compareDetkaPassword(user: DetkaPortalUser, password: string) {
  if (!user.hashedPassword) return false;
  return bcrypt.compare(password, user.hashedPassword);
}

export async function deleteDetkaPortalUser(id: ObjectId) {
  const col = await getDetkaPortalCollection();
  const res = await col.deleteOne({ _id: id });
  return res.deletedCount > 0;
}

export async function recordDetkaSuccessfulLogin(id: ObjectId) {
  const col = await getDetkaPortalCollection();
  await col.updateOne({ _id: id }, { $set: { lastLoginAt: Date.now(), updatedAt: Date.now() } });
}

export async function findDetkaUserByEmail(email: string): Promise<DetkaPortalUser | null> {
  await initDetkaUserIndexes();
  const col = await getDetkaPortalCollection();
  const normalizedEmail = normalizeDetkaEmail(email);
  return (await col.findOne({ normalizedEmail })) as DetkaPortalUser | null;
}

export async function listDetkaInvites(): Promise<DetkaPortalUser[]> {
  await initDetkaUserIndexes();
  const col = await getDetkaPortalCollection();
  const docs = await col
    .find({})
    .sort({ createdAt: -1 })
    .toArray();
  return docs.map((d) => ({ ...d, _id: d._id.toString() }) as unknown as DetkaPortalUser);
}

export async function deleteDetkaInvite(email: string): Promise<boolean> {
  await initDetkaUserIndexes();
  const col = await getDetkaPortalCollection();
  const normalizedEmail = normalizeDetkaEmail(email);
  const res = await col.deleteOne({ normalizedEmail });
  return res.deletedCount > 0;
}
