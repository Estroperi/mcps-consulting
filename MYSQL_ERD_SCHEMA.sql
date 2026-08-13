-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║  MCPS Consulting — data dictionary as MySQL, for XAMPP               ║
-- ║                                                                      ║
-- ║  This is the EIGHT DATA STORES from the research paper's DFD, as     ║
-- ║  tables, so phpMyAdmin can draw the ERD from them.                   ║
-- ║                                                                      ║
-- ║  ⚠ This is NOT the application's database. The running platform is   ║
-- ║  on Postgres/Supabase — see SUPABASE_SETUP.sql. The two differ on    ║
-- ║  purpose: this one matches what the paper documents and defends.     ║
-- ║                                                                      ║
-- ║  ── How to use ─────────────────────────────────────────────────     ║
-- ║  1. Start Apache + MySQL in the XAMPP control panel                  ║
-- ║  2. Open http://localhost/phpmyadmin                                 ║
-- ║  3. Import tab → choose this file → Go                               ║
-- ║  4. Pick the mcps_consulting database → Designer                     ║
-- ║                                                                      ║
-- ║  The Designer builds its diagram from InnoDB foreign keys, which is  ║
-- ║  why every table below is InnoDB and every relationship is declared  ║
-- ║  rather than implied. Drag the boxes to lay it out, then use         ║
-- ║  "Export schema" for a printable copy.                               ║
-- ╚══════════════════════════════════════════════════════════════════════╝

CREATE DATABASE IF NOT EXISTS mcps_consulting
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;

USE mcps_consulting;

-- Dropped child-first so the foreign keys never block a re-import.
DROP TABLE IF EXISTS invoice_records;
DROP TABLE IF EXISTS project_records;
DROP TABLE IF EXISTS inquiry_records;
DROP TABLE IF EXISTS payment_records;
DROP TABLE IF EXISTS appointment_records;
DROP TABLE IF EXISTS newsletter_event_records;
DROP TABLE IF EXISTS course_records;
DROP TABLE IF EXISTS user_records;


