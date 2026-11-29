import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { setSessionCookie } from "@/lib/auth";
import { ensureDefaultSetup } from "@/lib/ensure-setup";
import { AVATAR_COLORS, registerSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const { name, username, password, inviteCode } = parsed.data;
    const expectedCode = (process.env.FAMILY_INVITE_CODE || "FAMILY2026").trim().toUpperCase();
    if (inviteCode.trim().toUpperCase() !== expectedCode) {
      return NextResponse.json(
        { error: "Invalid Family Invite Code. Ask your family admin for the code." },
        { status: 403 }
      );
    }

    await ensureDefaultSetup();

    const existing = await prisma.user.findUnique({ where: { username } });
    if (existing) {
      return NextResponse.json(
        { error: "That username is already taken. Try another one." },
        { status: 409 }
      );
    }

    const userCount = await prisma.user.count();
    const role = userCount === 0 ? "ADMIN" : "MEMBER";
    const avatarColor = AVATAR_COLORS[userCount % AVATAR_COLORS.length];
    const passwordHash = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        name,
        username,
        passwordHash,
        role,
        avatarColor,
      },
      select: {
        id: true,
        name: true,
        username: true,
        role: true,
        avatarColor: true,
      },
    });

    await setSessionCookie(user);
    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json({ error: "Could not register account." }, { status: 500 });
  }
}
