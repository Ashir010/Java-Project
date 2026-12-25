import { del, put } from "@vercel/blob";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser, type Role, type SessionUser } from "@/lib/auth";
import { getPool, queryRows } from "@/lib/db";
import { AppError, jsonError, readJson, requireId, requireString } from "@/lib/http";
import { COURSES, isValidEmail, isValidName, isValidPhone } from "@/lib/validation";
import type { RowDataPacket } from "mysql2";

export const runtime = "nodejs";

const APPLICATION_STATUSES = [
  "APPLIED",
  "SHORTLISTED",
  "SELECTED",
  "REJECTED",
  "COMPLETED",
] as const;
type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

type UserProfileRow = RowDataPacket & {
  user_id: number;
  full_name: string;
  email: string;
  phone: string | null;
  course: string | null;
  skills: string | null;
  resume_path: string | null;
};

function assertRole(user: SessionUser, role: Role): void {
  if (user.role !== role) throw new AppError("You do not have permission to do that.", 403);
}

function parseInteger(value: unknown, field: string, min: number, max: number): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw new AppError(`${field} must be between ${min} and ${max}.`);
  }
  return parsed;
}

function isDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

async function loadStudentData(user: SessionUser) {
  const [profiles, internships, applications, logbooks, documents] = await Promise.all([
    queryRows<UserProfileRow>(
      `SELECT u.user_id, u.full_name, u.email, s.phone, s.course, s.skills, s.resume_path
       FROM users u JOIN students s ON s.student_id = u.user_id WHERE u.user_id = ?`,
      [user.userId],
    ),
    queryRows<RowDataPacket>(
      `SELECT i.internship_id, i.title, i.description, i.stipend, i.duration_weeks,
              i.start_date, i.deadline, c.company_name, c.industry, c.website,
              (a.application_id IS NOT NULL) AS applied
       FROM internships i JOIN companies c ON c.company_id = i.company_id
       LEFT JOIN applications a ON a.internship_id = i.internship_id AND a.student_id = ?
       WHERE i.status = 'OPEN' AND i.deadline >= CURDATE()
       ORDER BY i.deadline, i.title`,
      [user.userId],
    ),
    queryRows<RowDataPacket>(
      `SELECT a.application_id, a.internship_id, i.title, c.company_name, i.duration_weeks, i.start_date, a.applied_on, a.status,
              COALESCE(h.last_change, a.applied_on) AS last_update
       FROM applications a JOIN internships i ON i.internship_id = a.internship_id
       JOIN companies c ON c.company_id = i.company_id
       LEFT JOIN (SELECT application_id, MAX(changed_on) AS last_change
                  FROM application_history GROUP BY application_id) h
         ON h.application_id = a.application_id
       WHERE a.student_id = ? ORDER BY a.applied_on DESC, a.application_id DESC`,
      [user.userId],
    ),
    queryRows<RowDataPacket>(
      `SELECT e.entry_id, e.application_id, i.title, c.company_name, e.week_no, e.summary,
              e.submitted_on, e.grade, e.remarks, i.duration_weeks
       FROM logbook_entries e JOIN applications a ON a.application_id = e.application_id
       JOIN internships i ON i.internship_id = a.internship_id
       JOIN companies c ON c.company_id = i.company_id
       WHERE a.student_id = ? ORDER BY e.submitted_on DESC`,
      [user.userId],
    ),
    queryRows<RowDataPacket>(
      `SELECT d.document_id, d.doc_type, d.reference_no, d.issued_on, i.title, c.company_name
       FROM documents d JOIN applications a ON a.application_id = d.application_id
       JOIN internships i ON i.internship_id = a.internship_id
       JOIN companies c ON c.company_id = i.company_id
       WHERE a.student_id = ? ORDER BY d.issued_on DESC`,
      [user.userId],
    ),
  ]);

  const profile = profiles[0];
  if (!profile) throw new AppError("Your profile could not be found. Please contact the administrator.", 404);
  return {
    user,
    profile: { ...profile, hasResume: Boolean(profile.resume_path), resume_path: undefined },
    internships,
    applications,
    logbooks,
    documents,
  };
}