-- ─── D1 · USER RECORDS ─────────────────────────────────────────────────
-- Phone number and organization removed as agreed: organization belongs
-- to the engagement, not the person, and is kept on project_records.
CREATE TABLE user_records (
  user_id      INT AUTO_INCREMENT PRIMARY KEY,
  fname        VARCHAR(100)  NOT NULL COMMENT 'First name',
  gname        VARCHAR(100)           COMMENT 'Given / middle name',
  sname        VARCHAR(100)  NOT NULL COMMENT 'Surname',
  email        VARCHAR(255)  NOT NULL,
  password     VARCHAR(255)  NOT NULL COMMENT 'Stored hashed, never plain',
  user_role    ENUM('customer','admin','accountant') NOT NULL DEFAULT 'customer',
  created_at   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COMMENT='D1 — accounts for customers and staff';


-- ─── D3 · COURSE RECORDS ───────────────────────────────────────────────
-- user_id added as agreed: it records who published the course, which is
-- what lets the Learning Hub show an owner and lets staff filter to
-- their own material.
CREATE TABLE course_records (
  course_id        INT AUTO_INCREMENT PRIMARY KEY,
  user_id          INT           NOT NULL COMMENT 'Staff member who published it',
  course_title     VARCHAR(255)  NOT NULL,
  category         VARCHAR(100),
  description      TEXT,
  difficulty_level ENUM('beginner','intermediate','advanced') DEFAULT 'beginner',
  duration         VARCHAR(50)            COMMENT 'e.g. 6 weeks, 3 hours',
  course_type      ENUM('free','premium') NOT NULL DEFAULT 'free',
  price            DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  rating           DECIMAL(3,2)           COMMENT '0.00 to 5.00',
  enrollment_count INT           NOT NULL DEFAULT 0,
  created_at       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_course_user (user_id),
  CONSTRAINT fk_course_user
    FOREIGN KEY (user_id) REFERENCES user_records (user_id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COMMENT='D3 — Learning Hub catalogue';


-- ─── D2 · APPOINTMENT RECORDS ──────────────────────────────────────────
-- Three preferred slots, one approved. The customer proposes
-- timeslot_1..3 (DFD 5.2 Select Slot); the admin approves exactly one
-- into approved_time, or declines with a written reason (DFD 12.2).
CREATE TABLE appointment_records (
  appointment_id   INT AUTO_INCREMENT PRIMARY KEY,
  user_id          INT          NOT NULL,
  appointment_date DATE         NOT NULL COMMENT 'The requested day',
  timeslot_1       TIME         NOT NULL COMMENT 'First preference',
  timeslot_2       TIME                  COMMENT 'Second preference',
  timeslot_3       TIME                  COMMENT 'Third preference',
  approved_time    TIME                  COMMENT 'Which one the admin confirmed',
  status           ENUM('pending','approved','rejected','cancelled','completed')
                     NOT NULL DEFAULT 'pending',
  meeting_link     VARCHAR(255)          COMMENT 'Sent once approved',
  rejection_reason TEXT                  COMMENT 'Shown to the customer',
  created_at       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_appt_user (user_id),
  KEY idx_appt_date (appointment_date),
  CONSTRAINT fk_appointment_user
    FOREIGN KEY (user_id) REFERENCES user_records (user_id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COMMENT='D2 — consultation bookings and their approval';


-- ─── D5 · NEWSLETTER AND EVENT RECORDS ─────────────────────────────────
-- The dictionary writes this store in two columns: the content itself on
-- the left, and the person who subscribed or registered on the right.
-- Both are carried here as written.
--
-- ⚠ This is the store the DFD asks the most of. 14.1 reads subscribers
-- and feedback out of it, 14.2 reads event registrants, and 9.3 writes
-- registrants into it — three different kinds of row in one place. Kept
-- as one table to match the dictionary; see the note at the foot of this
-- file for what a normalised version would look like.
CREATE TABLE newsletter_event_records (
  content_id          INT AUTO_INCREMENT PRIMARY KEY,
  content_type        ENUM('newsletter','event') NOT NULL,
  title               VARCHAR(255) NOT NULL,
  description         TEXT,
  content_body        LONGTEXT,
  event_date          DATETIME              COMMENT 'Events only',
  meeting_link        VARCHAR(255)          COMMENT 'Events only',
  publication_date    DATETIME,
  -- The subscriber / registrant side of the store.
  user_id             INT                   COMMENT 'Null for a guest subscriber',
  full_name           VARCHAR(200)          COMMENT 'As given at sign-up',
  email               VARCHAR(255),
  organization        VARCHAR(255),
  comment             TEXT                  COMMENT 'Newsletter feedback',
  registration_status ENUM('registered','attended','cancelled')
                        COMMENT 'Events — 9.3 Save Registrant',
  subscription_status ENUM('subscribed','unsubscribed')
                        COMMENT 'Newsletter — 8.0 Subscription',
  KEY idx_content_type (content_type),
  KEY idx_content_published (publication_date),
  KEY idx_content_user (user_id),
  CONSTRAINT fk_content_user
    FOREIGN KEY (user_id) REFERENCES user_records (user_id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COMMENT='D5 — published content, plus its subscribers and registrants';


-- ─── D4 · PAYMENT RECORDS ──────────────────────────────────────────────
-- course_id is nullable: not every payment buys a course. An engagement
-- payment settles an invoice instead, so both links are optional and at
-- least one is expected.
CREATE TABLE payment_records (
  payment_id       INT AUTO_INCREMENT PRIMARY KEY,
  user_id          INT           NOT NULL,
  course_id        INT                    COMMENT 'Null when it settles an invoice',
  payment_method   ENUM('gcash','maya','bank_transfer','cash') NOT NULL,
  amount           DECIMAL(12,2) NOT NULL,
  reference_number VARCHAR(100)  NOT NULL COMMENT 'Gateway ref, or OR number for cash',
  payment_date     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  verified_by      VARCHAR(150)           COMMENT 'Accountant who confirmed it',
  KEY idx_payment_user (user_id),
  KEY idx_payment_course (course_id),
  UNIQUE KEY uq_payment_reference (reference_number),
  CONSTRAINT fk_payment_user
    FOREIGN KEY (user_id) REFERENCES user_records (user_id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_payment_course
    FOREIGN KEY (course_id) REFERENCES course_records (course_id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COMMENT='D4 — money received, however it arrived';


-- ─── D6 · INQUIRY RECORDS ──────────────────────────────────────────────
-- user_id is nullable because a visitor can send an inquiry without an
-- account; name and email are captured either way.
CREATE TABLE inquiry_records (
  inquiry_id     INT AUTO_INCREMENT PRIMARY KEY,
  user_id        INT                   COMMENT 'Null for a guest enquiry',
  name           VARCHAR(200) NOT NULL,
  email          VARCHAR(255) NOT NULL,
  contact_reason VARCHAR(100)          COMMENT 'consult, training, speaking, media, other',
  message        TEXT         NOT NULL,
  admin_response TEXT                  COMMENT 'Reply sent back to the sender',
  date_received  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  date_responded DATETIME              COMMENT 'Null while still unanswered',
  KEY idx_inquiry_user (user_id),
  CONSTRAINT fk_inquiry_user
    FOREIGN KEY (user_id) REFERENCES user_records (user_id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COMMENT='D6 — contact-form messages and their replies';


-- ─── D7 · PROJECT RECORDS ──────────────────────────────────────────────
-- The engagement, and the contract attached to it. organization lives
-- here rather than on the user: one person can be billed under more than
-- one company.
CREATE TABLE project_records (
  project_id          INT AUTO_INCREMENT PRIMARY KEY,
  customer_id         INT          NOT NULL,
  project_title       VARCHAR(255) NOT NULL,
  organization        VARCHAR(255),
  email               VARCHAR(255)          COMMENT 'Billing contact for this engagement',
  summary_description TEXT,
  project_status      ENUM('draft','active','archived') NOT NULL DEFAULT 'draft',
  file_name           VARCHAR(255)          COMMENT 'The signed contract',
  uploaded_by         VARCHAR(150),
  created_at          DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_project_customer (customer_id),
  CONSTRAINT fk_project_customer
    FOREIGN KEY (customer_id) REFERENCES user_records (user_id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COMMENT='D7 — consulting engagements and their contracts';


-- ─── D8 · INVOICE RECORDS ──────────────────────────────────────────────
-- Raised against a project, billed to a customer. No contract on the
-- project means nothing to invoice against — the rule the paper states
-- and the reason project_id is required here.
CREATE TABLE invoice_records (
  invoice_id     INT AUTO_INCREMENT PRIMARY KEY,
  customer_id    INT           NOT NULL,
  project_id     INT           NOT NULL,
  invoice_number VARCHAR(50)   NOT NULL COMMENT 'e.g. INV-2026-0004',
  invoice_date   DATE          NOT NULL,
  due_date       DATE          NOT NULL,
  amount         DECIMAL(12,2) NOT NULL,
  payment_type   VARCHAR(50)            COMMENT 'How it is to be settled',
  invoice_status ENUM('draft','sent','paid','void') NOT NULL DEFAULT 'draft',
  description    TEXT,
  line_item      TEXT                   COMMENT 'What is being billed',
  created_by     VARCHAR(150)  NOT NULL COMMENT 'Accountant who raised it',
  UNIQUE KEY uq_invoice_number (invoice_number),
  KEY idx_invoice_customer (customer_id),
  KEY idx_invoice_project (project_id),
  CONSTRAINT fk_invoice_customer
    FOREIGN KEY (customer_id) REFERENCES user_records (user_id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_invoice_project
    FOREIGN KEY (project_id) REFERENCES project_records (project_id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COMMENT='D8 — invoices raised against an engagement';


-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║  Sample rows — enough to prove the foreign keys hold and to give     ║
-- ║  the Designer something to show. Safe to delete.                     ║
-- ╚══════════════════════════════════════════════════════════════════════╝

INSERT INTO user_records (fname, gname, sname, email, password, user_role) VALUES
  ('Ma. Cristina', 'S.', 'Sioson',  'coach@mcps.test',      'hashed', 'admin'),
  ('Joana',        'R.', 'Marquez', 'accountant@mcps.test', 'hashed', 'accountant'),
  ('Marcia',       'D.', 'Reyes',   'client@mcps.test',     'hashed', 'customer'),
  ('Reyna',        'B.', 'Calderon','rcalderon@mariposa.ph','hashed', 'customer');

INSERT INTO course_records
  (user_id, course_title, category, description, difficulty_level, duration, course_type, price, rating, enrollment_count) VALUES
  (1, 'The Feedback Fluency Lab', 'Leadership', 'Giving feedback people can act on.', 'intermediate', '6 weeks', 'premium', 1999.00, 4.80, 42),
  (1, 'Coach Yourself First',     'Coaching',   'Self-awareness before leading others.', 'beginner',   '4 weeks', 'premium', 2499.00, 4.90, 31),
  (1, 'Rest as Strategy',         'Wellbeing',  'A short primer on sustainable pace.',   'beginner',   '1 hour',  'free',       0.00, 4.60, 118);

INSERT INTO appointment_records
  (user_id, appointment_date, timeslot_1, timeslot_2, timeslot_3, approved_time, status, meeting_link) VALUES
  (3, '2026-09-02', '09:00:00', '10:30:00', '14:00:00', '09:00:00', 'approved', 'https://meet.google.com/abc-defg-hij'),
  (4, '2026-09-04', '13:00:00', '15:30:00', NULL,        NULL,       'pending',  NULL);

INSERT INTO appointment_records
  (user_id, appointment_date, timeslot_1, timeslot_2, timeslot_3, status, rejection_reason) VALUES
  (3, '2026-09-07', '11:00:00', NULL, NULL, 'rejected', 'Coach Tina is at a client offsite that week. Please pick another day.');

-- Two content rows, then the same store used for a subscriber and a
-- registrant — which is what makes the shape of D5 visible at a glance.
INSERT INTO newsletter_event_records
  (content_type, title, description, content_body, event_date, meeting_link, publication_date,
   user_id, full_name, email, organization, comment, registration_status, subscription_status) VALUES
  ('newsletter', 'The quiet collapse of engagement', 'Why people stop speaking up.', 'Full article body.',
     NULL, NULL, '2026-07-14 09:00:00', NULL, NULL, NULL, NULL, NULL, NULL, NULL),
  ('event', 'Personal Leadership Masterclass', 'A half-day working session.', 'Agenda and outline.',
     '2026-09-18 13:00:00', 'https://zoom.us/j/8392384234', '2026-08-01 09:00:00',
     NULL, NULL, NULL, NULL, NULL, NULL, NULL),
  ('event', 'Personal Leadership Masterclass', NULL, NULL, '2026-09-18 13:00:00', NULL, NULL,
     3, 'Marcia Reyes', 'client@mcps.test', 'Aboitiz Group', NULL, 'registered', NULL),
  ('newsletter', 'The quiet collapse of engagement', NULL, NULL, NULL, NULL, NULL,
     NULL, 'Karen Bautista', 'karen@logistics.ph', 'Northport Logistics',
     'The section on psychological safety landed.', NULL, 'subscribed');

INSERT INTO project_records
  (customer_id, project_title, organization, email, summary_description, project_status, file_name, uploaded_by) VALUES
  (4, 'Mariposa Group · Leadership academy rollout', 'Mariposa Group', 'rcalderon@mariposa.ph', 'Six-month academy for 24 frontline managers.', 'active', 'Signed contract — Mariposa Group.pdf', 'Joana Marquez'),
  (3, 'Aboitiz · Senior leaders coaching circle',    'Aboitiz Group',  'client@mcps.test',      'Executive coaching circle, eight sessions.',   'active', 'Signed contract — Aboitiz Group.pdf',  'Joana Marquez');

INSERT INTO invoice_records
  (customer_id, project_id, invoice_number, invoice_date, due_date, amount, payment_type, invoice_status, description, line_item, created_by) VALUES
  (4, 1, 'INV-2026-0001', '2026-06-01', '2026-07-01', 139000.00, 'Bank transfer', 'paid', 'Discovery phase.',   'Discovery workshop; 12 stakeholder interviews', 'Joana Marquez'),
  (4, 1, 'INV-2026-0002', '2026-07-28', '2026-09-26', 220800.00, 'Instalment',    'sent', 'Cohort 1 delivery.', 'Cohort 1 facilitation (6 sessions); materials', 'Joana Marquez'),
  (3, 2, 'INV-2026-0003', '2026-07-25', '2026-09-03', 197120.00, 'Instalment',    'sent', 'Coaching circle.',   'Executive coaching 40 hrs; 360 assessment x6',  'Joana Marquez');

-- Course purchases, and money against an engagement invoice.
INSERT INTO payment_records
  (user_id, course_id, payment_method, amount, reference_number, payment_date, verified_by) VALUES
  (3, 1,    'gcash',         1999.00, 'GC7F2K9Q4M',  '2026-08-06 09:58:00', 'System · auto-verified'),
  (4, NULL, 'bank_transfer', 69500.00,'BPI-449021',  '2026-06-22 11:05:00', 'Joana Marquez'),
  (4, NULL, 'cash',          88320.00,'OR-2026-0188','2026-08-09 15:40:00', 'Joana Marquez');

INSERT INTO inquiry_records
  (user_id, name, email, contact_reason, message, admin_response, date_received, date_responded) VALUES
  (NULL, 'Karen Bautista', 'karen@logistics.ph', 'consult',  'Asking about a change-readiness engagement.', 'Sent a proposal and two possible call times.', '2026-08-10 08:14:00', '2026-08-10 16:02:00'),
  (3,    'Marcia Reyes',   'client@mcps.test',   'training', 'Can the coaching circle take two more people?', NULL, '2026-08-12 10:30:00', NULL);


-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║  Note — D5 carries three kinds of row                                ║
-- ║                                                                      ║
-- ║  As written, newsletter_event_records holds an article, an event, a  ║
-- ║  subscriber and a registrant in the same table, told apart by which  ║
-- ║  columns happen to be filled. It matches the dictionary and it       ║
-- ║  imports, but it has two costs worth being ready to defend:          ║
-- ║                                                                      ║
-- ║    · an event with forty registrants repeats its title, date and     ║
-- ║      meeting link forty times, and changing the date means forty     ║
-- ║      updates rather than one                                         ║
-- ║    · most columns are null on most rows, so nothing can be           ║
-- ║      constrained NOT NULL and the table cannot enforce its own shape ║
-- ║                                                                      ║
-- ║  The usual fix is to split the person off from the content:          ║
-- ║                                                                      ║
-- ║    newsletter_event_records   content only                           ║
-- ║      PK content_id, content_type, title, description, content_body,  ║
-- ║         event_date, meeting_link, publication_date                   ║
-- ║                                                                      ║
-- ║    event_registration_records  one row per person per event          ║
-- ║      PK registration_id                                              ║
-- ║      FK content_id -> newsletter_event_records                       ║
-- ║      FK user_id    -> user_records                                   ║
-- ║         full_name, email, organization, registration_status          ║
-- ║                                                                      ║
-- ║    subscriber_records          one row per subscriber                ║
-- ║      PK subscriber_id                                                ║
-- ║      FK user_id    -> user_records                                   ║
-- ║         full_name, email, organization, comment,                     ║
-- ║         subscription_status                                          ║
-- ║                                                                      ║
-- ║  That reads the same on the DFD — 9.3 still writes a registrant and  ║
-- ║  14.1 still reads subscribers — because a data store may be more     ║
-- ║  than one table. Say the word and this file can be rewritten that    ║
-- ║  way.                                                                ║
-- ╚══════════════════════════════════════════════════════════════════════╝
