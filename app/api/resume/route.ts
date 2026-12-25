import { del, put } from "@vercel/blob";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getPool, queryRows } from "@/lib/db";
import { AppError, jsonError } from "@/lib/http";
import type { RowDataPacket } from "mysql2";

export const runtime = "nodejs";

const MAX_FILE_BYTES = 5 * 1024 * 1024;

export async function POST(request: Request) {
  let newPath: string | undefined;
  try {
    const user = await getCurrentUser();
    if (!user) throw new AppError("Please sign in to continue.", 401);
    if (user.role !== "STUDENT") throw new AppError("Only students can upload resumes.", 403);

    const form = await request.formData();
    const entry = form.get("file");
    if (!(entry instanceof File)) throw new AppError("Choose a PDF or DOCX resume.");
    if (!entry.size) throw new AppError("The selected file is empty.");
    if (entry.size > MAX_FILE_BYTES) throw new AppError("The file is larger than 5 MB.");

    const extension = entry.name.toLowerCase().endsWith(".pdf")
      ? "pdf"
      : entry.name.toLowerCase().endsWith(".docx")
        ? "docx"
        : null;
    if (!extension) throw new AppError("Please choose a PDF or DOCX file.");

    const bytes = Buffer.from(await entry.arrayBuffer());
    const validSignature =
      extension === "pdf"
        ? bytes.subarray(0, 4).toString("ascii") === "%PDF"
        : bytes.subarray(0, 2).toString("ascii") === "PK";
    if (!validSignature) {
      throw new AppError(`This does not look like a real ${extension.toUpperCase()} file.`);
    }

    const previous = await queryRows<RowDataPacket>(
      "SELECT resume_path FROM students WHERE student_id = ?",
      [user.userId],
    );
    if (!previous.length) throw new AppError("Your student profile could not be found.", 404);

    const pathname = `resumes/student-${user.userId}/${randomUUID()}.${extension}`;
    const blob = await put(pathname, bytes, {
      access: "private",
      contentType: extension === "pdf"
        ? "application/pdf"
        : "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      addRandomSuffix: false,
    });
    newPath = blob.pathname;

    try {
      await getPool().execute("UPDATE students SET resume_path = ? WHERE student_id = ?", [
        blob.pathname,
        user.userId,
      ]);
    } catch (error) {
      await del(blob.pathname);
      newPath = undefined;
      throw error;
    }

    const oldPath = previous[0].resume_path;
    if (typeof oldPath === "string" && oldPath && oldPath !== blob.pathname) {
      await del(oldPath).catch((error) => {
        console.error("Could not remove the replaced resume", error);
      });
    }
    newPath = undefined;
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (newPath) {
      await del(newPath).catch((cleanupError) => {
        console.error("Could not remove an unrecorded resume", cleanupError);
      });
    }
    return jsonError(error);
  }
}
