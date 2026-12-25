import { get } from "@vercel/blob";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { queryRows } from "@/lib/db";
import { AppError, jsonError, requireId } from "@/lib/http";
import type { RowDataPacket } from "mysql2";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) throw new AppError("Please sign in to continue.", 401);

    const type = request.nextUrl.searchParams.get("type");
    let rows: RowDataPacket[];
    let downloadName: string;

    if (type === "resume") {
      const studentId = requireId(request.nextUrl.searchParams.get("studentId"), "student");
      if (user.role === "STUDENT" && studentId !== user.userId) {
        throw new AppError("You cannot access this resume.", 403);
      }
      rows = await queryRows<RowDataPacket>(
        "SELECT resume_path FROM students WHERE student_id = ?",
        [studentId],
      );
      if (!rows.length || !rows[0].resume_path) throw new AppError("Resume not found.", 404);
      const pathname = String(rows[0].resume_path);
      const extension = pathname.toLowerCase().endsWith(".docx") ? "docx" : "pdf";
      downloadName = `resume.${extension}`;
    } else if (type === "document") {
      const documentId = requireId(request.nextUrl.searchParams.get("documentId"), "document");
      const where = user.role === "ADMIN" ? "d.document_id = ?" : "d.document_id = ? AND a.student_id = ?";
      const values = user.role === "ADMIN" ? [documentId] : [documentId, user.userId];
      rows = await queryRows<RowDataPacket>(
        `SELECT d.file_path, d.reference_no FROM documents d
         JOIN applications a ON a.application_id = d.application_id WHERE ${where}`,
        values,
      );
      if (!rows.length) throw new AppError("Document not found.", 404);
      downloadName = `${String(rows[0].reference_no)}.pdf`;
    } else {
      throw new AppError("Choose a valid file.");
    }

    const pathname = String(rows[0].resume_path ?? rows[0].file_path);
    const result = await get(pathname, { access: "private" });
    if (!result || result.statusCode !== 200) throw new AppError("The requested file was not found.", 404);

    const contentType = type === "document"
      ? "application/pdf"
      : pathname.toLowerCase().endsWith(".docx")
        ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        : "application/pdf";
    const inline = type === "document" && request.nextUrl.searchParams.get("inline") === "1";
    return new NextResponse(result.stream, {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${downloadName}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
