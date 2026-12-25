import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

export default async function HomePage() {
  const user = await getCurrentUser();
  if (user) redirect(user.role === "ADMIN" ? "/admin/dashboard" : "/dashboard");

  return (
    <main className="landing-page">
      <header className="landing-nav">
        <Link className="wordmark" href="/">
          <span className="brand-mark">IP</span>
          <span>Internship Portal</span>
        </Link>
        <nav><Link href="/admin/login">Administrator sign in</Link><Link href="/login">Student sign in</Link><Link className="button button-primary button-small" href="/register">Create account</Link></nav>
      </header>
      <section className="landing-hero">
        <div className="landing-copy">
          <p className="eyebrow">INTERNSHIP MANAGEMENT</p>
          <h1>Find the work that moves you forward.</h1>
          <p>Explore internships, follow application updates, and keep your progress in one place.</p>
          <div className="landing-actions"><Link className="button button-primary" href="/register">Create student account</Link><Link className="button button-quiet" href="/login">Sign in</Link></div>
        </div>
        <div className="landing-aside">
          <img
            className="landing-photo"
            src="https://picsum.photos/seed/internship-students-working/1000/900"
            alt="Students collaborating on a project in a bright workspace"
          />
          <div className="landing-note"><span className="note-line" /><span>For students and internship administrators</span></div>
        </div>
      </section>
      <footer className="landing-footer"><span>Internship Portal</span><span>Applications, progress, and documents in one workspace.</span></footer>
    </main>
  );
}
