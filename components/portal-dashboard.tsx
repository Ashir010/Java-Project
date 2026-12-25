"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";

type Role = "ADMIN" | "STUDENT";
type User = { userId: number; fullName: string; email: string; role: Role };
type Company = {
  company_id: number; company_name: string; industry: string | null;
  website: string | null; contact_email: string | null;
};
type Internship = {
  internship_id: number; company_id?: number; company_name: string; title: string;
  description: string | null; industry?: string | null; stipend: number | string; duration_weeks: number;
  start_date: string; deadline: string; status?: "OPEN" | "CLOSED"; applied?: number | boolean;
  applicant_count?: number;
};
type Application = {
  application_id: number; student_id?: number; full_name?: string; email?: string;
  phone?: string; course?: string; skills?: string; has_resume?: number | boolean;
  internship_id: number; title: string; company_name: string; applied_on: string;
  duration_weeks?: number; start_date?: string;
  status: "APPLIED" | "SHORTLISTED" | "SELECTED" | "REJECTED" | "COMPLETED";
};
type Logbook = {
  entry_id: number; application_id: number; full_name?: string; title: string;
  company_name: string; week_no: number; summary: string; submitted_on: string;
  grade: number | null; remarks: string | null; duration_weeks: number; status?: string;
};
type DocumentRecord = {
  document_id: number; doc_type: string; reference_no: string; issued_on: string;
  full_name?: string; title: string; company_name: string;
};
type Student = {
  user_id: number; full_name: string; email: string; is_active: number;
  phone: string | null; course: string | null; skills: string | null;
  has_resume: number; application_count: number;
};
type Profile = {
  user_id: number;
  full_name: string; email: string; phone: string; course: string; skills: string | null;
  hasResume: boolean;
};
type PortalData = {
  user: User; profile?: Profile; internships: Internship[]; applications: Application[];
  logbooks: Logbook[]; documents: DocumentRecord[]; companies?: Company[]; students?: Student[];
};
type PageKey =
  | "overview" | "profile" | "browse" | "applications" | "logbook" | "documents"
  | "companies" | "internships" | "students" | "review" | "logbook-review";

const STUDENT_NAV: { key: PageKey; label: string }[] = [
  { key: "overview", label: "Overview" },
  { key: "profile", label: "My profile" },
  { key: "browse", label: "Browse internships" },
  { key: "applications", label: "My applications" },
  { key: "logbook", label: "Weekly logbook" },
  { key: "documents", label: "My documents" },
];
const ADMIN_NAV: { key: PageKey; label: string }[] = [
  { key: "overview", label: "Overview" },
  { key: "students", label: "Students" },
  { key: "companies", label: "Companies" },
  { key: "internships", label: "Internships" },
  { key: "review", label: "Applications" },
  { key: "logbook-review", label: "Logbook review" },
  { key: "documents", label: "Documents" },
];
const STATUS_OPTIONS: Record<Application["status"], Application["status"][]> = {
  APPLIED: ["SHORTLISTED", "REJECTED"],
  SHORTLISTED: ["SELECTED", "REJECTED"],
  SELECTED: ["REJECTED"],
  REJECTED: [],
  COMPLETED: [],
};

function dateLabel(value: string | null | undefined): string {
  if (!value) return "Not available";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value).slice(0, 10)
    : new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

function money(value: number | string): string {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(value));
}

function Status({ value }: { value: string }) {
  return <span className={`status status-${value.toLowerCase()}`}>{value.replaceAll("_", " ")}</span>;
}

function Empty({ children }: { children: ReactNode }) {
  return <div className="empty-state"><strong>Nothing here yet</strong><span>{children}</span></div>;
}

