# Internship Management Portal

A Java Swing desktop application for managing internships, backed by MySQL.

## Open the portal in a browser with Vercel

The repository now includes a Next.js web application alongside the original Java desktop client. Vercel serves the web application; it does not run the Swing desktop UI.

### Prepare the hosted services

1. Create a hosted MySQL database and apply [`db/schema.sql`](db/schema.sql). The Vercel deployment must be able to reach the database over TLS. For optional fictional starter companies and internships, also apply [`db/seed.sql`](db/seed.sql).
2. Create a **private** Vercel Blob store in the same Vercel project. Private storage is used for student resumes and generated documents.
3. Copy `.env.example` to `.env.local` for local development and set:
   - `DATABASE_URL` to the hosted MySQL connection URL.
   - `SESSION_SECRET` to a random secret with at least 32 characters.
   - `BLOB_READ_WRITE_TOKEN` for local Blob access. Vercel uses the connected store's runtime authentication in production.
4. Create an administrator account with `npm run create-admin`, or configure `ADMIN_REGISTRATION_CODE` as a private random value of at least 32 characters and register at `/admin/register`. Share the invitation code only with intended administrators. Administrators sign in at `/admin/login`; students sign in at `/login`. Do not reuse the desktop app's default admin password.
5. Run the web app locally with `npm install` and `npm run dev`.

### Deploy

1. Push this repository to GitHub.
2. In Vercel, import the repository. Keep the project root set to the repository root; Vercel detects the Next.js app there.
3. Add `DATABASE_URL` and `SESSION_SECRET` to the Vercel project's environment variables. Set `ADMIN_REGISTRATION_CODE` only if you want to enable administrator self-registration.
4. Connect the private Blob store to the Vercel project and deploy.

The database and private Blob store are separate hosted services. Existing local MySQL data is not uploaded to Vercel automatically, and resume/document files currently on a computer must be moved to the private Blob store or uploaded again after migration. Keep database credentials and session secrets out of Git.

### Web app checks

```bash
npm run typecheck
npm run build
```

The Java desktop client remains available with the setup below.

## Tech stack
- Java 25 (LTS), Maven
- Swing + [FlatLaf](https://www.formdev.com/flatlaf/) look and feel
- MySQL (JDBC via `mysql-connector-j`)
- BCrypt password hashing (jBCrypt)

## Setup
1. Create the database and tables:
   ```sql
   SOURCE db/schema.sql;
   ```
   To add the optional starter companies and open internships shown in the student Browse view:
   ```sql
   SOURCE db/seed.sql;
   ```
   If you created the database before the logbook rules were added, run this once after checking that existing logbook entries have valid week numbers and text lengths:
   ```sql
   SOURCE db/logbook-migration.sql;
   ```
2. Copy `src/main/resources/db.properties.example` to
   `src/main/resources/db.properties` and set your MySQL credentials.
3. Build and run:
   ```bash
   mvn compile exec:java
   ```

On first run a default admin is created:
- Email: `admin@portal.com`
- Password: `Admin@123`  (change it after your first login)
