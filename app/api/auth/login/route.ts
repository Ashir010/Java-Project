import { compare } from "bcryptjs";
import { NextResponse } from "next/server";
import { createSession, type Role } from "@/lib/auth";
import { queryRows } from "@/lib/db";
import { AppError, jsonError, readJson, requireString } from "@/lib/http";
import { isValidEmail } from "@/lib/validation";
import type { RowDataPacket } from "mysql2";

type UserRow = RowDataPacket & {
  user_id: number;
  full_name: string;
  email: string;
  password_hash: string;
  role: Role;
  is_active: number;
};

export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    const email = requireString(body, "email", 100).toLowerCase();
    const password = requireString(body, "password", 72);
    const role = body.role;
    if (role !== "ADMIN" && role !== "STUDENT") {
      throw new AppError("Choose a valid account type.");
    }
    if (!isValidEmail(email)) throw new AppError("Please enter a valid email address.");

    const users = await queryRows<UserRow>(
      "SELECT user_id, full_name, email, password_hash, role, is_active FROM users WHERE email = ? LIMIT 1",
      [email],
    );
    const user = users[0];
    if (!user || user.role !== role || !(await compare(password, user.password_hash))) {
      throw new AppError("Invalid email or password.", 401);
    }
    if (!user.is_active) {
      throw new AppError("Your account is deactivated. Please contact the administrator.", 403);
    }

    await createSession({
      userId: user.user_id,
      fullName: user.full_name,
      email: user.email,
      role: user.role,
    });

    return NextResponse.json({
      user: {
        userId: user.user_id,
        fullName: user.full_name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
