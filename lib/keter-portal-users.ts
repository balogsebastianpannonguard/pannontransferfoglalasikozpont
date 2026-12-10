import bcrypt from "bcryptjs";
import { getCollection } from "./db";
import { ObjectId } from "mongodb";

export const KETER_BCRYPT_ROUNDS = 12;
export const KETER_INVITE_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface KeterPortalUser {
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

const COLLECTION_NAME = "keter_portal_users";

export async function getKeterPortalCollection() {
  return getCollection<KeterPortalUser>(COLLECTION_NAME);
}

export async function initKeterUserIndexes() {
  const col = await getKeterPortalCollection();
  try {
    await col.createIndex({ normalizedEmail: 1 }, { unique: true });
    await col.createIndex({ inviteTokenHash: 1 });
    await col.createIndex({ inviteExpiresAt: 1 }, { expireAfterSeconds: 0 });
  } catch {}
}

export function normalizeKeterEmail(email: string) {
  return email.trim().toLowerCase();
}

export function generateKeterInviteToken() {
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

export async function hashKeterToken(token: string) {
  const { createHash } = await import("node:crypto");
  return createHash("sha256").update(token).digest("hex");
}

export async function createOrResetKeterInvite(
  email: string,
  opts: { requireTwoFactor: boolean }
): Promise<{ user: KeterPortalUser; rawToken: string }> {
  await initKeterUserIndexes();
  const normalizedEmail = normalizeKeterEmail(email);
  const col = await getKeterPortalCollection();
  const now = Date.now();

  const rawToken = generateKeterInviteToken();
  const inviteTokenHash = await hashKeterToken(rawToken);
  const inviteExpiresAt = now + KETER_INVITE_TOKEN_TTL_MS;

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
    if (!fresh) throw new Error("Keter user update failed");
    return { user: fresh as KeterPortalUser, rawToken };
  }

  const newUser: KeterPortalUser = {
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
  if (!created) throw new Error("Keter user insert failed");
  return { user: created as KeterPortalUser, rawToken };
}

export async function listKeterPortalUsers(): Promise<KeterPortalUser[]> {
  await initKeterUserIndexes();
  const col = await getKeterPortalCollection();
  const docs = await col.find({}).sort({ createdAt: -1 }).toArray();
  return docs.map((d) => ({ ...d, _id: d._id.toString() }) as unknown as KeterPortalUser);
}

export async function findKeterUserByInviteToken(
  rawToken: string
): Promise<KeterPortalUser | null> {
  await initKeterUserIndexes();
  const col = await getKeterPortalCollection();
  const hash = await hashKeterToken(rawToken);
  const user = (await col.findOne({
    inviteTokenHash: hash,
    inviteExpiresAt: { $gt: Date.now() },
  })) as KeterPortalUser | null;
  return user;
}

export async function setKeterUserPasswordAndActivate(
  id: ObjectId,
  password: string
): Promise<KeterPortalUser | null> {
  const col = await getKeterPortalCollection();
  const hashed = await bcrypt.hash(password, KETER_BCRYPT_ROUNDS);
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
  return (updated as KeterPortalUser) || null;
}

export async function markKeterWelcomeEmailSent(id: ObjectId) {
  const col = await getKeterPortalCollection();
  await col.updateOne({ _id: id }, { $set: { welcomeEmailSent: true } });
}

export async function compareKeterPassword(user: KeterPortalUser, password: string) {
  if (!user.hashedPassword) return false;
  return bcrypt.compare(password, user.hashedPassword);
}

export async function deleteKeterPortalUser(id: ObjectId) {
  const col = await getKeterPortalCollection();
  const res = await col.deleteOne({ _id: id });
  return res.deletedCount > 0;
}

export async function recordKeterSuccessfulLogin(id: ObjectId) {
  const col = await getKeterPortalCollection();
  await col.updateOne({ _id: id }, { $set: { lastLoginAt: Date.now(), updatedAt: Date.now() } });
}

export async function findKeterUserByEmail(email: string): Promise<KeterPortalUser | null> {
  await initKeterUserIndexes();
  const col = await getKeterPortalCollection();
  const normalizedEmail = normalizeKeterEmail(email);
  return (await col.findOne({ normalizedEmail })) as KeterPortalUser | null;
}

export async function listKeterInvites(): Promise<KeterPortalUser[]> {
  await initKeterUserIndexes();
  const col = await getKeterPortalCollection();
  const docs = await col
    .find({})
    .sort({ createdAt: -1 })
    .toArray();
  return docs.map((d) => ({ ...d, _id: d._id.toString() }) as unknown as KeterPortalUser);
}

export async function deleteKeterInvite(email: string): Promise<boolean> {
  await initKeterUserIndexes();
  const col = await getKeterPortalCollection();
  const normalizedEmail = normalizeKeterEmail(email);
  const res = await col.deleteOne({ normalizedEmail });
  return res.deletedCount > 0;
}
