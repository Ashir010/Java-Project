-- Run this ONCE only if your internship_portal database already has logbook_entries.
-- Fresh databases should use db/schema.sql, which already includes these rules.
USE internship_portal;

ALTER TABLE logbook_entries
  ADD INDEX idx_logbook_application_grade (application_id, grade),
  ADD INDEX idx_logbook_review (grade, submitted_on),
  ADD CONSTRAINT chk_logbook_week CHECK (week_no BETWEEN 1 AND 52),
  ADD CONSTRAINT chk_logbook_summary CHECK (CHAR_LENGTH(TRIM(summary)) BETWEEN 20 AND 2000),
  ADD CONSTRAINT chk_logbook_remarks CHECK (remarks IS NULL OR CHAR_LENGTH(remarks) <= 500);
