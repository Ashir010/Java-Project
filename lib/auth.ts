import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { queryRows } from "@/lib/db";
import type { RowDataPacket } from "mysql2";

export type Role = "ADMIN" | "STUDENT";

export type SessionUser = {
  userId: number;
  fullName: string;
  email: string;
  role: Role;
};

const COOKIE_NAME = "internship-portal-session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

function secretKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET must contain at least 32 characters.");
  }
  return new TextEncoder().encode(secret);
}

export async function createSession(user: SessionUser): Promise<void> {
  const token = await new SignJWT({
    userId: user.userId,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(secretKey());

  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

export async function getSession(): Promise<SessionUser | null> {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, secretKey());
    if (
      typeof payload.userId !== "number" ||
      typeof payload.fullName !== "string" ||
      typeof payload.email !== "string" ||
      (payload.role !== "ADMIN" && payload.role !== "STUDENT")
    ) {
      return null;
    }

    return {
      userId: payload.userId,
      fullName: payload.fullName,
      email: payload.email,
      role: payload.role,
    };
  } catch {
    return null;
  }
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const session = await getSession();
  if (!session) return null;

  const users = await queryRows<
    RowDataPacket & { user_id: number; full_name: string; email: string; role: Role; is_active: number }
  >(
    "SELECT user_id, full_name, email, role, is_active FROM users WHERE user_id = ? LIMIT 1",
    [session.userId],
  );
  const user = users[0];
  if (!user || !user.is_active || user.role !== session.role) return null;

  return {
    userId: user.user_id,
    fullName: user.full_name,
    email: user.email,
    role: user.role,
  };
}
