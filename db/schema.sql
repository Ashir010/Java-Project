CREATE DATABASE IF NOT EXISTS internship_portal
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE internship_portal;

CREATE TABLE IF NOT EXISTS users (
  user_id       INT AUTO_INCREMENT PRIMARY KEY,
  full_name     VARCHAR(100) NOT NULL,
  email         VARCHAR(100) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('ADMIN','STUDENT') NOT NULL,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS students (
  student_id  INT PRIMARY KEY,
  phone       VARCHAR(15),
  course      VARCHAR(50),
  skills      TEXT,
  resume_path VARCHAR(255),
  FOREIGN KEY (student_id) REFERENCES users(user_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS companies (
  company_id    INT AUTO_INCREMENT PRIMARY KEY,
  company_name  VARCHAR(100) NOT NULL UNIQUE,
  industry      VARCHAR(50),
  website       VARCHAR(100),
  contact_email VARCHAR(100),
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS internships (
  internship_id  INT AUTO_INCREMENT PRIMARY KEY,
  company_id     INT NOT NULL,
  title          VARCHAR(100) NOT NULL,
  description    TEXT,
  stipend        DECIMAL(10,2) NOT NULL DEFAULT 0,
  duration_weeks INT NOT NULL,
  start_date     DATE NOT NULL,
  deadline       DATE NOT NULL,
  status         ENUM('OPEN','CLOSED') NOT NULL DEFAULT 'OPEN',
  created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (company_id) REFERENCES companies(company_id),
  INDEX idx_internships_status (status)
);

CREATE TABLE IF NOT EXISTS applications (
  application_id INT AUTO_INCREMENT PRIMARY KEY,
  student_id     INT NOT NULL,
  internship_id  INT NOT NULL,
  status         ENUM('APPLIED','SHORTLISTED','SELECTED','REJECTED','COMPLETED')
                 NOT NULL DEFAULT 'APPLIED',
  applied_on     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_student_internship (student_id, internship_id),
  FOREIGN KEY (student_id) REFERENCES students(student_id) ON DELETE CASCADE,
  FOREIGN KEY (internship_id) REFERENCES internships(internship_id),
  INDEX idx_applications_status (status)
);

CREATE TABLE IF NOT EXISTS application_history (
  history_id     INT AUTO_INCREMENT PRIMARY KEY,
  application_id INT NOT NULL,
  status         ENUM('APPLIED','SHORTLISTED','SELECTED','REJECTED','COMPLETED') NOT NULL,
  changed_on     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (application_id) REFERENCES applications(application_id) ON DELETE CASCADE,
  INDEX idx_history_application (application_id)
);

CREATE TABLE IF NOT EXISTS logbook_entries (
  entry_id       INT AUTO_INCREMENT PRIMARY KEY,
  application_id INT NOT NULL,
  week_no        INT NOT NULL,
  summary        TEXT NOT NULL,
  submitted_on   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  grade          INT NULL,
  remarks        TEXT NULL,
  graded_by      INT NULL,
  graded_on      TIMESTAMP NULL,
  UNIQUE KEY uq_application_week (application_id, week_no),
  INDEX idx_logbook_application_grade (application_id, grade),
  INDEX idx_logbook_review (grade, submitted_on),
  CONSTRAINT chk_logbook_week CHECK (week_no BETWEEN 1 AND 52),
  CONSTRAINT chk_logbook_summary CHECK (CHAR_LENGTH(TRIM(summary)) BETWEEN 20 AND 2000),
  CONSTRAINT chk_logbook_remarks CHECK (remarks IS NULL OR CHAR_LENGTH(remarks) <= 500),
  CONSTRAINT chk_logbook_grade CHECK (grade IS NULL OR grade BETWEEN 0 AND 10),
  FOREIGN KEY (application_id) REFERENCES applications(application_id) ON DELETE CASCADE,
  FOREIGN KEY (graded_by) REFERENCES users(user_id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS documents (
  document_id    INT AUTO_INCREMENT PRIMARY KEY,
  application_id INT NOT NULL,
  doc_type       ENUM('OFFER_LETTER','COMPLETION_CERTIFICATE') NOT NULL,
  reference_no   VARCHAR(30) NOT NULL UNIQUE,
  file_path      VARCHAR(255) NOT NULL,
  issued_on      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  issued_by      INT NULL,
  UNIQUE KEY uq_application_doctype (application_id, doc_type),
  FOREIGN KEY (application_id) REFERENCES applications(application_id) ON DELETE CASCADE,
  FOREIGN KEY (issued_by) REFERENCES users(user_id) ON DELETE SET NULL
);
