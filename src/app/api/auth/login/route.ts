import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { clearVaultCookie, setSessionCookie } from "@/lib/auth";
import { ensureDefaultSetup } from "@/lib/ensure-setup";
import { loginSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid credentials" },
        { status: 400 }
      );
    }

    await ensureDefaultSetup();

    const { username, password, rememberMe } = parsed.data;
    const user = await prisma.user.findUnique({ where: { username } });
    if (!user) {
      return NextResponse.json({ error: "Invalid username or password." }, { status: 401 });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: "Invalid username or password." }, { status: 401 });
    }

    await clearVaultCookie();
    await setSessionCookie(
      {
        id: user.id,
        name: user.name,
        username: user.username,
        role: user.role,
        avatarColor: user.avatarColor,
      },
      rememberMe
    );

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        username: user.username,
        role: user.role,
        avatarColor: user.avatarColor,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Could not log in." }, { status: 500 });
  }
}
