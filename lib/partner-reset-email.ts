import { mxMailShell, mxMailPara, mxMailButton, mxMailSpecPair, mxMailBilingual, MX_CONTACT } from "./schaefflermotion-invite-email";
import { ibuszEmailShell, ibuszBilingual, ibuszButton, ibuszInfoRow } from "./ibusz-invite-email";

export type ResetPartnerKey =
  | "catl" | "ecoproinnovation" | "ecoprobm" | "schaefflermotion" | "schaefflerdebrecen" | "ibusz" | "tama" | "krones" | "keter" | "diehl" | "detka" | "ni";

export interface ResetEmailInput {
  email: string;
  url: string;
  expiresAt: number;
  origin: string;
}

export const PASSWORD_RESET_SUBJECT_PREFIX = "Új jelszó beállítása";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const stamp = (ms: number, locale: string) =>
  new Date(ms).toLocaleString(locale, { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Europe/Budapest" });

/** Közös szövegek – a fiók aktív marad, a jelenlegi jelszó az új beállításáig érvényes. */
function copy(partnerName: string) {
  return {
    hu: {
      greet: "Tisztelt Partnerünk!",
      p1: `A(z) <strong>${esc(partnerName)}</strong> partnerportál fiókjához új jelszót állíthat be. A fiókja aktív marad, és a jelenlegi jelszava egészen addig érvényes, amíg az alábbi linken újat nem választ.`,
      p2: "Az új jelszó beállítása után e-mailben megkapja a személyes belépési linkjét.",
      btn: "Új jelszó beállítása",
      acc: "Belépési fiók",
      until: "A link érvényes eddig",
      sec: "<strong>Biztonság:</strong> a link személyes és egyszer használatos &mdash; kérjük, ne továbbítsa és ne ossza meg senkivel. Ha nem Ön kezdeményezte, nyugodtan figyelmen kívül hagyhatja: a jelszava ilyenkor nem változik.",
    },
    en: {
      greet: "Dear Partner,",
      p1: `You can set a new password for your <strong>${esc(partnerName)}</strong> partner portal account. Your account stays active, and your current password remains valid until you choose a new one using the link below.`,
      p2: "Once your new password is set, you will receive your personal sign-in link by e-mail.",
      btn: "Set new password",
      acc: "Account",
      until: "Link valid until",
      sec: "<strong>Security:</strong> this link is personal and single-use &mdash; please do not forward or share it. If you did not request this, you can safely ignore it: your password will not change.",
    },
    ko: {
      greet: "안녕하세요.",
      p1: `${esc(partnerName)} 포털 계정의 새 비밀번호를 설정하실 수 있습니다. 계정은 계속 활성 상태이며, 아래 링크에서 새 비밀번호를 설정하기 전까지 기존 비밀번호를 그대로 사용하실 수 있습니다.`,
      p2: "새 비밀번호를 설정하시면 개인 로그인 링크가 이메일로 발송됩니다.",
      btn: "새 비밀번호 설정",
      acc: "계정",
      until: "링크 유효 기간",
      sec: "<strong>보안:</strong> 이 링크는 개인용이며 1회만 사용할 수 있습니다. 타인에게 전달하지 마십시오. 요청하신 적이 없다면 무시하셔도 되며, 비밀번호는 변경되지 않습니다.",
    },
  };
}

interface Theme {
  name: string;
  logoKey: string;
  page: string;
  card: string;
  topBar?: string;
  headerBg: string;
  headerBorder: string;
  eyebrowColor: string;
  headlineColor: string;
  subColor: string;
  accent: string;
  panel: string;
  line: string;
  ink: string;
  text: string;
  muted: string;
  font: string;
  headFont: string;
  radius: number;
  cardRadius: number;
  btnRadius: number;
  langs: ("hu" | "en" | "ko")[];
}

const SANS = "'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif";
const KO_SANS = "'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, 'Malgun Gothic', 'Apple SD Gothic Neo', Arial, sans-serif";
const SERIF = "Georgia, 'Times New Roman', serif";

const THEMES: Record<"catl" | "ecoprobm" | "ecoproinnovation" | "schaefflerdebrecen" | "tama" | "krones" | "keter" | "diehl" | "detka" | "ni", Theme> = {
  catl: { name: "CATL", logoKey: "catl", page: "#EEF2F7", card: "#FFFFFF", headerBg: "#0B1220", headerBorder: "#0047BA", eyebrowColor: "#7FA8E8", headlineColor: "#FFFFFF", subColor: "#B6C4DA", accent: "#0047BA", panel: "#F8FAFC", line: "#E2E8F0", ink: "#0F172A", text: "#334155", muted: "#64748B", font: SANS, headFont: SERIF, radius: 8, cardRadius: 14, btnRadius: 8, langs: ["hu", "en"] },
  ecoprobm: { name: "Ecopro BM Global", logoKey: "ecoprobm", page: "#EAF0F8", card: "#FFFFFF", topBar: "#F28C28", headerBg: "#071B38", headerBorder: "#1E73BE", eyebrowColor: "#FFB366", headlineColor: "#FFFFFF", subColor: "#8CC4F5", accent: "#1E73BE", panel: "#F5F8FC", line: "#E2E8F0", ink: "#0F172A", text: "#334155", muted: "#64748B", font: KO_SANS, headFont: SERIF, radius: 8, cardRadius: 14, btnRadius: 8, langs: ["hu", "en", "ko"] },
  ecoproinnovation: { name: "Ecopro Innovation Global", logoKey: "ecoproinnovation", page: "#EAF2FA", card: "#FFFFFF", headerBg: "linear-gradient(135deg,#0B3F8F 0%,#0E86D4 58%,#00B4D8 100%)", headerBorder: "#0B3F8F", eyebrowColor: "#BFE6FA", headlineColor: "#FFFFFF", subColor: "#DDF1FC", accent: "#0E86D4", panel: "#F6FAFE", line: "#DCEBF7", ink: "#0B2545", text: "#334E68", muted: "#627D98", font: KO_SANS, headFont: KO_SANS, radius: 10, cardRadius: 16, btnRadius: 10, langs: ["hu", "en", "ko"] },
  schaefflerdebrecen: { name: "Schaeffler Debrecen", logoKey: "schaefflerdebrecen", page: "#EEF3EF", card: "#FFFFFF", headerBg: "#0B3D2A", headerBorder: "#00893D", eyebrowColor: "#7BE0A6", headlineColor: "#FFFFFF", subColor: "#BFE9D0", accent: "#00893D", panel: "#F2F8F4", line: "#D9EBE0", ink: "#0E1A14", text: "#334155", muted: "#64748B", font: SANS, headFont: SANS, radius: 8, cardRadius: 14, btnRadius: 8, langs: ["hu", "en"] },
  tama: { name: "TAMA Hungary Kft.", logoKey: "tama", page: "#F6F2E4", card: "#FFFFFF", headerBg: "#4B6A0E", headerBorder: "#C9A24D", eyebrowColor: "#E6D391", headlineColor: "#FFFFFF", subColor: "#E4EBC9", accent: "#4B6A0E", panel: "#FBF9F3", line: "#EEE5C6", ink: "#2A3410", text: "#4A5236", muted: "#8B917D", font: SANS, headFont: SERIF, radius: 6, cardRadius: 10, btnRadius: 6, langs: ["hu", "en"] },
  krones: { name: "Krones", logoKey: "krones", page: "#EDF2F7", card: "#FFFFFF", headerBg: "#052A68", headerBorder: "#0099D6", eyebrowColor: "#A9CFF0", headlineColor: "#FFFFFF", subColor: "#CFE4F7", accent: "#0060AD", panel: "#F3F8FD", line: "#DCE8F5", ink: "#0B1B33", text: "#1F2E45", muted: "#8490A0", font: SANS, headFont: SANS, radius: 8, cardRadius: 14, btnRadius: 8, langs: ["hu", "en"] },
  keter: { name: "Keter", logoKey: "keter", page: "#F3EFEA", card: "#FFFFFF", headerBg: "#D71920", headerBorder: "#8E0E18", eyebrowColor: "#FFD9DA", headlineColor: "#FFFFFF", subColor: "#FFE9EA", accent: "#D71920", panel: "#FEF6F6", line: "#F6DDDE", ink: "#1B1E34", text: "#2A2D45", muted: "#8E8F9E", font: SANS, headFont: SERIF, radius: 14, cardRadius: 22, btnRadius: 999, langs: ["hu", "en"] },
  diehl: { name: "Diehl Aviation", logoKey: "diehl", page: "#EDF0F3", card: "#FFFFFF", headerBg: "#0B0D10", headerBorder: "#0096DC", eyebrowColor: "#5CC3F0", headlineColor: "#FFFFFF", subColor: "#C5CDD4", accent: "#007DBA", panel: "#F3FAFE", line: "#D6ECF8", ink: "#15191E", text: "#2D3034", muted: "#8C969E", font: SANS, headFont: SANS, radius: 2, cardRadius: 4, btnRadius: 2, langs: ["hu", "en"] },
  detka: { name: "DETKA", logoKey: "detka", page: "#F3EFEA", card: "#FFFFFF", headerBg: "#061429", headerBorder: "#E8501C", eyebrowColor: "#F58A1F", headlineColor: "#FFFFFF", subColor: "#C9D3E4", accent: "#C8201A", panel: "#FFF7F3", line: "#F8E0D6", ink: "#091E3E", text: "#1B2D4D", muted: "#8A94A8", font: SANS, headFont: SANS, radius: 6, cardRadius: 10, btnRadius: 6, langs: ["hu", "en"] },
  ni: { name: "NI", logoKey: "ni", page: "#F3F4F6", card: "#FFFFFF", headerBg: "linear-gradient(135deg,#34D399 0%,#22C55E 54%,#15803D 100%)", headerBorder: "#15803D", eyebrowColor: "#166534", headlineColor: "#0B2B1B", subColor: "#234233", accent: "#15803D", panel: "#F0FDF4", line: "#D1FAE5", ink: "#0B2B1B", text: "#234233", muted: "#64748B", font: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif", headFont: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif", radius: 20, cardRadius: 28, btnRadius: 999, langs: ["hu", "en"] },
};

function themed(key: keyof typeof THEMES, inp: ResetEmailInput) {
  const t = THEMES[key];
  const c = copy(t.name);
  const origin = inp.origin.replace(/\/$/, "");
  const para = (html: string, extra = "") => `<p style="margin:0 0 14px 0; font-size:15px; line-height:1.7; color:${t.text}; ${extra}">${html}</p>`;
  const block = (lang: "hu" | "en" | "ko") => {
    const x = c[lang];
    const when = stamp(inp.expiresAt, lang === "hu" ? "hu-HU" : lang === "ko" ? "ko-KR" : "en-GB");
    return `${para(x.greet, `font-size:16px; font-weight:600; color:${t.ink};`)}
${para(x.p1)}
${para(x.p2)}
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 24px 0;"><tr><td align="center" bgcolor="${t.accent}" style="border-radius:${t.btnRadius}px;"><a href="${inp.url}" style="display:inline-block; padding:16px 38px; font-size:14px; font-weight:700; color:#FFFFFF; text-decoration:none; letter-spacing:.4px; border-radius:${t.btnRadius}px;">${x.btn} &rarr;</a></td></tr></table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${t.panel}; border:1px solid ${t.line}; border-radius:${Math.min(t.radius, 14)}px; margin-bottom:18px;"><tr>
<td width="55%" valign="top" style="padding:14px 18px; border-right:1px solid ${t.line};"><div style="font-size:10px; font-weight:700; letter-spacing:1.4px; text-transform:uppercase; color:${t.muted}; margin-bottom:5px;">${x.acc}</div><div style="font-size:14px; font-weight:700; color:${t.ink}; word-break:break-all;">${esc(inp.email)}</div></td>
<td width="45%" valign="top" style="padding:14px 18px;"><div style="font-size:10px; font-weight:700; letter-spacing:1.4px; text-transform:uppercase; color:${t.muted}; margin-bottom:5px;">${x.until}</div><div style="font-size:14px; font-weight:700; color:${t.ink};">${when}</div></td></tr></table>
${para(x.sec, `font-size:13px; color:${t.muted};`)}`;
  };
  const divider = (label: string) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:26px 0 22px 0;"><tr><td style="border-top:1px solid ${t.line}; font-size:0; line-height:0;">&nbsp;</td><td width="1" style="white-space:nowrap; padding:0 12px; font-size:10px; font-weight:800; letter-spacing:2px; text-transform:uppercase; color:${t.accent};">${label}</td><td style="border-top:1px solid ${t.line}; font-size:0; line-height:0;">&nbsp;</td></tr></table>`;
  const labels = { hu: "", en: "English", ko: "한국어" };
  const body = t.langs.map((l, i) => (i === 0 ? "" : divider(labels[l])) + block(l)).join("\n");
  const logos = `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-bottom:22px;"><tr>
<td style="background:#FFFFFF; border-radius:${Math.min(t.radius, 12)}px; padding:9px 14px;"><img src="${origin}/brand/pannon-transfer-logo.png" width="120" height="24" alt="Pannon Transfer" style="display:block; border:0; height:24px; width:120px;"></td>
<td width="12"></td>
<td style="background:#FFFFFF; border-radius:${Math.min(t.radius, 12)}px; padding:8px 14px;"><img src="${origin}/partners/${t.logoKey}/logo.png" height="24" alt="${esc(t.name)}" style="display:block; border:0; height:24px; width:auto;"></td>
</tr></table>`;
  const title: Record<string, string> = { hu: "Új jelszó beállítása", en: "Set your new password", ko: "새 비밀번호 설정" };
  const headline = t.langs.map((l, i) => (i === 0 ? `<span style="color:${t.headlineColor};">${title[l]}</span>` : `<span style="font-weight:400; color:${t.subColor}; font-size:${i === 1 ? 17 : 15}px;">${title[l]}</span>`)).join("<br>");
  const html = `<!DOCTYPE html><html lang="hu"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light only"><title>${esc(t.name)} – Új jelszó</title></head>
<body style="margin:0; padding:0; background:${t.page}; font-family:${t.font}; -webkit-font-smoothing:antialiased;">
<div style="display:none; max-height:0; overflow:hidden; opacity:0;">Új jelszó beállítása a ${esc(t.name)} portálhoz. · Set a new password for the ${esc(t.name)} portal.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${t.page}"><tr><td align="center" style="padding:34px 14px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:620px; background:${t.card}; border-radius:${t.cardRadius}px; overflow:hidden;">
${t.topBar ? `<tr><td bgcolor="${t.topBar}" height="5" style="height:5px; font-size:0; line-height:0;">&nbsp;</td></tr>` : ""}
<tr><td bgcolor="${t.headerBg.startsWith("#") ? t.headerBg : t.accent}" style="padding:32px 40px 30px 40px; background:${t.headerBg}; border-bottom:4px solid ${t.headerBorder};">
${logos}
<div style="font-size:11px; font-weight:700; letter-spacing:2.4px; text-transform:uppercase; color:${t.eyebrowColor}; margin-bottom:9px;">Új jelszó · New password</div>
<div style="font-family:${t.headFont}; font-size:25px; line-height:1.3; font-weight:600; letter-spacing:-0.2px;">${headline}</div>
</td></tr>
<tr><td style="padding:34px 40px 12px 40px;">${body}</td></tr>
<tr><td style="padding:20px 40px 30px 40px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid ${t.line};"><tr><td style="padding-top:18px; font-size:12px; line-height:1.7; color:${t.muted};">Kérdése van? Válaszoljon erre a levélre, vagy írjon: <a href="mailto:${MX_CONTACT.email}" style="color:${t.accent}; text-decoration:none;">${MX_CONTACT.email}</a> &middot; ${MX_CONTACT.phone}<br>Ezt az üzenetet a Pannon Transfer Komplex rendszere küldte. &copy; ${new Date().getFullYear()} Pannon Transfer.</td></tr></table></td></tr>
</table></td></tr></table></body></html>`;
  const text = t.langs
    .map((l) => {
      const x = c[l];
      const strip = (s: string) => s.replace(/<[^>]+>/g, "").replace(/&mdash;/g, "-");
      return [x.greet, strip(x.p1), strip(x.p2), `${x.btn}: ${inp.url}`, `${x.acc}: ${inp.email}`, `${x.until}: ${stamp(inp.expiresAt, l === "hu" ? "hu-HU" : l === "ko" ? "ko-KR" : "en-GB")}`, strip(x.sec)].join("\n");
    })
    .join("\n\n-----\n\n") + `\n\nPannon Transfer · ${MX_CONTACT.email} · ${MX_CONTACT.phone}`;
  return { html, text };
}

function motion(inp: ResetEmailInput) {
  const c = copy("Schaeffler Motion");
  const part = (x: typeof c.hu, locale: string, last: boolean) =>
    mxMailPara(x.greet, { size: 16, weight: 600, color: "#0E1412" }) +
    mxMailPara(x.p1) +
    mxMailPara(x.p2, { mb: 22 }) +
    mxMailButton(inp.url, x.btn) +
    (last ? "" : mxMailSpecPair({ label: x.acc, value: inp.email }, { label: x.until, value: stamp(inp.expiresAt, locale) })) +
    mxMailPara(x.sec, { size: 13, color: "#6B7B73", mb: last ? 26 : 8 });
  const html = mxMailShell({
    origin: inp.origin,
    preheader: "Új jelszó beállítása a Schaeffler Motion portálhoz. / Set a new password for the Schaeffler Motion portal.",
    eyebrow: "Új jelszó · New password",
    headline: "Állítsa be az új jelszavát<br>Set your new password",
    bodyHtml: mxMailBilingual(part(c.hu, "hu-HU", false), part(c.en, "en-GB", true)),
    lang: "both",
    invite: false,
    topRight: "Partner Portal",
  });
  return { html, textLangs: ["hu", "en"] as const };
}

function ibusz(inp: ResetEmailInput) {
  const c = copy("IBUSZ Hungary Kft.");
  const INK = "#0F2238";
  const part = (x: typeof c.hu, locale: string) =>
    `<p style="margin:0 0 14px 0; font-size:16px; font-weight:600; color:${INK};">${x.greet}</p>
<p style="margin:0 0 14px 0; font-size:15px; line-height:1.7; color:#3C5068;">${x.p1}</p>
<p style="margin:0 0 24px 0; font-size:15px; line-height:1.7; color:#3C5068;">${x.p2}</p>
${ibuszButton(inp.url, x.btn)}
${ibuszInfoRow({ label: x.acc, value: inp.email }, { label: x.until, value: stamp(inp.expiresAt, locale) })}
<p style="margin:0; font-size:13px; line-height:1.7; color:#6B7F96;">${x.sec}</p>`;
  const html = ibuszEmailShell({
    origin: inp.origin,
    lang: "both",
    preheader: "Új jelszó beállítása az IBUSZ portálhoz. / Set a new password for the IBUSZ portal.",
    eyebrow: "Új jelszó · New password",
    headline: "Állítsa be az új jelszavát<br>az IBUSZ portálhoz",
    bodyHtml: ibuszBilingual(part(c.hu, "hu-HU"), part(c.en, "en-GB")),
    topRight: "IBUSZ Hungary Kft.",
    footerKind: "welcome",
  });
  return { html };
}

const NAMES: Record<ResetPartnerKey, string> = {
  catl: "CATL", ecoproinnovation: "Ecopro Innovation Global", ecoprobm: "Ecopro BM Global", schaefflermotion: "Schaeffler Motion",
  schaefflerdebrecen: "Schaeffler Debrecen", ibusz: "IBUSZ Hungary Kft.", tama: "TAMA Hungary Kft.", krones: "Krones", keter: "Keter", diehl: "Diehl Aviation", detka: "DETKA", ni: "NI",
};

export function partnerDisplayName(key: ResetPartnerKey) {
  return NAMES[key];
}

/** Partnerenként a saját arculatában készített jelszócsere-levél (HU + EN, az Ecoprónál KO is). */
export function buildPasswordResetEmail(key: ResetPartnerKey, inp: ResetEmailInput) {
  const subject = `${PASSWORD_RESET_SUBJECT_PREFIX} – ${NAMES[key]} portál / Set a new password – Pannon Transfer`;
  const plain = (name: string, langs: ("hu" | "en" | "ko")[]) => {
    const c = copy(name);
    const strip = (s: string) => s.replace(/<[^>]+>/g, "").replace(/&mdash;/g, "-");
    return (
      langs
        .map((l) => {
          const x = c[l];
          const loc = l === "hu" ? "hu-HU" : l === "ko" ? "ko-KR" : "en-GB";
          return [x.greet, strip(x.p1), strip(x.p2), `${x.btn}: ${inp.url}`, `${x.acc}: ${inp.email}`, `${x.until}: ${stamp(inp.expiresAt, loc)}`, strip(x.sec)].join("\n");
        })
        .join("\n\n-----\n\n") + `\n\nPannon Transfer · ${MX_CONTACT.email} · ${MX_CONTACT.phone}`
    );
  };
  if (key === "schaefflermotion") return { subject, html: motion(inp).html, text: plain(NAMES[key], ["hu", "en"]) };
  if (key === "ibusz") return { subject, html: ibusz(inp).html, text: plain(NAMES[key], ["hu", "en"]) };
  const r = themed(key, inp);
  return { subject, ...r };
}
