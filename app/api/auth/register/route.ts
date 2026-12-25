import { hash } from "bcryptjs";
import { NextResponse } from "next/server";
import { createSession } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { AppError, jsonError, readJson, requireString } from "@/lib/http";
import { COURSES, isValidEmail, isValidName, isValidPhone, passwordError } from "@/lib/validation";

export async function POST(request: Request) {
  let connection;
  try {
    const body = await readJson(request);
    const fullName = requireString(body, "full_name", 100);
    const email = requireString(body, "email", 100).toLowerCase();
    const phone = requireString(body, "phone", 15);
    const course = requireString(body, "course", 50);
    const password = requireString(body, "password", 72);
    const confirmPassword = requireString(body, "confirm_password", 72);

    if (!isValidName(fullName)) throw new AppError("Please enter a valid full name.");
    if (!isValidEmail(email)) throw new AppError("Please enter a valid email address.");
    if (!isValidPhone(phone)) throw new AppError("Enter a valid 10-digit mobile number.");
    if (!COURSES.includes(course as (typeof COURSES)[number])) {
      throw new AppError("Please choose a course from the list.");
    }
    const passwordMessage = passwordError(password);
    if (passwordMessage) throw new AppError(passwordMessage);
    if (password !== confirmPassword) throw new AppError("Passwords do not match.");

    const passwordHash = await hash(password, 12);
    connection = await getPool().getConnection();
    await connection.beginTransaction();
    const [existing] = await connection.execute(
      "SELECT user_id FROM users WHERE email = ? LIMIT 1",
      [email],
    );
    if (Array.isArray(existing) && existing.length > 0) {
      throw new AppError("An account with this email already exists.", 409);
    }

    const [result] = await connection.execute(
      "INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, 'STUDENT')",
      [fullName, email, passwordHash],
    );
    const userId = (result as { insertId: number }).insertId;
    await connection.execute(
      "INSERT INTO students (student_id, phone, course) VALUES (?, ?, ?)",
      [userId, phone, course],
    );
    await connection.commit();
    connection.release();
    connection = undefined;

    await createSession({ userId, fullName, email, role: "STUDENT" });
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    if (connection) {
      await connection.rollback();
      connection.release();
    }
    return jsonError(error);
  }
}