export function PortalDashboard({ initialUser }: { initialUser: User }) {
  const [data, setData] = useState<PortalData | null>(null);
  const [page, setPage] = useState<PageKey>("overview");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const nav = initialUser.role === "ADMIN" ? ADMIN_NAV : STUDENT_NAV;

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/portal", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to load portal data.");
      setData(result as PortalData);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to load portal data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const act = useCallback(async (action: string, values: Record<string, unknown> = {}) => {
    setError("");
    setNotice("");
    const response = await fetch("/api/portal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...values }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "The change could not be saved.");
    setNotice("Changes saved.");
    await refresh();
  }, [refresh]);

  async function submit(event: FormEvent<HTMLFormElement>, action: string) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form).entries());
    try {
      await act(action, values);
      form.reset();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The change could not be saved.");
    }
  }

  async function uploadResume(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/resume", { method: "POST", body: new FormData(form) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Resume upload failed.");
      setNotice("Resume uploaded.");
      form.reset();
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Resume upload failed.");
    }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.assign(user.role === "ADMIN" ? "/admin/login" : "/login");
  }

  const user = data?.user ?? initialUser;
  const pageTitle = nav.find((item) => item.key === page)?.label ?? "Overview";
  const stats = useMemo(() => ({
    applications: data?.applications.length ?? 0,
    openRoles: data?.internships.length ?? 0,
    selected: data?.applications.filter((item) => item.status === "SELECTED").length ?? 0,
  }), [data]);

  function run(action: string, values: Record<string, unknown>, confirmation?: string) {
    if (confirmation && !window.confirm(confirmation)) return;
    void act(action, values).catch((reason: unknown) => {
      setError(reason instanceof Error ? reason.message : "The change could not be saved.");
    });
  }

  return (
    <div className={`portal-shell${(page === "browse" || page === "logbook" || page === "documents") && user.role === "STUDENT" ? " portal-shell-legacy" : ""}`}>
      <aside className="sidebar">
        <a className="wordmark sidebar-brand" href={user.role === "ADMIN" ? "/admin/dashboard" : "/dashboard"}>
          <span className="brand-mark">IP</span>
          <span>Internship Portal</span>
        </a>
        <div className="nav-caption">WORKSPACE</div>
        <nav className="side-nav" aria-label="Main navigation">
          {nav.map((item) => (
            <button
              className={page === item.key ? "nav-link nav-link-active" : "nav-link"}
              key={item.key}
              onClick={() => { setPage(item.key); setError(""); setNotice(""); }}
            >
              <span className="nav-glyph" aria-hidden="true">{item.label.slice(0, 1)}</span>
              {item.label}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <span className="user-avatar">{user.fullName.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()}</span>
          <span className="sidebar-user">
            <strong>{user.fullName}</strong>
            <small>{user.role === "ADMIN" ? "Administrator" : "Student"}</small>
          </span>
          <button className="logout-button" onClick={logout} aria-label="Sign out" title="Sign out">↗</button>
        </div>
      </aside>

      <main className="portal-main">
        <header className="topbar">
          <div>
            <p className="topbar-kicker">{user.role === "ADMIN" ? "ADMINISTRATION" : "STUDENT WORKSPACE"}</p>
            <h1>{pageTitle}</h1>
          </div>
          <div className="topbar-user">
            <span className="user-avatar user-avatar-small">{user.fullName.slice(0, 1).toUpperCase()}</span>
            <span>{user.fullName}</span>
          </div>
        </header>

        <section className="content-area">
          {error && <div className="alert alert-error" role="alert">{error}</div>}
          {notice && <div className="alert alert-success" role="status">{notice}</div>}
          {loading && !data ? (
            <div className="loading-layout" aria-label="Loading portal">
              <div className="skeleton skeleton-heading" />
              <div className="skeleton-grid"><div className="skeleton" /><div className="skeleton" /><div className="skeleton" /></div>
              <div className="skeleton skeleton-table" />
            </div>
          ) : !data ? (
            <div className="error-panel"><h2>Portal data is unavailable</h2><p>{error}</p><button className="button button-primary" onClick={() => void refresh()}>Try again</button></div>
          ) : (
            <>
              {page === "overview" && user.role === "STUDENT" && (
                <StudentOverview data={data} stats={stats} setPage={setPage} />
              )}
              {page === "overview" && user.role === "ADMIN" && <AdminOverview data={data} setPage={setPage} />}
              {page === "profile" && data.profile && (
                <ProfilePage profile={data.profile} onSubmit={(event) => void submit(event, "save_profile")} onUpload={uploadResume} />
              )}
              {page === "browse" && <BrowsePage internships={data.internships} onApply={(id) => run("apply", { internship_id: id }, "Apply for this internship?")} onRefresh={() => void refresh()} />}
              {page === "applications" && <ApplicationsPage applications={data.applications} />}
              {page === "logbook" && <StudentLogbookPage applications={data.applications} logbooks={data.logbooks} onSubmit={(event) => void submit(event, "submit_logbook")} onRefresh={() => void refresh()} onBrowse={() => setPage("browse")} />}
              {page === "documents" && (
                <DocumentsPage
                  documents={data.documents}
                  admin={user.role === "ADMIN"}
                  onDelete={(id) => run("delete_document", { document_id: id }, "Delete this issued document?")}
                  onRefresh={() => void refresh()}
                />
              )}
              {page === "companies" && user.role === "ADMIN" && (
                <CompaniesPage companies={data.companies ?? []} onSubmit={(event) => void submit(event, "add_company")} onDelete={(id) => run("delete_company", { company_id: id }, "Delete this company? Companies with internships cannot be deleted.")}
                />
              )}
              {page === "internships" && user.role === "ADMIN" && (
                <InternshipsPage
                  companies={data.companies ?? []}
                  internships={data.internships}
                  onSubmit={(event) => void submit(event, "add_internship")}
                  onToggle={(item) => run("set_internship_status", { internship_id: item.internship_id, status: item.status === "OPEN" ? "CLOSED" : "OPEN" })}
                />
              )}
              {page === "students" && user.role === "ADMIN" && <StudentsPage students={data.students ?? []} />}
              {page === "review" && user.role === "ADMIN" && (
                <ReviewPage
                  applications={data.applications}
                  onStatus={(id, status) => run("change_application_status", { application_id: id, status })}
                  onIssue={(id, docType) => run("issue_document", { application_id: id, doc_type: docType }, "Generate this document?")}
                />
              )}
              {page === "logbook-review" && user.role === "ADMIN" && (
                <LogbookReviewPage
                  applications={data.applications}
                  logbooks={data.logbooks}
                  onGrade={(event) => void submit(event, "grade_logbook")}
                  onComplete={(id) => run("complete_internship", { application_id: id }, "Mark this internship as completed?")}
                />
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
}

function SectionHeading({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return <div className="section-heading"><div><h2>{title}</h2>{text && <p>{text}</p>}</div>{action}</div>;
}

function StudentOverview({ data, stats, setPage }: { data: PortalData; stats: { applications: number; openRoles: number; selected: number }; setPage: (page: PageKey) => void }) {
  return (
    <>
      <div className="welcome-row">
        <div><p className="eyebrow">YOUR NEXT STEP STARTS HERE</p><h2>Good to see you, {data.profile?.full_name.split(" ")[0]}.</h2><p>Keep your profile current and follow each application from submission to completion.</p></div>
        <button className="button button-primary" onClick={() => setPage("browse")}>Explore internships</button>
      </div>
      <div className="stats-grid">
        <Stat label="Applications" value={stats.applications} detail="Submitted by you" />
        <Stat label="Open internships" value={stats.openRoles} detail="Accepting applications" />
        <Stat label="Selected" value={stats.selected} detail="Internships in progress" />
      </div>
      <div className="dashboard-columns">
        <section className="surface-panel">
          <SectionHeading title="Recent applications" text="The latest updates from your applications." action={<button className="text-button" onClick={() => setPage("applications")}>View all</button>} />
          {data.applications.length ? <ApplicationList applications={data.applications.slice(0, 5)} /> : <Empty>Apply to an open internship to see its progress here.</Empty>}
        </section>
        <section className="surface-panel profile-reminder">
          <p className="eyebrow">PROFILE</p><h2>Make a strong first impression.</h2>
          <p>Add your skills and resume so administrators can review your application details.</p>
          <button className="button button-secondary" onClick={() => setPage("profile")}>Update profile</button>
        </section>
      </div>
    </>
  );
}

function AdminOverview({ data, setPage }: { data: PortalData; setPage: (page: PageKey) => void }) {
  const pending = data.applications.filter((application) => application.status === "APPLIED").length;
  const awaitingGrade = data.logbooks.filter((entry) => entry.grade === null).length;
  return (
    <>
      <div className="welcome-row">
        <div><p className="eyebrow">PORTAL SUMMARY</p><h2>Keep the internship cycle moving.</h2><p>Review applications, maintain listings, and follow student progress.</p></div>
        <button className="button button-primary" onClick={() => setPage("review")}>Review applications</button>
      </div>
      <div className="stats-grid">
        <Stat label="Students" value={data.students?.length ?? 0} detail="Registered accounts" />
        <Stat label="Applications to review" value={pending} detail="Awaiting an initial decision" />
        <Stat label="Logbooks to grade" value={awaitingGrade} detail="Submitted weekly entries" />
        <Stat label="Open internships" value={data.internships.filter((item) => item.status === "OPEN").length} detail="Currently listed" />
      </div>
      <section className="surface-panel">
        <SectionHeading title="Latest applications" text="New submissions appear at the top." action={<button className="text-button" onClick={() => setPage("review")}>Open applications</button>} />
        {data.applications.length ? <ApplicationList applications={data.applications.slice(0, 6)} admin /> : <Empty>Applications will appear here when students apply.</Empty>}
      </section>
    </>
  );
}

function Stat({ label, value, detail }: { label: string; value: number; detail: string }) {
  return <div className="stat-panel"><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>;
}

function ApplicationList({ applications, admin = false }: { applications: Application[]; admin?: boolean }) {
  return <div className="application-list">{applications.map((application) => (
    <div className="application-row" key={application.application_id}>
      <div className="company-monogram">{application.company_name.slice(0, 1).toUpperCase()}</div>
      <div className="application-copy"><strong>{application.title}</strong><span>{admin ? `${application.full_name} at ${application.company_name}` : application.company_name}</span></div>
      <div className="application-meta"><Status value={application.status} /><small>{dateLabel(application.applied_on)}</small></div>
    </div>
  ))}</div>;
}

function ProfilePage({ profile, onSubmit, onUpload }: { profile: Profile; onSubmit: (event: FormEvent<HTMLFormElement>) => void; onUpload: (event: FormEvent<HTMLFormElement>) => void }) {
  return (
    <div className="page-narrow">
      <section className="surface-panel">
        <SectionHeading title="Personal details" text="Keep your contact details and course information accurate." />
        <form key={`${profile.full_name}-${profile.phone}-${profile.skills}`} className="form-grid" onSubmit={onSubmit}>
          <label>Full name<input name="full_name" defaultValue={profile.full_name} maxLength={100} required /></label>
          <label>Email<input value={profile.email} disabled /></label>
          <label>Phone<input name="phone" defaultValue={profile.phone} maxLength={15} required /></label>
          <label>Course<select name="course" defaultValue={profile.course} required>
            <option>B.Tech CSE</option><option>B.Tech IT</option><option>B.Tech ECE</option><option>B.Tech (Other)</option><option>BCA</option><option>MCA</option><option>B.Sc (CS/IT)</option><option>M.Tech</option><option>Other</option>
          </select></label>
          <label className="span-two">Skills<textarea name="skills" defaultValue={profile.skills ?? ""} rows={4} maxLength={1000} placeholder="For example: Java, SQL, communication" /></label>
          <div className="form-actions span-two"><button className="button button-primary" type="submit">Save profile</button></div>
        </form>
      </section>
      <section className="surface-panel">
        <SectionHeading title="Resume" text={profile.hasResume ? "A resume is already attached to your profile." : "Upload a PDF or DOCX file, up to 5 MB."} />
        <form className="upload-row" onSubmit={onUpload}>
          <input name="file" type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" required />
          <button className="button button-secondary" type="submit">Upload resume</button>
          {profile.hasResume && <a className="text-button" href={`/api/file?type=resume&studentId=${profile.user_id}`}>Download current resume</a>}
        </form>
      </section>
    </div>
  );
}

function BrowsePage({ internships, onApply, onRefresh }: { internships: Internship[]; onApply: (id: number) => void; onRefresh: () => void }) {
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [companyAscending, setCompanyAscending] = useState(true);

  const filtered = useMemo(() => {
    const search = query.trim().toLocaleLowerCase();
    return internships
      .filter((item) => !search || [item.title, item.company_name, item.industry, item.description].some((value) => value?.toLocaleLowerCase().includes(search)))
      .sort((a, b) => companyAscending ? a.company_name.localeCompare(b.company_name) : b.company_name.localeCompare(a.company_name));
  }, [internships, query, companyAscending]);

  const selected = internships.find((item) => item.internship_id === selectedId) ?? null;

  return (
    <section className="browse-workspace" aria-label="Browse internships">
      <input
        className="browse-search"
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search..."
        aria-label="Search internships"
      />
      <div className="browse-table-frame">
        <div className="table-scroll browse-table-scroll">
          <table className="browse-table">
            <thead><tr><th>Title</th><th><button className="sort-column" onClick={() => setCompanyAscending((value) => !value)}>Company <span aria-hidden="true">⌄</span></button></th><th>Stipend (INR)</th><th>Duration</th><th>Deadline</th><th>Status</th></tr></thead>
            <tbody>{filtered.map((item) => <tr key={item.internship_id} className={item.internship_id === selectedId ? "browse-row-selected" : ""} onClick={() => setSelectedId(item.internship_id)} aria-selected={item.internship_id === selectedId}>
              <td>{item.title}</td><td>{item.company_name}</td><td>{Number(item.stipend).toLocaleString("en-IN")}</td><td>{item.duration_weeks} weeks</td><td>{dateLabel(item.deadline)}</td><td>{item.applied ? "Applied" : item.status === "CLOSED" ? "Closed" : "Open"}</td>
            </tr>)}</tbody>
          </table>
        </div>
      </div>
      <footer className="browse-actions">
        <div><button className="browse-action" onClick={() => selected && setDetailsOpen(true)} disabled={!selected}>View Details</button><button className="browse-action" onClick={() => selected && onApply(selected.internship_id)} disabled={!selected || Boolean(selected?.applied) || selected?.status === "CLOSED"}>Apply</button><button className="browse-action" onClick={onRefresh}>Refresh</button></div>
        <span>{filtered.length} record{filtered.length === 1 ? "" : "s"}</span>
      </footer>
      {detailsOpen && selected && <div className="browse-dialog-backdrop" role="presentation" onMouseDown={() => setDetailsOpen(false)}><section className="browse-dialog" role="dialog" aria-modal="true" aria-labelledby="internship-details-title" onMouseDown={(event) => event.stopPropagation()}>
        <div><h2 id="internship-details-title">{selected.title}</h2><p>{selected.company_name}</p></div><button className="browse-dialog-close" onClick={() => setDetailsOpen(false)} aria-label="Close details">×</button>
        <dl><div><dt>Stipend</dt><dd>{money(selected.stipend)}</dd></div><div><dt>Duration</dt><dd>{selected.duration_weeks} weeks</dd></div><div><dt>Deadline</dt><dd>{dateLabel(selected.deadline)}</dd></div></dl>
        <p className="browse-dialog-description">{selected.description || "Details will be shared by the company."}</p>
      </section></div>}
    </section>
  );
}

function ApplicationsPage({ applications }: { applications: Application[] }) {
  return <section className="surface-panel"><SectionHeading title="Your applications" text="Track each application and its latest status." />
    {applications.length ? <ApplicationList applications={applications} /> : <Empty>Your applications will appear here after you apply.</Empty>}
  </section>;
}

function LegacyStudentLogbookPage({ applications, logbooks, onSubmit }: { applications: Application[]; logbooks: Logbook[]; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  const active = applications.filter((application) => application.status === "SELECTED");
  return (
    <div className="dashboard-columns logbook-layout">
      <section className="surface-panel">
        <SectionHeading title="Submit a weekly update" text="Entries need at least 20 characters. Graded entries are locked." />
        {active.length ? <form className="form-stack" onSubmit={onSubmit}>
          <label>Internship<select name="application_id" required defaultValue=""><option value="" disabled>Select an internship</option>{active.map((item) => <option key={item.application_id} value={item.application_id}>{item.title} at {item.company_name}</option>)}</select></label>
          <label>Week number<input name="week_no" type="number" min={1} max={52} required /></label>
          <label>What did you work on?<textarea name="summary" rows={6} minLength={20} maxLength={2000} required /></label>
          <button className="button button-primary" type="submit">Submit update</button>
        </form> : <Empty>Your logbook becomes available after an application is selected.</Empty>}
      </section>
      <section className="surface-panel"><SectionHeading title="Previous updates" text="Grades and feedback appear after review." />
        {logbooks.length ? <div className="entry-list">{logbooks.map((entry) => <article className="entry-row" key={entry.entry_id}><div className="entry-top"><strong>Week {entry.week_no}: {entry.title}</strong>{entry.grade === null ? <Status value="SUBMITTED" /> : <Status value="GRADED" />}</div><p>{entry.summary}</p>{entry.grade !== null && <small>Grade {entry.grade}/10{entry.remarks ? ` · ${entry.remarks}` : ""}</small>}</article>)}</div> : <Empty>Submitted logbook entries will appear here.</Empty>}
      </section>
    </div>
  );
}

function weekDates(startDate: string | undefined, weekNo: number): string {
  if (!startDate) return "Not available";
  const start = new Date(`${String(startDate).slice(0, 10)}T12:00:00`);
  if (Number.isNaN(start.getTime())) return "Not available";
  start.setDate(start.getDate() + (weekNo - 1) * 7);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  const formatter = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });
  return `${formatter.format(start)} – ${formatter.format(end)}`;
}

function StudentLogbookPage({ applications, logbooks, onSubmit, onRefresh, onBrowse }: { applications: Application[]; logbooks: Logbook[]; onSubmit: (event: FormEvent<HTMLFormElement>) => void; onRefresh: () => void; onBrowse: () => void }) {
  const active = applications.filter((application) => application.status === "SELECTED");
  const [query, setQuery] = useState("");
  const [applicationId, setApplicationId] = useState("");
  const [selectedWeek, setSelectedWeek] = useState<number | null>(null);
  const selected = active.find((item) => item.application_id === Number(applicationId));
  const selectedEntries = logbooks.filter((entry) => entry.application_id === selected?.application_id);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const rows = selected ? Array.from({ length: selected.duration_weeks ?? 0 }, (_, index) => {
    const weekNo = index + 1;
    const entry = selectedEntries.find((item) => item.week_no === weekNo);
    const starts = selected.start_date ? new Date(`${String(selected.start_date).slice(0, 10)}T12:00:00`) : null;
    if (starts) starts.setDate(starts.getDate() + index * 7);
    const state = entry ? (entry.grade === null ? "Submitted" : "Graded") : starts && starts > today ? "Upcoming" : "Ready";
    return { weekNo, entry, state, dates: weekDates(selected.start_date, weekNo) };
  }).filter((row) => !query.trim() || `${row.weekNo} ${row.dates} ${row.state} ${row.entry?.remarks ?? ""}`.toLowerCase().includes(query.trim().toLowerCase())) : [];
  const selectedRow = rows.find((row) => row.weekNo === selectedWeek);
  const entryIsLocked = selectedRow?.entry?.grade !== null && selectedRow?.entry?.grade !== undefined;

  return <section className="logbook-workspace" aria-label="Weekly logbook">
    <div className="logbook-controls"><input className="logbook-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search..." aria-label="Search logbook" />
      <select className="logbook-internship-select" value={applicationId} onChange={(event) => { setApplicationId(event.target.value); setSelectedWeek(null); }} aria-label="Select internship"><option value="">Select an internship</option>{active.map((item) => <option key={item.application_id} value={item.application_id}>{item.title} — {item.company_name}</option>)}</select>
    </div>
    <div className="logbook-table-frame"><div className="table-scroll logbook-table-scroll"><table className="logbook-table"><thead><tr><th>Week</th><th>Dates</th><th>Status</th><th>Grade</th><th>Remarks</th></tr></thead><tbody>{rows.map((row) => <tr key={row.weekNo} className={selectedWeek === row.weekNo ? "logbook-row-selected" : ""} onClick={() => setSelectedWeek(row.weekNo)}><td>Week {row.weekNo}</td><td>{row.dates}</td><td>{row.state}</td><td>{row.entry?.grade ?? ""}</td><td>{row.entry?.remarks ?? ""}</td></tr>)}</tbody></table>{!selected && <div className="logbook-empty-state"><strong>{active.length ? "Choose a selected internship above" : "Your weekly logbook will appear here"}</strong><span>{active.length ? "Select an internship to view its scheduled weeks and entries." : "Apply for an internship first. Once an administrator selects your application, its weeks become available here."}</span>{!active.length && <button className="logbook-empty-action" type="button" onClick={onBrowse}>Browse Internships</button>}</div>}</div></div>
    <p className="logbook-selection-message">{selected ? selectedWeek ? `Week ${selectedWeek} selected for ${selected.title}.` : "Select a week to write or update your entry." : "You have no selected internships yet."}</p>
    <form className="logbook-entry-form" onSubmit={onSubmit}><input type="hidden" name="application_id" value={applicationId} /><input type="hidden" name="week_no" value={selectedWeek ?? ""} />
      <textarea name="summary" key={`${applicationId}-${selectedWeek}-${selectedRow?.entry?.entry_id ?? "new"}`} defaultValue={selectedRow?.entry?.summary} disabled={!selectedRow || entryIsLocked} minLength={20} maxLength={2000} required aria-label="Weekly logbook entry" placeholder={selectedRow ? "Describe what you worked on this week..." : "Select an internship and week to add an entry."} />
      <p>The logbook opens after the admin marks your application as Selected.</p>
      <div className="logbook-actions"><button className="logbook-action" type="submit" disabled={!selectedRow || entryIsLocked}>Submit Entry</button><button className="logbook-action" type="button" onClick={onRefresh}>Refresh</button><span>{rows.length} record{rows.length === 1 ? "" : "s"}</span></div>
    </form>
  </section>;
}

function DocumentsPage({ documents, admin, onDelete, onRefresh }: { documents: DocumentRecord[]; admin: boolean; onDelete: (id: number) => void; onRefresh: () => void }) {
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    return documents.filter((doc) => !search || [doc.doc_type, doc.title, doc.company_name, doc.reference_no].some((value) => value.toLowerCase().includes(search)));
  }, [documents, query]);
  const selected = documents.find((doc) => doc.document_id === selectedId) ?? null;

  if (!admin) return <section className="documents-workspace" aria-label="My documents">
    <input className="documents-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search..." aria-label="Search documents" />
    <div className="documents-table-frame"><div className="table-scroll documents-table-scroll"><table className="documents-table"><thead><tr><th>Document</th><th>Internship</th><th>Company</th><th>Reference</th><th>Issued on</th></tr></thead><tbody>{filtered.map((doc) => <tr key={doc.document_id} className={doc.document_id === selectedId ? "documents-row-selected" : ""} onClick={() => setSelectedId(doc.document_id)}><td>{doc.doc_type === "OFFER_LETTER" ? "Offer Letter" : "Completion Certificate"}</td><td>{doc.title}</td><td>{doc.company_name}</td><td>{doc.reference_no}</td><td>{dateLabel(doc.issued_on)}</td></tr>)}</tbody></table>{!filtered.length && <div className="documents-empty-state"><strong>{documents.length ? "No matching documents" : "No documents have been issued yet"}</strong><span>{documents.length ? "Try a different search term." : "Your offer letter appears after an administrator selects your application. Your completion certificate appears after the internship is completed."}</span></div>}</div></div>
    <footer className="documents-actions"><div>{selected ? <><a className="documents-action" href={`/api/file?type=document&documentId=${selected.document_id}&inline=1`} target="_blank" rel="noreferrer">Open</a><a className="documents-action" href={`/api/file?type=document&documentId=${selected.document_id}`} download>Save a Copy</a></> : <><button className="documents-action" disabled>Open</button><button className="documents-action" disabled>Save a Copy</button></>}<button className="documents-action" onClick={onRefresh}>Refresh</button></div><span>{filtered.length} record{filtered.length === 1 ? "" : "s"}</span></footer>
  </section>;

  return <section className="surface-panel"><SectionHeading title="Issued documents" text="Offer letters and completion certificates are stored securely." />
    {documents.length ? <div className="table-scroll"><table><thead><tr>{admin && <th>Student</th>}<th>Document</th><th>Internship</th><th>Reference</th><th>Issued</th><th /></tr></thead><tbody>
      {documents.map((doc) => <tr key={doc.document_id}>{admin && <td>{doc.full_name}</td>}<td>{doc.doc_type === "OFFER_LETTER" ? "Offer letter" : "Completion certificate"}</td><td>{doc.title} at {doc.company_name}</td><td>{doc.reference_no}</td><td>{dateLabel(doc.issued_on)}</td><td className="row-actions"><a className="text-button" href={`/api/file?type=document&documentId=${doc.document_id}`}>Download</a>{admin && <button className="text-button text-danger" onClick={() => onDelete(doc.document_id)}>Delete</button>}</td></tr>)}
    </tbody></table></div> : <Empty>Documents you issue will appear here.</Empty>}
  </section>;
}

function CompaniesPage({ companies, onSubmit, onDelete }: { companies: Company[]; onSubmit: (event: FormEvent<HTMLFormElement>) => void; onDelete: (id: number) => void }) {
  return <div className="dashboard-columns">
    <section className="surface-panel"><SectionHeading title="Add a company" text="Add organizations before creating internship listings." />
      <form className="form-stack" onSubmit={onSubmit}><label>Company name<input name="company_name" required minLength={2} maxLength={100} /></label><label>Industry<input name="industry" maxLength={50} /></label><label>Website<input name="website" maxLength={100} /></label><label>Contact email<input name="contact_email" type="email" maxLength={100} /></label><button className="button button-primary" type="submit">Add company</button></form>
    </section>
    <section className="surface-panel"><SectionHeading title="Companies" text={`${companies.length} listed`} />
      {companies.length ? <div className="company-list">{companies.map((company) => <div className="company-row" key={company.company_id}><div className="company-monogram">{company.company_name.slice(0, 1).toUpperCase()}</div><div><strong>{company.company_name}</strong><small>{company.industry || "Industry not specified"}</small></div><button className="text-button text-danger" onClick={() => onDelete(company.company_id)}>Remove</button></div>)}</div> : <Empty>Add the first company to get started.</Empty>}
    </section>
  </div>;
}

function InternshipsPage({ companies, internships, onSubmit, onToggle }: { companies: Company[]; internships: Internship[]; onSubmit: (event: FormEvent<HTMLFormElement>) => void; onToggle: (item: Internship) => void }) {
  return <div className="dashboard-columns">
    <section className="surface-panel"><SectionHeading title="Create an internship" text="Set the application deadline and start date." />
      {companies.length ? <form className="form-stack" onSubmit={onSubmit}><label>Company<select name="company_id" required defaultValue=""><option value="" disabled>Select company</option>{companies.map((company) => <option key={company.company_id} value={company.company_id}>{company.company_name}</option>)}</select></label><label>Title<input name="title" required minLength={3} maxLength={100} /></label><label>Description<textarea name="description" rows={4} maxLength={2000} /></label><div className="form-two"><label>Monthly stipend (INR)<input name="stipend" type="number" min="0" max="9999999.99" step="0.01" required defaultValue="0" /></label><label>Duration (weeks)<input name="duration_weeks" type="number" min="1" max="52" required /></label></div><div className="form-two"><label>Application deadline<input name="deadline" type="date" required /></label><label>Start date<input name="start_date" type="date" required /></label></div><button className="button button-primary" type="submit">Publish internship</button></form> : <Empty>Add a company before creating an internship.</Empty>}
    </section>
    <section className="surface-panel"><SectionHeading title="Current listings" text={`${internships.length} internships`} />
      {internships.length ? <div className="company-list">{internships.map((item) => <div className="company-row internship-row" key={item.internship_id}><div className="company-monogram">{item.company_name.slice(0, 1).toUpperCase()}</div><div className="company-row-copy"><strong>{item.title}</strong><small>{item.company_name} · {item.applicant_count ?? 0} applicants · deadline {dateLabel(item.deadline)}</small></div><Status value={item.status ?? "OPEN"} /><button className="text-button" onClick={() => onToggle(item)}>{item.status === "OPEN" ? "Close" : "Reopen"}</button></div>)}</div> : <Empty>Published internships will appear here.</Empty>}
    </section>
  </div>;
}

function StudentsPage({ students }: { students: Student[] }) {
  return <section className="surface-panel"><SectionHeading title="Registered students" text={`${students.length} student accounts`} />
    {students.length ? <div className="table-scroll"><table><thead><tr><th>Student</th><th>Course</th><th>Phone</th><th>Applications</th><th>Resume</th></tr></thead><tbody>
      {students.map((student) => <tr key={student.user_id}><td><strong>{student.full_name}</strong><small>{student.email}</small></td><td>{student.course || "Not set"}</td><td>{student.phone || "Not set"}</td><td>{student.application_count}</td><td>{student.has_resume ? <a className="text-button" href={`/api/file?type=resume&studentId=${student.user_id}`}>Download</a> : "Not uploaded"}</td></tr>)}
    </tbody></table></div> : <Empty>Registered students will appear here.</Empty>}
  </section>;
}

function ReviewPage({ applications, onStatus, onIssue }: { applications: Application[]; onStatus: (id: number, status: Application["status"]) => void; onIssue: (id: number, type: string) => void }) {
  return <section className="surface-panel"><SectionHeading title="Application review" text="Move each application through its next available step." />
    {applications.length ? <div className="table-scroll"><table><thead><tr><th>Student</th><th>Internship</th><th>Applied</th><th>Status</th><th>Actions</th></tr></thead><tbody>
      {applications.map((item) => <tr key={item.application_id}><td><strong>{item.full_name}</strong><small>{item.email} · {item.course}</small></td><td>{item.title}<small>{item.company_name}</small></td><td>{dateLabel(item.applied_on)}</td><td><Status value={item.status} /></td><td className="row-actions">
        {STATUS_OPTIONS[item.status].length > 0 && <select aria-label={`Change status for ${item.full_name}`} value="" onChange={(event) => { if (event.target.value) onStatus(item.application_id, event.target.value as Application["status"]); }}><option value="">Change status</option>{STATUS_OPTIONS[item.status].map((status) => <option key={status} value={status}>{status}</option>)}</select>}
        {item.has_resume ? <a className="text-button" href={`/api/file?type=resume&studentId=${item.student_id}`}>Resume</a> : null}
        {(item.status === "SELECTED" || item.status === "COMPLETED") && <button className="text-button" onClick={() => onIssue(item.application_id, "OFFER_LETTER")}>Offer</button>}
        {item.status === "COMPLETED" && <button className="text-button" onClick={() => onIssue(item.application_id, "COMPLETION_CERTIFICATE")}>Certificate</button>}
      </td></tr>)}
    </tbody></table></div> : <Empty>Student applications will appear here.</Empty>}
  </section>;
}

function LogbookReviewPage({ applications, logbooks, onGrade, onComplete }: { applications: Application[]; logbooks: Logbook[]; onGrade: (event: FormEvent<HTMLFormElement>) => void; onComplete: (id: number) => void }) {
  const selected = applications.filter((item) => item.status === "SELECTED");
  return <>
    <section className="surface-panel"><SectionHeading title="Weekly entries" text="Grade submitted entries before completing an internship." />
      {logbooks.length ? <div className="entry-list">{logbooks.map((entry) => <article className="review-entry" key={entry.entry_id}><div className="entry-top"><div><strong>{entry.full_name} · {entry.title}</strong><small>{entry.company_name} · Week {entry.week_no} · submitted {dateLabel(entry.submitted_on)}</small></div>{entry.grade === null ? <Status value="SUBMITTED" /> : <Status value="GRADED" />}</div><p>{entry.summary}</p>{entry.grade === null && entry.status === "SELECTED" ? <form className="grade-form" onSubmit={onGrade}><input type="hidden" name="entry_id" value={entry.entry_id} /><label>Grade<input type="number" name="grade" min={0} max={10} required /></label><label>Feedback<input name="remarks" maxLength={500} /></label><button className="button button-secondary button-small" type="submit">Save grade</button></form> : entry.grade !== null ? <small>Grade {entry.grade}/10{entry.remarks ? ` · ${entry.remarks}` : ""}</small> : <p className="muted">This internship is no longer active.</p>}</article>)}</div> : <Empty>Submitted weekly logbooks will appear here.</Empty>}
    </section>
    <section className="surface-panel completion-panel"><SectionHeading title="Complete internships" text="Completion is available when every week has been graded." />
      {selected.length ? <div className="company-list">{selected.map((item) => {
        const appEntries = logbooks.filter((entry) => entry.application_id === item.application_id);
        const graded = appEntries.filter((entry) => entry.grade !== null).length;
        const ready = graded >= (appEntries[0]?.duration_weeks ?? Number.MAX_SAFE_INTEGER);
        return <div className="company-row" key={item.application_id}><div className="company-row-copy"><strong>{item.full_name} · {item.title}</strong><small>{graded} graded weeks so far</small></div><button className="button button-secondary button-small" disabled={!ready} onClick={() => onComplete(item.application_id)}>Mark complete</button></div>;
      })}</div> : <Empty>Selected internships will appear here.</Empty>}
    </section>
  </>;
}
