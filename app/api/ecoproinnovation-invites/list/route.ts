import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { decorateInviteUsers } from "@/lib/invite-mail-status";
import { listEcoproInnovationPortalUsers, type EcoproInnovationPortalUser } from "@/lib/ecoproinnovation-portal-users";
import { ObjectId } from "mongodb";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }
    const users = await listEcoproInnovationPortalUsers();
    const serializable = users.map((u: EcoproInnovationPortalUser) => ({
      id: u._id ? (u._id as ObjectId).toString() : null,
      email: u.email,
      requireTwoFactor: !!u.requireTwoFactor,
      isActivated: !!u.isActivated,
      activatedAt: u.activatedAt,
      welcomeEmailSent: !!u.welcomeEmailSent,
      inviteIssuedAt: u.inviteIssuedAt,
      inviteExpiresAt: u.inviteExpiresAt,
      createdAt: u.createdAt,
      updatedAt: u.updatedAt,
      lastLoginAt: u.lastLoginAt,
      twoFactorEnabled: !!u.twoFactorEnabled,
    }));
    const decorated = await decorateInviteUsers(serializable, ["Meghívó · Invitation · 초대 – Ecopro Innovation", "Új jelszó beállítása"]);
    return NextResponse.json({
      success: true,
      users: decorated,
      counts: {
        total: serializable.length,
        activated: serializable.filter((u) => u.isActivated).length,
        pending: decorated.filter((u) => u.linkStatus === "pending").length,
        expired: decorated.filter((u) => u.linkStatus === "expired").length,
        mailFailed: decorated.filter((u) => u.mailStatus === "failed").length,
        require2fa: serializable.filter((u) => u.requireTwoFactor).length,
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "Ismeretlen hiba",
      },
      { status: 500 }
    );
  }
}
