-- Optional starter data for a fresh local database.
-- The companies are fictional examples. It is safe to run this file more than once.
USE internship_portal;

INSERT IGNORE INTO companies (company_name, industry, website, contact_email) VALUES
  ('Campus Tech Solutions', 'Software', 'https://campustech.example', 'careers@campustech.example'),
  ('Bluewave Analytics', 'Data Analytics', 'https://bluewave.example', 'talent@bluewave.example'),
  ('Greenfield Design Studio', 'Design', 'https://greenfield.example', 'hello@greenfield.example'),
  ('BrightPath Finance', 'Financial Services', 'https://brightpath.example', 'careers@brightpath.example'),
  ('EcoGrid Energy', 'Clean Energy', 'https://ecogrid.example', 'talent@ecogrid.example'),
  ('PixelForge Media', 'Digital Media', 'https://pixelforge.example', 'jobs@pixelforge.example'),
  ('CareBridge Health', 'Health Technology', 'https://carebridge.example', 'careers@carebridge.example'),
  ('Orbit Logistics', 'Logistics', 'https://orbitlogistics.example', 'talent@orbitlogistics.example');

INSERT INTO internships
  (company_id, title, description, stipend, duration_weeks, start_date, deadline, status)
SELECT c.company_id, 'Frontend Developer Intern',
       'Build and improve accessible web interfaces with the product team.',
       18000, 12, DATE_ADD(CURDATE(), INTERVAL 45 DAY), DATE_ADD(CURDATE(), INTERVAL 30 DAY), 'OPEN'
FROM companies c
WHERE c.company_name = 'Campus Tech Solutions'
  AND NOT EXISTS (
    SELECT 1 FROM internships i
    WHERE i.company_id = c.company_id AND i.title = 'Frontend Developer Intern'
  );

INSERT INTO internships
  (company_id, title, description, stipend, duration_weeks, start_date, deadline, status)
SELECT c.company_id, 'Data Analyst Intern',
       'Support dashboard reporting, data cleaning, and exploratory analysis.',
       20000, 16, DATE_ADD(CURDATE(), INTERVAL 50 DAY), DATE_ADD(CURDATE(), INTERVAL 35 DAY), 'OPEN'
FROM companies c
WHERE c.company_name = 'Bluewave Analytics'
  AND NOT EXISTS (
    SELECT 1 FROM internships i
    WHERE i.company_id = c.company_id AND i.title = 'Data Analyst Intern'
  );

INSERT INTO internships
  (company_id, title, description, stipend, duration_weeks, start_date, deadline, status)
SELECT c.company_id, 'UX Design Intern',
       'Help research, prototype, and test user experiences for client projects.',
       15000, 10, DATE_ADD(CURDATE(), INTERVAL 40 DAY), DATE_ADD(CURDATE(), INTERVAL 25 DAY), 'OPEN'
FROM companies c
WHERE c.company_name = 'Greenfield Design Studio'
  AND NOT EXISTS (
    SELECT 1 FROM internships i
    WHERE i.company_id = c.company_id AND i.title = 'UX Design Intern'
  );

INSERT INTO internships
  (company_id, title, description, stipend, duration_weeks, start_date, deadline, status)
SELECT c.company_id, 'Finance Operations Intern',
       'Assist with financial reporting, reconciliation, and process documentation.',
       16000, 12, DATE_ADD(CURDATE(), INTERVAL 55 DAY), DATE_ADD(CURDATE(), INTERVAL 38 DAY), 'OPEN'
FROM companies c
WHERE c.company_name = 'BrightPath Finance'
  AND NOT EXISTS (
    SELECT 1 FROM internships i
    WHERE i.company_id = c.company_id AND i.title = 'Finance Operations Intern'
  );

INSERT INTO internships
  (company_id, title, description, stipend, duration_weeks, start_date, deadline, status)
SELECT c.company_id, 'Sustainability Research Intern',
       'Research clean-energy initiatives and support sustainability reporting.',
       17000, 14, DATE_ADD(CURDATE(), INTERVAL 60 DAY), DATE_ADD(CURDATE(), INTERVAL 42 DAY), 'OPEN'
FROM companies c
WHERE c.company_name = 'EcoGrid Energy'
  AND NOT EXISTS (
    SELECT 1 FROM internships i
    WHERE i.company_id = c.company_id AND i.title = 'Sustainability Research Intern'
  );

INSERT INTO internships
  (company_id, title, description, stipend, duration_weeks, start_date, deadline, status)
SELECT c.company_id, 'Content Production Intern',
       'Help plan, write, and prepare digital content for publication.',
       14000, 10, DATE_ADD(CURDATE(), INTERVAL 42 DAY), DATE_ADD(CURDATE(), INTERVAL 28 DAY), 'OPEN'
FROM companies c
WHERE c.company_name = 'PixelForge Media'
  AND NOT EXISTS (
    SELECT 1 FROM internships i
    WHERE i.company_id = c.company_id AND i.title = 'Content Production Intern'
  );

INSERT INTO internships
  (company_id, title, description, stipend, duration_weeks, start_date, deadline, status)
SELECT c.company_id, 'Health Data Intern',
       'Support data-quality checks and reporting for healthcare software teams.',
       19000, 16, DATE_ADD(CURDATE(), INTERVAL 65 DAY), DATE_ADD(CURDATE(), INTERVAL 45 DAY), 'OPEN'
FROM companies c
WHERE c.company_name = 'CareBridge Health'
  AND NOT EXISTS (
    SELECT 1 FROM internships i
    WHERE i.company_id = c.company_id AND i.title = 'Health Data Intern'
  );

INSERT INTO internships
  (company_id, title, description, stipend, duration_weeks, start_date, deadline, status)
SELECT c.company_id, 'Supply Chain Intern',
       'Assist the operations team with shipment tracking and performance reports.',
       15500, 12, DATE_ADD(CURDATE(), INTERVAL 50 DAY), DATE_ADD(CURDATE(), INTERVAL 33 DAY), 'OPEN'
FROM companies c
WHERE c.company_name = 'Orbit Logistics'
  AND NOT EXISTS (
    SELECT 1 FROM internships i
    WHERE i.company_id = c.company_id AND i.title = 'Supply Chain Intern'
  );