async function loadAdminData(user: SessionUser) {
  const [companies, internships, applications, logbooks, documents, students] = await Promise.all([
    queryRows<RowDataPacket>(
      "SELECT company_id, company_name, industry, website, contact_email FROM companies ORDER BY company_name",
    ),
    queryRows<RowDataPacket>(
      `SELECT i.internship_id, i.company_id, c.company_name, i.title, i.description, i.stipend,
              i.duration_weeks, i.start_date, i.deadline, i.status,
              (SELECT COUNT(*) FROM applications a WHERE a.internship_id = i.internship_id) AS applicant_count
       FROM internships i JOIN companies c ON c.company_id = i.company_id
       ORDER BY i.internship_id DESC`,
    ),
    queryRows<RowDataPacket>(
      `SELECT a.application_id, a.student_id, u.full_name, u.email, s.phone, s.course, s.skills,
              (s.resume_path IS NOT NULL AND s.resume_path <> '') AS has_resume,
              a.internship_id, i.title, c.company_name, a.applied_on, a.status
       FROM applications a JOIN users u ON u.user_id = a.student_id
       JOIN students s ON s.student_id = a.student_id
       JOIN internships i ON i.internship_id = a.internship_id
       JOIN companies c ON c.company_id = i.company_id
       ORDER BY a.applied_on DESC, a.application_id DESC`,
    ),
    queryRows<RowDataPacket>(
      `SELECT e.entry_id, e.application_id, u.full_name, i.title, c.company_name, e.week_no,
              e.summary, e.submitted_on, e.grade, e.remarks, a.status, i.duration_weeks
       FROM logbook_entries e JOIN applications a ON a.application_id = e.application_id
       JOIN users u ON u.user_id = a.student_id
       JOIN internships i ON i.internship_id = a.internship_id
       JOIN companies c ON c.company_id = i.company_id
       ORDER BY (e.grade IS NULL) DESC, e.submitted_on DESC, e.entry_id DESC`,
    ),
    queryRows<RowDataPacket>(
      `SELECT d.document_id, d.doc_type, d.reference_no, d.issued_on, u.full_name,
              i.title, c.company_name
       FROM documents d JOIN applications a ON a.application_id = d.application_id
       JOIN users u ON u.user_id = a.student_id
       JOIN internships i ON i.internship_id = a.internship_id
       JOIN companies c ON c.company_id = i.company_id
       ORDER BY d.issued_on DESC`,
    ),
    queryRows<RowDataPacket>(
      `SELECT u.user_id, u.full_name, u.email, u.is_active, s.phone, s.course, s.skills,
              (s.resume_path IS NOT NULL AND s.resume_path <> '') AS has_resume,
              (SELECT COUNT(*) FROM applications a WHERE a.student_id = u.user_id) AS application_count
       FROM users u JOIN students s ON s.student_id = u.user_id
       ORDER BY u.created_at DESC`,
    ),
  ]);

  return { user, companies, internships, applications, logbooks, documents, students };
}

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) throw new AppError("Please sign in to continue.", 401);
    return NextResponse.json(
      user.role === "ADMIN" ? await loadAdminData(user) : await loadStudentData(user),
    );
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  let connection;
  let uploadedBlobUrl: string | undefined;
  try {
    const user = await getCurrentUser();
    if (!user) throw new AppError("Please sign in to continue.", 401);
    const body = await readJson(request);
    const action = requireString(body, "action", 40);

    if (action === "save_profile") {
      assertRole(user, "STUDENT");
      const fullName = requireString(body, "full_name", 100);
      const phone = requireString(body, "phone", 15);
      const course = requireString(body, "course", 50);
      const skills = typeof body.skills === "string" ? body.skills.trim() : "";
      if (!isValidName(fullName)) throw new AppError("Please enter a valid full name.");
      if (!isValidPhone(phone)) throw new AppError("Enter a valid 10-digit mobile number.");
      if (!COURSES.includes(course as (typeof COURSES)[number])) {
        throw new AppError("Please choose a course from the list.");
      }
      if (skills.length > 1000) throw new AppError("Skills must be 1000 characters or fewer.");
      connection = await getPool().getConnection();
      await connection.beginTransaction();
      await connection.execute("UPDATE users SET full_name = ? WHERE user_id = ?", [fullName, user.userId]);
      await connection.execute(
        "UPDATE students SET phone = ?, course = ?, skills = ? WHERE student_id = ?",
        [phone, course, skills || null, user.userId],
      );
      await connection.commit();
      connection.release();
      connection = undefined;
      return NextResponse.json({ ok: true });
    }

    if (action === "apply") {
      assertRole(user, "STUDENT");
      const internshipId = requireId(body.internship_id, "internship");
      const [result] = await getPool().execute(
        `INSERT INTO applications (student_id, internship_id)
         SELECT ?, i.internship_id FROM internships i
         WHERE i.internship_id = ? AND i.status = 'OPEN' AND i.deadline >= CURDATE()`,
        [user.userId, internshipId],
      );
      if ((result as { affectedRows: number }).affectedRows === 0) {
        throw new AppError("This internship is no longer open for applications.");
      }
      return NextResponse.json({ ok: true }, { status: 201 });
    }

    if (action === "submit_logbook") {
      assertRole(user, "STUDENT");
      const applicationId = requireId(body.application_id, "internship application");
      const weekNo = parseInteger(body.week_no, "Week", 1, 52);
      const summary = requireString(body, "summary", 2000);
      if (summary.length < 20) throw new AppError("Please describe your week in at least 20 characters.");
      const owned = await queryRows<RowDataPacket>(
        `SELECT a.status, i.duration_weeks,
                DATE_ADD(i.start_date, INTERVAL (? - 1) WEEK) > CURDATE() AS week_is_future
         FROM applications a JOIN internships i ON i.internship_id = a.internship_id
         WHERE a.application_id = ? AND a.student_id = ?`,
        [weekNo, applicationId, user.userId],
      );
      const internship = owned[0];
      if (!internship) throw new AppError("You can only write a logbook for your own internship.", 403);
      if (internship.status !== "SELECTED") {
        throw new AppError("This internship is completed, so its logbook can no longer be changed.");
      }
      if (weekNo > Number(internship.duration_weeks)) {
        throw new AppError(`This internship has weeks 1 to ${internship.duration_weeks}.`);
      }
      if (Boolean(internship.week_is_future)) {
        throw new AppError("This week has not started yet.");
      }

      connection = await getPool().getConnection();
      await connection.beginTransaction();
      const [updated] = await connection.execute(
        `UPDATE logbook_entries SET summary = ?, submitted_on = CURRENT_TIMESTAMP
         WHERE application_id = ? AND week_no = ? AND grade IS NULL`,
        [summary, applicationId, weekNo],
      );
      if ((updated as { affectedRows: number }).affectedRows === 0) {
        const [existing] = await connection.execute(
          "SELECT entry_id FROM logbook_entries WHERE application_id = ? AND week_no = ?",
          [applicationId, weekNo],
        );
        if (Array.isArray(existing) && existing.length > 0) {
          throw new AppError("This entry has already been graded and can no longer be changed.");
        }
        await connection.execute(
          "INSERT INTO logbook_entries (application_id, week_no, summary) VALUES (?, ?, ?)",
          [applicationId, weekNo, summary],
        );
      }
      await connection.commit();
      connection.release();
      connection = undefined;
      return NextResponse.json({ ok: true });
    }

    if (action === "add_company") {
      assertRole(user, "ADMIN");
      const companyName = requireString(body, "company_name", 100);
      const industry = typeof body.industry === "string" ? body.industry.trim() : "";
      const website = typeof body.website === "string" ? body.website.trim() : "";
      const contactEmail = typeof body.contact_email === "string" ? body.contact_email.trim() : "";
      if (companyName.length < 2) throw new AppError("Company name must be at least 2 characters.");
      if (industry.length > 50 || website.length > 100) throw new AppError("Company details are too long.");
      if (contactEmail && !isValidEmail(contactEmail)) throw new AppError("Please enter a valid contact email.");
      await getPool().execute(
        "INSERT INTO companies (company_name, industry, website, contact_email) VALUES (?, ?, ?, ?)",
        [companyName, industry || null, website || null, contactEmail || null],
      );
      return NextResponse.json({ ok: true }, { status: 201 });
    }

    if (action === "delete_company") {
      assertRole(user, "ADMIN");
      const companyId = requireId(body.company_id, "company");
      await getPool().execute("DELETE FROM companies WHERE company_id = ?", [companyId]);
      return NextResponse.json({ ok: true });
    }

    if (action === "add_internship") {
      assertRole(user, "ADMIN");
      const companyId = requireId(body.company_id, "company");
      const title = requireString(body, "title", 100);
      const description = typeof body.description === "string" ? body.description.trim() : "";
      const stipend = Number(body.stipend);
      const duration = parseInteger(body.duration_weeks, "Duration", 1, 52);
      const startDate = body.start_date;
      const deadline = body.deadline;
      if (title.length < 3) throw new AppError("Title must be at least 3 characters.");
      if (description.length > 2000) throw new AppError("Description must be 2000 characters or fewer.");
      if (!Number.isFinite(stipend) || stipend < 0 || stipend > 9999999.99) {
        throw new AppError("Enter a valid stipend (0 or more).");
      }
      if (!isDate(startDate) || !isDate(deadline)) throw new AppError("Please choose valid dates.");
      if (deadline < new Date().toISOString().slice(0, 10)) throw new AppError("The deadline cannot be in the past.");
      if (startDate < deadline) throw new AppError("The internship cannot start before the application deadline.");
      await getPool().execute(
        `INSERT INTO internships
         (company_id, title, description, stipend, duration_weeks, start_date, deadline, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'OPEN')`,
        [companyId, title, description || null, stipend, duration, startDate, deadline],
      );
      return NextResponse.json({ ok: true }, { status: 201 });
    }

    if (action === "set_internship_status") {
      assertRole(user, "ADMIN");
      const internshipId = requireId(body.internship_id, "internship");
      if (body.status !== "OPEN" && body.status !== "CLOSED") {
        throw new AppError("Choose a valid internship status.");
      }
      await getPool().execute("UPDATE internships SET status = ? WHERE internship_id = ?", [
        body.status,
        internshipId,
      ]);
      return NextResponse.json({ ok: true });
    }

    if (action === "change_application_status") {
      assertRole(user, "ADMIN");
      const applicationId = requireId(body.application_id, "application");
      if (!APPLICATION_STATUSES.includes(body.status as ApplicationStatus)) {
        throw new AppError("Choose a valid application status.");
      }
      const next = body.status as ApplicationStatus;
      connection = await getPool().getConnection();
      await connection.beginTransaction();
      const [rows] = await connection.execute(
        "SELECT status FROM applications WHERE application_id = ? FOR UPDATE",
        [applicationId],
      );
      const current = Array.isArray(rows) && rows.length
        ? (rows[0] as { status: ApplicationStatus }).status
        : undefined;
      const allowed: Record<ApplicationStatus, ApplicationStatus[]> = {
        APPLIED: ["SHORTLISTED", "REJECTED"],
        SHORTLISTED: ["SELECTED", "REJECTED"],
        SELECTED: ["REJECTED"],
        REJECTED: [],
        COMPLETED: [],
      };
      if (!current) throw new AppError("Application not found.", 404);
      if (!allowed[current].includes(next)) {
        throw new AppError(`The application is ${current} and cannot be changed to ${next}.`);
      }
      await connection.execute("UPDATE applications SET status = ? WHERE application_id = ?", [
        next,
        applicationId,
      ]);
      await connection.execute(
        "INSERT INTO application_history (application_id, status) VALUES (?, ?)",
        [applicationId, next],
      );
      await connection.commit();
      connection.release();
      connection = undefined;
      return NextResponse.json({ ok: true });
    }

    if (action === "grade_logbook") {
      assertRole(user, "ADMIN");
      const entryId = requireId(body.entry_id, "logbook entry");
      const grade = parseInteger(body.grade, "Grade", 0, 10);
      const remarks = typeof body.remarks === "string" ? body.remarks.trim() : "";
      if (remarks.length > 500) throw new AppError("Remarks must be 500 characters or fewer.");
      const [result] = await getPool().execute(
        `UPDATE logbook_entries e JOIN applications a ON a.application_id = e.application_id
         SET e.grade = ?, e.remarks = ?, e.graded_by = ?, e.graded_on = CURRENT_TIMESTAMP
         WHERE e.entry_id = ? AND e.grade IS NULL AND a.status = 'SELECTED'`,
        [grade, remarks || null, user.userId, entryId],
      );
      if ((result as { affectedRows: number }).affectedRows === 0) {
        throw new AppError("This entry can no longer be graded.");
      }
      return NextResponse.json({ ok: true });
    }

    if (action === "complete_internship") {
      assertRole(user, "ADMIN");
      const applicationId = requireId(body.application_id, "application");
      connection = await getPool().getConnection();
      await connection.beginTransaction();
      const [rows] = await connection.execute(
        `SELECT a.status, i.duration_weeks,
                (SELECT COUNT(*) FROM logbook_entries e
                 WHERE e.application_id = a.application_id AND e.grade IS NOT NULL) AS graded_weeks
         FROM applications a JOIN internships i ON i.internship_id = a.internship_id
         WHERE a.application_id = ? FOR UPDATE`,
        [applicationId],
      );
      const record = Array.isArray(rows) && rows.length
        ? (rows[0] as { status: string; duration_weeks: number; graded_weeks: number })
        : undefined;
      if (!record) throw new AppError("Application not found.", 404);
      if (record.status !== "SELECTED") throw new AppError("Only a selected internship can be completed.");
      if (Number(record.graded_weeks) < Number(record.duration_weeks)) {
        throw new AppError("Every week must be submitted and graded before completion.");
      }
      await connection.execute("UPDATE applications SET status = 'COMPLETED' WHERE application_id = ?", [
        applicationId,
      ]);
      await connection.execute(
        "INSERT INTO application_history (application_id, status) VALUES (?, 'COMPLETED')",
        [applicationId],
      );
      await connection.commit();
      connection.release();
      connection = undefined;
      return NextResponse.json({ ok: true });
    }

    if (action === "issue_document") {
      assertRole(user, "ADMIN");
      const applicationId = requireId(body.application_id, "application");
      if (body.doc_type !== "OFFER_LETTER" && body.doc_type !== "COMPLETION_CERTIFICATE") {
        throw new AppError("Choose a valid document type.");
      }
      const docType = body.doc_type;
      const source = await queryRows<RowDataPacket>(
        `SELECT a.status, u.full_name, u.email, s.course, i.title, i.stipend,
               i.duration_weeks, DATE_FORMAT(i.start_date, '%d %b %Y') AS start_date, c.company_name
         FROM applications a JOIN users u ON u.user_id = a.student_id
         JOIN students s ON s.student_id = a.student_id
         JOIN internships i ON i.internship_id = a.internship_id
         JOIN companies c ON c.company_id = i.company_id
         WHERE a.application_id = ?`,
        [applicationId],
      );
      const student = source[0];
      if (!student) throw new AppError("Application not found.", 404);
      if (docType === "OFFER_LETTER" && !["SELECTED", "COMPLETED"].includes(String(student.status))) {
        throw new AppError("An offer letter can only be issued to a selected student.");
      }
      if (docType === "COMPLETION_CERTIFICATE" && student.status !== "COMPLETED") {
        throw new AppError("A completion certificate can only be issued after the internship is completed.");
      }
      const existing = await queryRows<RowDataPacket>(
        "SELECT reference_no FROM documents WHERE application_id = ? AND doc_type = ?",
        [applicationId, docType],
      );
      if (existing.length) {
        throw new AppError(`This document has already been issued (${existing[0].reference_no}).`, 409);
      }

      const year = new Date().getFullYear();
      const prefix = docType === "OFFER_LETTER" ? "OFFER" : "CERT";
      const reference = `${prefix}-${year}-${String(applicationId).padStart(5, "0")}`;
      const pdf = await PDFDocument.create();
      const page = pdf.addPage([612, 792]);
      const font = await pdf.embedFont(StandardFonts.Helvetica);
      const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
      page.drawText("INTERNSHIP MANAGEMENT PORTAL", {
        x: 54, y: 724, size: 15, font: bold, color: rgb(0.12, 0.35, 0.66),
      });
      page.drawText(docType === "OFFER_LETTER" ? "Internship Offer Letter" : "Certificate of Completion", {
        x: 54, y: 665, size: 24, font: bold, color: rgb(0.12, 0.16, 0.22),
      });
      const details = [
        `Reference: ${reference}`,
        `Date: ${new Date().toLocaleDateString("en-IN")}`,
        "",
        `This document is issued to ${student.full_name}.`,
        `Internship: ${student.title}`,
        `Organization: ${student.company_name}`,
        `Course: ${student.course || "Not specified"}`,
        `Duration: ${student.duration_weeks} weeks`,
        `Start date: ${student.start_date}`,
      ];
      let y = 610;
      for (const line of details) {
        page.drawText(line, { x: 54, y, size: 12, font, color: rgb(0.2, 0.24, 0.3) });
        y -= line ? 28 : 18;
      }
      const bytes = await pdf.save();
      const pathname = `documents/${applicationId}/${randomUUID()}.pdf`;
      const blob = await put(pathname, Buffer.from(bytes), {
        access: "private",
        contentType: "application/pdf",
        addRandomSuffix: false,
      });
      uploadedBlobUrl = blob.url;
      await getPool().execute(
        `INSERT INTO documents (application_id, doc_type, reference_no, file_path, issued_by)
         VALUES (?, ?, ?, ?, ?)`,
        [applicationId, docType, reference, blob.pathname, user.userId],
      );
      uploadedBlobUrl = undefined;
      return NextResponse.json({ ok: true, reference }, { status: 201 });
    }

    if (action === "delete_document") {
      assertRole(user, "ADMIN");
      const documentId = requireId(body.document_id, "document");
      const docs = await queryRows<RowDataPacket>(
        "SELECT file_path FROM documents WHERE document_id = ?",
        [documentId],
      );
      if (!docs.length) throw new AppError("Document not found.", 404);
      await getPool().execute("DELETE FROM documents WHERE document_id = ?", [documentId]);
      await del(String(docs[0].file_path));
      return NextResponse.json({ ok: true });
    }

    throw new AppError("This action is not supported.");
  } catch (error) {
    if (connection) {
      await connection.rollback();
      connection.release();
    }
    if (uploadedBlobUrl) {
      await del(uploadedBlobUrl).catch((cleanupError) => {
        console.error("Could not remove an unrecorded private file", cleanupError);
      });
    }
    return jsonError(error);
  }
}
