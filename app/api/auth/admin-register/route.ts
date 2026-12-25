import { timingSafeEqual } from "node:crypto";
import { hash } from "bcryptjs";
import { NextResponse } from "next/server";
import { createSession } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { AppError, jsonError, readJson, requireString } from "@/lib/http";
import { isValidEmail, isValidName, passwordError } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    const fullName = requireString(body, "full_name", 100);
    const email = requireString(body, "email", 100).toLowerCase();
    const inviteCode = requireString(body, "invite_code", 128);
    const password = requireString(body, "password", 72);
    const confirmPassword = requireString(body, "confirm_password", 72);
    const configuredCode = process.env.ADMIN_REGISTRATION_CODE;

    if (!configuredCode || configuredCode.length < 32) {
      throw new AppError("Administrator registration is not enabled. Contact the site owner.", 503);
    }

    const suppliedBytes = Buffer.from(inviteCode);
    const configuredBytes = Buffer.from(configuredCode);
    if (
      suppliedBytes.length !== configuredBytes.length ||
      !timingSafeEqual(suppliedBytes, configuredBytes)
    ) {
      throw new AppError("The invitation code is invalid.", 403);
    }
    if (!isValidName(fullName)) throw new AppError("Please enter a valid full name.");
    if (!isValidEmail(email)) throw new AppError("Please enter a valid email address.");
    const passwordMessage = passwordError(password);
    if (passwordMessage) throw new AppError(passwordMessage);
    if (password !== confirmPassword) throw new AppError("Passwords do not match.");

    const pool = getPool();
    const [existing] = await pool.execute(
      "SELECT user_id FROM users WHERE email = ? LIMIT 1",
      [email],
    );
    if (Array.isArray(existing) && existing.length > 0) {
      throw new AppError("An account with this email already exists.", 409);
    }

    const [result] = await pool.execute(
      "INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, 'ADMIN')",
      [fullName, email, await hash(password, 12)],
    );
    const userId = (result as { insertId: number }).insertId;
    await createSession({ userId, fullName, email, role: "ADMIN" });

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
