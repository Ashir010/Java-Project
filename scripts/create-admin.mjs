import { hash } from "bcryptjs";
import mysql from "mysql2/promise";

const required = ["DATABASE_URL", "ADMIN_NAME", "ADMIN_EMAIL", "ADMIN_PASSWORD"];
const missing = required.filter((name) => !process.env[name]);
if (missing.length) {
  console.error(`Set these environment variables before running this script: ${missing.join(", ")}`);
  process.exitCode = 1;
} else {
  const uri = new URL(process.env.DATABASE_URL);
  const connection = await mysql.createConnection({
    host: uri.hostname,
    port: uri.port ? Number(uri.port) : 3306,
    user: decodeURIComponent(uri.username),
    password: decodeURIComponent(uri.password),
    database: uri.pathname.replace(/^\//, ""),
    ssl: { rejectUnauthorized: true },
  });

  try {
    const email = process.env.ADMIN_EMAIL.trim().toLowerCase();
    const [existing] = await connection.execute(
      "SELECT user_id FROM users WHERE email = ? LIMIT 1",
      [email],
    );
    if (Array.isArray(existing) && existing.length) {
      throw new Error("An account already uses this email address.");
    }

    await connection.execute(
      "INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, 'ADMIN')",
      [
        process.env.ADMIN_NAME.trim(),
        email,
        await hash(process.env.ADMIN_PASSWORD, 12),
      ],
    );
    console.log(`Administrator account created for ${email}.`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Could not create administrator.");
    process.exitCode = 1;
  } finally {
    await connection.end();
  }
}
