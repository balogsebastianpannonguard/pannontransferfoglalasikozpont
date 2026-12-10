import { getCollection } from "./db";

export interface InviteMailStatus {
  status: "sent" | "failed";
  sentAt: number;
  error?: string;
}

/**
 * A legutóbbi meghívó-levél kézbesítési állapota címzettenként az email_logs alapján.
 * Az e-mail cím kisbetűs (normalizált) kulcsként szerepel a visszaadott térképen.
 */
export async function getInviteMailStatuses(
  subjectPrefix: string | string[],
  emails: string[]
): Promise<Map<string, InviteMailStatus>> {
  const result = new Map<string, InviteMailStatus>();
  const list = Array.from(new Set(emails.map((e) => e.trim().toLowerCase()).filter(Boolean)));
  if (list.length === 0) return result;
  try {
    const col = await getCollection("email_logs");
    const escaped = (Array.isArray(subjectPrefix) ? subjectPrefix : [subjectPrefix])
      .map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("|");
    const docs = await col
      .find(
        { to: { $in: list }, subject: { $regex: `^(${escaped})` } },
        { projection: { to: 1, status: 1, sentAt: 1, error: 1 } }
      )
      .sort({ sentAt: -1 })
      .toArray();
    for (const d of docs as any[]) {
      for (const addr of Array.isArray(d.to) ? d.to : []) {
        if (!result.has(addr)) {
          result.set(addr, {
            status: d.status === "failed" ? "failed" : "sent",
            sentAt: d.sentAt,
            error: d.error,
          });
        }
      }
    }
  } catch (error) {
    console.error("[invite-mail-status] lekérdezés sikertelen", error instanceof Error ? error.message : error);
  }
  return result;
}

export type InviteLinkStatus = "activated" | "pending" | "expired";

/** Kiegészíti a meghívottak listáját a link állapotával és az utolsó meghívó e-mail kézbesítési állapotával. */
export async function decorateInviteUsers<
  T extends { email: string; isActivated: boolean; inviteExpiresAt?: number | null }
>(users: T[], subjectPrefix: string | string[]) {
  const mail = await getInviteMailStatuses(subjectPrefix, users.map((u) => u.email));
  const now = Date.now();
  return users.map((u) => {
    const m = mail.get(u.email.trim().toLowerCase());
    const linkStatus: InviteLinkStatus = u.isActivated
      ? "activated"
      : (u.inviteExpiresAt ?? 0) > now
        ? "pending"
        : "expired";
    return {
      ...u,
      linkStatus,
      mailStatus: (m ? m.status : "unknown") as "sent" | "failed" | "unknown",
      mailSentAt: m?.sentAt ?? null,
      mailError: m?.error ?? null,
    };
  });
}
