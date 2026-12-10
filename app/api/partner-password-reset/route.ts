import { NextResponse } from "next/server";
import { createHash, randomBytes } from "node:crypto";
import { getCurrentSession } from "@/lib/auth";
import { getCollection } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { buildPasswordResetEmail, type ResetPartnerKey } from "@/lib/partner-reset-email";

export const dynamic = "force-dynamic";

const DEFAULT_PORTAL_BASE =
  process.env.NEXT_PUBLIC_PARTNER_PORTAL_URL || "https://pannontransferkomplexxpartnerceg.vercel.app";
const RESET_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const COLLECTIONS: Record<ResetPartnerKey, string> = {
  catl: "catl_portal_users",
  ecoproinnovation: "ecoproinnovation_portal_users",
  ecoprobm: "ecoprobm_portal_users",
  schaefflermotion: "schaefflermotion_portal_users",
  schaefflerdebrecen: "schaefflerdebrecen_portal_users",
  ibusz: "ibusz_portal_users",
  tama: "tama_portal_users",
  krones: "krones_portal_users",
  keter: "keter_portal_users",
  diehl: "diehl_portal_users",
  detka: "detka_portal_users",
  ni: "ni_portal_users",
};

function newToken() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  return Array.from(randomBytes(32), (b) => chars[b % chars.length]).join("");
}

/**
 * Jelszócsere meglévő (aktivált) partner-felhasználónak.
 * A fiók aktív marad, a jelenlegi jelszó és a 2FA érintetlen; csak egy külön, egyszer használható
 * jelszócsere-token kerül mellé. A partnerportál a token beváltásakor cseréli a jelszót.
 */
export async function POST(request: Request) {
  try {
    const session = await getCurrentSession();
    if (!session) return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const key = String(body?.partner || "") as ResetPartnerKey;
    const email = String(body?.email || "").trim();
    const collection = COLLECTIONS[key];
    if (!collection) return NextResponse.json({ success: false, message: "Ismeretlen partner." }, { status: 400 });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ success: false, message: "Érvénytelen e-mail cím." }, { status: 400 });
    }

    const col = await getCollection<any>(collection);
    const existing = await col.findOne({ normalizedEmail: email.toLowerCase() });
    if (!existing) {
      return NextResponse.json({ success: false, message: "Ez a felhasználó nem található a partnernél." }, { status: 404 });
    }
    if (!existing.isActivated || !existing.hashedPassword) {
      return NextResponse.json(
        { success: false, message: "Ez a felhasználó még nem állított be jelszót – neki a „Meghívás újra” gombbal küldj meghívót." },
        { status: 409 }
      );
    }

    let base = typeof body?.loginBaseUrl === "string" && body.loginBaseUrl.trim() ? body.loginBaseUrl.trim().replace(/\/$/, "") : DEFAULT_PORTAL_BASE;
    try {
      const u = new URL(base);
      if ((u.hostname === "localhost" || u.hostname === "127.0.0.1") && u.port === "3000") {
        u.port = "3001";
        base = u.origin;
      }
    } catch {
      base = DEFAULT_PORTAL_BASE;
    }

    const rawToken = newToken();
    const now = Date.now();
    const expiresAt = now + RESET_TTL_MS;
    const previous = {
      passwordResetTokenHash: existing.passwordResetTokenHash ?? null,
      passwordResetExpiresAt: existing.passwordResetExpiresAt ?? null,
      passwordResetIssuedAt: existing.passwordResetIssuedAt ?? null,
    };
    await col.updateOne(
      { _id: existing._id },
      {
        $set: {
          passwordResetTokenHash: createHash("sha256").update(rawToken).digest("hex"),
          passwordResetExpiresAt: expiresAt,
          passwordResetIssuedAt: now,
        },
      }
    );

    const url = `${base}/${key}/setup-password?token=${encodeURIComponent(rawToken)}`;
    const mail = buildPasswordResetEmail(key, { email: existing.email || email, url, expiresAt, origin: base });
    const sendRes = await sendEmail({
      to: existing.email || email,
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
      kind: "partner-password-reset",
    });
    if (!sendRes.success) {
      // Ha a levél nem ment ki, a link nem használható – visszaállítjuk az előző állapotot.
      await col.updateOne({ _id: existing._id }, { $set: previous });
      return NextResponse.json({ success: false, message: sendRes.error || "Az e-mail kiküldése nem sikerült." }, { status: 502 });
    }
    return NextResponse.json({ success: true, message: `${email} részére kiment az új jelszó e-mail. A fiókja aktív maradt.`, expiresAt });
  } catch (error) {
    console.error("[partner-password-reset] error", error);
    return NextResponse.json({ success: false, message: error instanceof Error ? error.message : "Hiba" }, { status: 500 });
  }
}
