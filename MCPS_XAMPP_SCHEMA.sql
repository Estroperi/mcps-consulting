-- ============================================================================
--  MCPS Consulting — Web-Based Consultancy Management System
--  MySQL / MariaDB schema for XAMPP, generated from the sixteen-table ERD
--  (Figure 4.19).
--
--  Import:  phpMyAdmin → Import → choose this file → Go
--  or CLI:  C:\xampp\mysql\bin\mysql.exe -u root < MCPS_XAMPP_SCHEMA.sql
--
--  Tables are created in dependency order so every foreign key has its
--  parent already present. Section 3 at the bottom is sample data — delete
--  it if you want an empty database.
-- ============================================================================

DROP DATABASE IF EXISTS mcps_consulting;
CREATE DATABASE mcps_consulting
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_general_ci;
USE mcps_consulting;

SET FOREIGN_KEY_CHECKS = 1;


-- ============================================================================
--  SECTION 1 — THE HUB
-- ============================================================================

-- Every role is one person with credentials. user_role is an ENUM so a typo
-- cannot invent a fourth role, and a promotion is an UPDATE, not a new row.
CREATE TABLE tbl_user (
  user_id         INT(15)      NOT NULL AUTO_INCREMENT,
  user_fname      VARCHAR(60)  NOT NULL,
  user_mname      VARCHAR(60)      NULL,
  user_sname      VARCHAR(60)  NOT NULL,
  user_email      VARCHAR(60)  NOT NULL,
  user_password   VARCHAR(60)  NOT NULL,
  user_role       ENUM('customer','admin','accountant') NOT NULL DEFAULT 'customer',
  user_isverified TINYINT(1)   NOT NULL DEFAULT 0,
  user_createdat  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  UNIQUE KEY uq_user_email (user_email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- ============================================================================
--  SECTION 2 — PUBLISHED CONTENT AND THE PEOPLE WHO RESPOND TO IT
-- ============================================================================

-- A lookup, deliberately nothing but an id and a name. The moment a lookup
-- grows attributes it stops being a lookup.
CREATE TABLE tbl_category (
  cat_id   INT(15)     NOT NULL AUTO_INCREMENT,
  cat_name VARCHAR(60) NOT NULL,
  PRIMARY KEY (cat_id),
  UNIQUE KEY uq_cat_name (cat_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Newsletters and articles: prose with a body and a publication date.
-- Courses and events live in their own tables because they share only four
-- attributes with this one and differ in eleven.
CREATE TABLE tbl_content (
  cont_id        INT(15)        NOT NULL AUTO_INCREMENT,
  user_id        INT(15)        NOT NULL,
  cont_type      ENUM('newsletter','article') NOT NULL,
  cont_title     VARCHAR(60)    NOT NULL,
  cont_desc      VARCHAR(300)       NULL,
  cont_body      VARCHAR(10000) NOT NULL,
  cont_pubdate   DATE               NULL,
  cont_createdby VARCHAR(60)        NULL,
  PRIMARY KEY (cont_id),
  KEY ix_content_user (user_id),
  CONSTRAINT fk_content_user FOREIGN KEY (user_id)
    REFERENCES tbl_user (user_id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- A scheduled occasion. event_link is the meeting URL sent to registrants.
CREATE TABLE tbl_event (
  event_id        INT(15)      NOT NULL AUTO_INCREMENT,
  user_id         INT(15)      NOT NULL,
  event_name      VARCHAR(60)  NOT NULL,
  event_desc      VARCHAR(300)     NULL,
  event_date      DATE         NOT NULL,
  event_link      VARCHAR(60)      NULL,
  event_createdat DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (event_id),
  KEY ix_event_user (user_id),
  CONSTRAINT fk_event_user FOREIGN KEY (user_id)
    REFERENCES tbl_user (user_id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- A purchasable product. course_tier decides whether enrolment routes through
-- payment at all, so it is a constrained value rather than free text. Money is
-- DECIMAL, never INT or FLOAT.
CREATE TABLE tbl_course (
  course_id              INT(15)       NOT NULL AUTO_INCREMENT,
  user_id                INT(15)       NOT NULL,
  cat_id                 INT(15)           NULL,
  course_title           VARCHAR(100)  NOT NULL,
  course_desc            VARCHAR(300)      NULL,
  course_difficultylevel VARCHAR(100)      NULL,
  course_duration        INT(5)            NULL,
  course_tier            ENUM('free','premium') NOT NULL DEFAULT 'free',
  course_price           DECIMAL(10,2)     NULL,
  course_totalenrollee   INT(4)        NOT NULL DEFAULT 0,
  course_createdat       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (course_id),
  KEY ix_course_user (user_id),
  KEY ix_course_cat (cat_id),
  CONSTRAINT fk_course_user FOREIGN KEY (user_id)
    REFERENCES tbl_user (user_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_course_cat FOREIGN KEY (cat_id)
    REFERENCES tbl_category (cat_id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Many customers comment on one article, so a comment is a row. A single
-- column on tbl_content would have held exactly one comment, forever.
CREATE TABLE tbl_feedback (
  fb_id       INT(15)      NOT NULL AUTO_INCREMENT,
  user_id     INT(15)      NOT NULL,
  cont_id     INT(15)      NOT NULL,
  fb_message  VARCHAR(300) NOT NULL,
  fb_createdat DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (fb_id),
  KEY ix_fb_user (user_id),
  KEY ix_fb_content (cont_id),
  CONSTRAINT fk_fb_user FOREIGN KEY (user_id)
    REFERENCES tbl_user (user_id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_fb_content FOREIGN KEY (cont_id)
    REFERENCES tbl_content (cont_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- user_id is NULLABLE on purpose: Level 1 lets a Visitor reach published
-- content without an account, so a visitor must be able to subscribe with an
-- email alone. Unsubscribing sets a status rather than deleting the row, so a
-- later import cannot mail someone who opted out.
CREATE TABLE tbl_subscriber (
  sub_id        INT(15)     NOT NULL AUTO_INCREMENT,
  user_id       INT(15)         NULL,
  sub_email     VARCHAR(60) NOT NULL,
  sub_status    ENUM('active','unsubscribed') NOT NULL DEFAULT 'active',
  sub_createdat DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (sub_id),
  UNIQUE KEY uq_sub_email (sub_email),
  KEY ix_sub_user (user_id),
  CONSTRAINT fk_sub_user FOREIGN KEY (user_id)
    REFERENCES tbl_user (user_id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- A user attends many events and an event has many attendees: the notation
-- itself forces this third table. evreg_linksent lets 12.4 see who has already
-- been sent the meeting link, so a resend does not mail everyone twice.
CREATE TABLE tbl_eventregistration (
  evreg_id       INT(15)   NOT NULL AUTO_INCREMENT,
  event_id       INT(15)   NOT NULL,
  user_id        INT(15)   NOT NULL,
  evreg_date     DATETIME  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  evreg_linksent TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (evreg_id),
  UNIQUE KEY uq_evreg_pair (event_id, user_id),
  KEY ix_evreg_user (user_id),
  CONSTRAINT fk_evreg_event FOREIGN KEY (event_id)
    REFERENCES tbl_event (event_id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_evreg_user FOREIGN KEY (user_id)
    REFERENCES tbl_user (user_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Many-to-many again — but the stronger reason is enroll_accessgranted:
-- access is a property of the user-course pairing, not of either one alone.
-- The unique key enforces Table 4.8's exception, "already enrolled".
CREATE TABLE tbl_enrollment (
  enroll_id            INT(15)   NOT NULL AUTO_INCREMENT,
  user_id              INT(15)   NOT NULL,
  course_id            INT(15)   NOT NULL,
  enroll_date          DATETIME  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  enroll_status        ENUM('active','completed') NOT NULL DEFAULT 'active',
  enroll_accessgranted TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (enroll_id),
  UNIQUE KEY uq_enroll_pair (user_id, course_id),
  KEY ix_enroll_course (course_id),
  CONSTRAINT fk_enroll_user FOREIGN KEY (user_id)
    REFERENCES tbl_user (user_id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_enroll_course FOREIGN KEY (course_id)
    REFERENCES tbl_course (course_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- ============================================================================
--  SECTION 3 — SCHEDULING
-- ============================================================================

-- The buffer between a customer who books and an admin who decides later.
-- Three preferred slots is a fixed business rule, so it is enforced by the
-- column count rather than by application code.
CREATE TABLE tbl_appointment (
  app_id              INT(15)     NOT NULL AUTO_INCREMENT,
  user_id             INT(15)     NOT NULL,
  app_date            DATE        NOT NULL,
  app_timeslot1       TIME        NOT NULL,
  app_timeslot2       TIME            NULL,
  app_timeslot3       TIME            NULL,
  app_approvedtime    TIME            NULL,
  app_status          ENUM('pending','approved','rejected','cancelled','completed')
                                  NOT NULL DEFAULT 'pending',
  app_meetinglink     VARCHAR(60)     NULL,
  app_rejectionreason VARCHAR(60)     NULL,
  app_createdat       DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (app_id),
  KEY ix_app_user (user_id),
  KEY ix_app_date (app_date, app_status),
  CONSTRAINT fk_app_user FOREIGN KEY (user_id)
    REFERENCES tbl_user (user_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- The admin blocks a date SO THAT no appointment exists on it. If the block
-- were a column on tbl_appointment, blocking an empty day would be impossible
-- — which is the entire purpose of the feature.
CREATE TABLE tbl_blockedschedule (
  block_id        INT(15)   NOT NULL AUTO_INCREMENT,
  user_id         INT(15)   NOT NULL,
  app_id          INT(15)       NULL,
  block_date      DATE      NOT NULL,
  block_starttime TIME          NULL,
  block_endtime   TIME          NULL,
  block_wholeday  TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (block_id),
  KEY ix_block_user (user_id),
  KEY ix_block_app (app_id),
  KEY ix_block_date (block_date),
  CONSTRAINT fk_block_user FOREIGN KEY (user_id)
    REFERENCES tbl_user (user_id) ON DELETE CASCADE ON UPDATE CASCADE,
  -- A blocked slot belongs with the appointments, not with the inquiries:
  -- approving an appointment blocks the slot it takes, and app_id says which
  -- appointment did the blocking. It is nullable because the admin also
  -- blocks dates that no appointment asked for — a holiday, a leave day —
  -- and those rows have no appointment behind them.
  CONSTRAINT fk_block_appointment FOREIGN KEY (app_id)
    REFERENCES tbl_appointment (app_id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- ============================================================================
--  SECTION 4 — INQUIRIES
-- ============================================================================

-- The queue. inq_response holds what the admin actually replied — without it,
-- 14.3 SEND RESPONSE would be writing something the store cannot hold.
CREATE TABLE tbl_inquiry (
  inq_id           INT(15)      NOT NULL AUTO_INCREMENT,
  user_id          INT(15)      NOT NULL,
  inq_reason       ENUM('Consulting Mgmt','Corporate Training','Speaking','Others')
                                NOT NULL DEFAULT 'Others',
  inq_message      VARCHAR(500) NOT NULL,
  inq_response     VARCHAR(1000)    NULL,
  inq_status       ENUM('new','addressed') NOT NULL DEFAULT 'new',
  inq_datereceived DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (inq_id),
  KEY ix_inq_user (user_id),
  KEY ix_inq_status (inq_status),
  CONSTRAINT fk_inq_user FOREIGN KEY (user_id)
    REFERENCES tbl_user (user_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- ============================================================================
--  SECTION 5 — ENGAGEMENTS AND MONEY
-- ============================================================================

-- The engagement: the unit the consulting business is organised around, what
-- the customer sees on Track Progress, and what invoices are raised against.
CREATE TABLE tbl_project (
  proj_id         INT(15)      NOT NULL AUTO_INCREMENT,
  user_id         INT(15)      NOT NULL,
  proj_title      VARCHAR(60)  NOT NULL,
  proj_summary    VARCHAR(300)     NULL,
  proj_uploadedby VARCHAR(60)      NULL,
  proj_status     ENUM('draft','active','completed') NOT NULL DEFAULT 'draft',
  proj_createdat  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (proj_id),
  KEY ix_proj_user (user_id),
  CONSTRAINT fk_proj_user FOREIGN KEY (user_id)
    REFERENCES tbl_user (user_id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Two different roles upload to the same project: the admin adds project
-- files, the accountant attaches the contract. A single filename column would
-- let the second upload silently destroy the first — and Levels 0, 1 and 2 all
-- carry a flow called DOCUMENT LIST, which one column cannot produce.
CREATE TABLE tbl_projectdocument (
  doc_id        INT(15)     NOT NULL AUTO_INCREMENT,
  proj_id       INT(15)     NOT NULL,
  user_id       INT(15)     NOT NULL,
  doc_filename  VARCHAR(60) NOT NULL,
  doc_type      ENUM('project file','contract') NOT NULL DEFAULT 'project file',
  doc_createdat DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (doc_id),
  KEY ix_doc_project (proj_id),
  KEY ix_doc_user (user_id),
  CONSTRAINT fk_doc_project FOREIGN KEY (proj_id)
    REFERENCES tbl_project (proj_id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_doc_user FOREIGN KEY (user_id)
    REFERENCES tbl_user (user_id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- The bill raised against an engagement. inv_settledamount and
-- inv_balanceamount only make sense if an invoice can be PARTLY settled, which
-- means more than one payment — which is why the foreign key sits on
-- tbl_payment and not here.
CREATE TABLE tbl_invoice (
  inv_id             INT(15)       NOT NULL AUTO_INCREMENT,
  user_id            INT(15)       NOT NULL,
  proj_id            INT(15)           NULL,
  inv_duedate        DATE          NOT NULL,
  inv_totalamount    DECIMAL(10,2) NOT NULL,
  inv_settledamount  DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  inv_balanceamount  DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  inv_status         ENUM('sent','paid','void') NOT NULL DEFAULT 'sent',
  inv_description    VARCHAR(300)      NULL,
  inv_createdat      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  inv_createdby      VARCHAR(60)       NULL,
  PRIMARY KEY (inv_id),
  KEY ix_inv_user (user_id),
  KEY ix_inv_project (proj_id),
  CONSTRAINT fk_inv_user FOREIGN KEY (user_id)
    REFERENCES tbl_user (user_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_inv_project FOREIGN KEY (proj_id)
    REFERENCES tbl_project (proj_id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- One row per movement of money, whichever rail it came in on, so the
-- accountant reconciles from a single ledger.
--
-- enroll_id and inv_id are both nullable and EXACTLY ONE is set: a payment
-- settles either a course enrolment or an engagement invoice, never both and
-- never neither. Crow's foot notation cannot draw an exclusive arc, so the
-- rule is enforced here by chk_payment_target.
CREATE TABLE tbl_payment (
  pay_id             INT(15)       NOT NULL AUTO_INCREMENT,
  user_id            INT(15)       NOT NULL,
  enroll_id          INT(15)           NULL,
  inv_id             INT(15)           NULL,
  pay_amount         DECIMAL(10,2) NOT NULL,
  pay_referencenumber VARCHAR(16)  NOT NULL,
  pay_prooffilename  VARCHAR(60)       NULL,
  pay_date           DATE          NOT NULL,
  pay_paymentmethod  ENUM('Gcash','Maya','Bank Transfer','Cash') NOT NULL,
  pay_status         ENUM('pending','verified') NOT NULL DEFAULT 'pending',
  PRIMARY KEY (pay_id),
  KEY ix_pay_user (user_id),
  KEY ix_pay_enroll (enroll_id),
  KEY ix_pay_invoice (inv_id),
  CONSTRAINT fk_pay_user FOREIGN KEY (user_id)
    REFERENCES tbl_user (user_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_pay_enroll FOREIGN KEY (enroll_id)
    REFERENCES tbl_enrollment (enroll_id) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_pay_invoice FOREIGN KEY (inv_id)
    REFERENCES tbl_invoice (inv_id) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT chk_payment_target CHECK (
    (enroll_id IS NOT NULL AND inv_id IS NULL)
    OR
    (enroll_id IS NULL AND inv_id IS NOT NULL)
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- ============================================================================
--  SECTION 6 — SAMPLE DATA
--  Delete everything below this line if you want an empty database.
--  Passwords are placeholder hashes, not real credentials.
-- ============================================================================

INSERT INTO tbl_user
  (user_fname, user_mname, user_sname, user_email, user_password, user_role, user_isverified)
VALUES
  ('Tina',  'S', 'Sioson',    'tina@mcpsconsulting.test',    '$2y$10$placeholderhashplaceholderhashplaceholderhashAAA', 'admin',      1),
  ('Wesly', 'O', 'Dela Cruz', 'wesly@mcpsconsulting.test',   '$2y$10$placeholderhashplaceholderhashplaceholderhashBBB', 'accountant', 1),
  ('Maria', 'L', 'Santos',    'maria.santos@example.test',   '$2y$10$placeholderhashplaceholderhashplaceholderhashCCC', 'customer',   1),
  ('Jose',  NULL,'Reyes',     'jose.reyes@example.test',     '$2y$10$placeholderhashplaceholderhashplaceholderhashDDD', 'customer',   0);

INSERT INTO tbl_category (cat_name) VALUES
  ('Leadership'), ('Corporate Training'), ('Organizational Development');

INSERT INTO tbl_content (user_id, cont_type, cont_title, cont_desc, cont_body, cont_pubdate, cont_createdby)
VALUES
  (1, 'newsletter', 'Building Teams That Last',
      'Our October issue on retention.',
      'Retention is not a perk problem. It is a management problem...',
      '2026-08-01', 'Tina Sioson'),
  (1, 'article', 'Five Signs Your Org Chart Is Wrong',
      'A short diagnostic for growing firms.',
      'When every decision routes through one person, the chart is a formality...',
      '2026-08-10', 'Tina Sioson');

INSERT INTO tbl_event (user_id, event_name, event_desc, event_date, event_link)
VALUES
  (1, 'HR Foundations Webinar', 'A two-hour introduction for small firms.',
      '2026-09-12', 'https://meet.example.test/hr-foundations');

INSERT INTO tbl_course
  (user_id, cat_id, course_title, course_desc, course_difficultylevel,
   course_duration, course_tier, course_price)
VALUES
  (1, 1, 'Coaching for First-Time Managers', 'Six modules on practical coaching.',
      'Beginner', 6, 'premium', 4500.00),
  (1, 2, 'Workplace Communication Basics', 'A free primer.',
      'Beginner', 3, 'free', NULL);

INSERT INTO tbl_subscriber (user_id, sub_email) VALUES
  (3,    'maria.santos@example.test'),
  (NULL, 'anonymous.visitor@example.test');   -- a Visitor, no account

INSERT INTO tbl_feedback (user_id, cont_id, fb_message) VALUES
  (3, 1, 'This matched exactly what we are seeing in our team.'),
  (4, 1, 'Would love a follow-up on remote teams.');   -- two comments, one article

INSERT INTO tbl_eventregistration (event_id, user_id, evreg_linksent) VALUES
  (1, 3, 1),
  (1, 4, 0);   -- two registrants, one event

-- Free course: access granted immediately.
INSERT INTO tbl_enrollment (user_id, course_id, enroll_accessgranted) VALUES
  (3, 2, 1);
-- Premium course: enrolment first, access withheld until payment clears.
INSERT INTO tbl_enrollment (user_id, course_id, enroll_accessgranted) VALUES
  (3, 1, 0);

INSERT INTO tbl_appointment
  (user_id, app_date, app_timeslot1, app_timeslot2, app_timeslot3, app_status)
VALUES
  (3, '2026-09-03', '09:00:00', '13:00:00', '15:30:00', 'pending');

INSERT INTO tbl_blockedschedule (user_id, block_date, block_wholeday, block_starttime, block_endtime)
VALUES
  (1, '2026-09-05', 1, NULL, NULL),            -- whole day closed
  (1, '2026-09-08', 0, '13:00:00', '17:00:00');-- afternoon only

INSERT INTO tbl_inquiry (user_id, inq_reason, inq_message, inq_status) VALUES
  (4, 'Corporate Training', 'Do you run sessions for teams under ten people?', 'new'),
  (3, 'Speaking', 'Are you available for a November conference?', 'addressed');
UPDATE tbl_inquiry
   SET inq_response = 'Yes — we run half-day sessions for teams of six upward.'
 WHERE inq_status = 'addressed';

INSERT INTO tbl_project (user_id, proj_title, proj_summary, proj_uploadedby, proj_status)
VALUES
  (3, 'Santos Retail — OD Review', 'Quarter-long organisational review.',
      'Tina Sioson', 'active');

-- Two documents on one project, uploaded by two different roles.
INSERT INTO tbl_projectdocument (proj_id, user_id, doc_filename, doc_type) VALUES
  (1, 1, 'santos-scope-of-work.pdf', 'project file'),
  (1, 2, 'santos-signed-contract.pdf', 'contract');

INSERT INTO tbl_invoice
  (user_id, proj_id, inv_duedate, inv_totalamount, inv_settledamount,
   inv_balanceamount, inv_status, inv_description, inv_createdby)
VALUES
  (3, 1, '2026-09-30', 60000.00, 20000.00, 40000.00, 'sent',
      'Phase 1 of 3 — discovery and interviews.', 'Wesly Dela Cruz');

-- One invoice, two instalments: the reason the key sits on the payment.
INSERT INTO tbl_payment
  (user_id, enroll_id, inv_id, pay_amount, pay_referencenumber,
   pay_date, pay_paymentmethod, pay_status)
VALUES
  (3, NULL, 1, 20000.00, 'GC2026080100123', '2026-08-14', 'Gcash', 'verified'),
  (3, NULL, 1, 15000.00, 'MY2026082200456', '2026-08-22', 'Maya',  'pending');

-- A course payment instead: enroll_id set, inv_id null.
INSERT INTO tbl_payment
  (user_id, enroll_id, inv_id, pay_amount, pay_referencenumber,
   pay_date, pay_paymentmethod, pay_status)
VALUES
  (3, 2, NULL, 4500.00, 'GC2026081500789', '2026-08-15', 'Gcash', 'pending');


-- ============================================================================
--  Quick checks — run these in the SQL tab to see the model working.
-- ============================================================================
-- Sixteen tables:
--   SHOW TABLES;
--
-- The invoice balance derived from its payments, not typed in:
--   SELECT i.inv_id, i.inv_totalamount,
--          COALESCE(SUM(CASE WHEN p.pay_status='verified' THEN p.pay_amount END),0) AS settled,
--          i.inv_totalamount
--            - COALESCE(SUM(CASE WHEN p.pay_status='verified' THEN p.pay_amount END),0) AS balance
--     FROM tbl_invoice i LEFT JOIN tbl_payment p ON p.inv_id = i.inv_id
--    GROUP BY i.inv_id;
--
-- Two documents on one project:
--   SELECT proj_id, doc_type, doc_filename FROM tbl_projectdocument;
--
-- The exclusive-or rule rejecting a bad row (this SHOULD fail):
--   INSERT INTO tbl_payment (user_id, pay_amount, pay_referencenumber, pay_date,
--                            pay_paymentmethod)
--   VALUES (3, 100.00, 'BAD001', '2026-08-24', 'Cash');


-- ============================================================================
--  SECTION 7 — ADDED AFTER THE DEFENCE
--
--  Everything above is the sixteen-table ERD as drawn in Figure 4.19. What
--  follows is what the system grew afterwards, kept in its own section so the
--  figure and the schema can still be compared line by line.
--
--    * the meeting plan an engagement is delivered through
--    * the course builder: a course holds lessons, a lesson holds sections,
--      and a multiple-choice section holds its options
--    * one row per admin-flippable switch
--    * a sales view over the ledger
-- ============================================================================


-- ── The meeting plan ────────────────────────────────────────────────────────
-- A contract buys a number of sessions. That number lives on the project and
-- never moves; the rows below are what is actually scheduled, and there can be
-- more of them once a missed session is made up. Keeping the two apart is the
-- point: ten contracted, two missed, twelve scheduled still means ten owed.
ALTER TABLE tbl_project
  ADD COLUMN proj_contractedmeetings INT(4) NOT NULL DEFAULT 0
  AFTER proj_status;

CREATE TABLE tbl_meeting (
  meet_id                 INT(15)      NOT NULL AUTO_INCREMENT,
  proj_id                 INT(15)      NOT NULL,
  meet_sequence           INT(4)       NOT NULL,
  meet_title              VARCHAR(150)     NULL,
  meet_scheduledat        DATETIME         NULL,
  -- Null until the session has happened and someone has said what happened.
  meet_attendance         ENUM('present','no_show') NULL,
  meet_attendancemarkedat DATETIME         NULL,
  meet_attendancemarkedby VARCHAR(120)     NULL,
  -- Set when this session exists to make up for one the client missed.
  meet_replacesid         INT(15)          NULL,
  meet_minutes            TEXT             NULL,
  meet_aisummary          TEXT             NULL,
  -- Sharing the write-up fixes the text. Files may still be added after.
  meet_minuteslocked      TINYINT(1)   NOT NULL DEFAULT 0,
  meet_createdat          DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (meet_id),
  -- One row per position per project: a double-click cannot inflate the plan.
  UNIQUE KEY uq_meeting_sequence (proj_id, meet_sequence),
  KEY ix_meeting_project (proj_id),
  KEY ix_meeting_scheduled (meet_scheduledat),
  CONSTRAINT fk_meeting_project FOREIGN KEY (proj_id)
    REFERENCES tbl_project (proj_id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_meeting_replaces FOREIGN KEY (meet_replacesid)
    REFERENCES tbl_meeting (meet_id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- A document is shared *at* a session — the deck from the second, the minutes
-- of the fourth. NULL keeps its meaning: the contract belongs to the whole
-- engagement and to no single meeting. ON DELETE SET NULL because removing a
-- meeting must not take the paperwork shared at it along with it.
ALTER TABLE tbl_projectdocument
  ADD COLUMN meet_id INT(15) NULL AFTER proj_id,
  ADD KEY ix_projectdocument_meeting (meet_id),
  ADD CONSTRAINT fk_projectdocument_meeting FOREIGN KEY (meet_id)
    REFERENCES tbl_meeting (meet_id) ON DELETE SET NULL ON UPDATE CASCADE;


-- ── The course builder ──────────────────────────────────────────────────────
-- A course holds lessons; a lesson holds sections; a section is one block of
-- teaching — a passage of text, a file, or a question. Three tables rather
-- than one because a lesson genuinely has an order to it: a video sits in the
-- middle with commentary above and below it, and that is a sequence of rows,
-- not one column with everything crammed into it.
ALTER TABLE tbl_course
  ADD COLUMN course_status ENUM('draft','published') NOT NULL DEFAULT 'draft'
    AFTER course_tier,
  ADD COLUMN course_coverimage VARCHAR(255) NULL AFTER course_status,
  ADD COLUMN course_publishedat DATETIME NULL AFTER course_coverimage;

CREATE TABLE tbl_courselesson (
  lesson_id        INT(15)      NOT NULL AUTO_INCREMENT,
  course_id        INT(15)      NOT NULL,
  lesson_title     VARCHAR(150) NOT NULL,
  -- Which page of the course this is.
  lesson_sequence  INT(4)       NOT NULL DEFAULT 1,
  lesson_createdat DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (lesson_id),
  UNIQUE KEY uq_lesson_sequence (course_id, lesson_sequence),
  KEY ix_lesson_course (course_id),
  CONSTRAINT fk_lesson_course FOREIGN KEY (course_id)
    REFERENCES tbl_course (course_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE tbl_coursesection (
  sect_id       INT(15)      NOT NULL AUTO_INCREMENT,
  lesson_id     INT(15)      NOT NULL,
  sect_title    VARCHAR(150)     NULL,
  sect_type     ENUM('description','file','multiplechoice') NOT NULL,
  -- Used by description; holds the prompt of the question for multiplechoice.
  sect_body     TEXT             NULL,
  -- Used by file. The bytes live on disk; the row records what and where.
  sect_filename VARCHAR(255)     NULL,
  sect_filetype VARCHAR(100)     NULL,
  sect_filesize INT(11)          NULL,
  sect_sequence INT(4)       NOT NULL DEFAULT 1,
  PRIMARY KEY (sect_id),
  UNIQUE KEY uq_section_sequence (lesson_id, sect_sequence),
  KEY ix_section_lesson (lesson_id),
  CONSTRAINT fk_section_lesson FOREIGN KEY (lesson_id)
    REFERENCES tbl_courselesson (lesson_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- One row per choice. A column of comma-separated options would turn "which
-- one did they pick" into a string search instead of a join.
CREATE TABLE tbl_sectionoption (
  opt_id        INT(15)      NOT NULL AUTO_INCREMENT,
  sect_id       INT(15)      NOT NULL,
  opt_text      VARCHAR(300) NOT NULL,
  opt_iscorrect TINYINT(1)   NOT NULL DEFAULT 0,
  opt_sequence  INT(4)       NOT NULL DEFAULT 1,
  PRIMARY KEY (opt_id),
  KEY ix_option_section (sect_id),
  CONSTRAINT fk_option_section FOREIGN KEY (sect_id)
    REFERENCES tbl_coursesection (sect_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- ── Runtime switches ────────────────────────────────────────────────────────
-- One row per thing an admin can turn on or off without a redeploy. Today
-- that is the optional AI layer, which ships off.
CREATE TABLE tbl_setting (
  setting_key       VARCHAR(60)  NOT NULL,
  setting_value     VARCHAR(255) NOT NULL,
  setting_updatedat DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
                                 ON UPDATE CURRENT_TIMESTAMP,
  setting_updatedby VARCHAR(120)     NULL,
  PRIMARY KEY (setting_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO tbl_setting (setting_key, setting_value)
VALUES ('ai_enabled', 'false');


-- ── Sales ───────────────────────────────────────────────────────────────────
--  A VIEW, not a table, and that is the modelling decision worth defending.
--
--  A sale is not a separate fact the system records — it is a payment that
--  cleared. Copying verified payments into a tbl_sales would create a second
--  place for the same money to live, and the two would disagree the first
--  time a payment was corrected in one and not the other. Process 15.0 in
--  the DFD reads the payment and invoice stores for exactly this reason: it
--  generates a report, it does not keep a ledger of its own.
--
--  It behaves like a table for reading — SELECT * FROM vw_sales — and appears
--  in the phpMyAdmin sidebar alongside the tables.
CREATE OR REPLACE VIEW vw_sales AS
SELECT
  p.pay_id                                 AS sale_id,
  p.pay_date                               AS sale_date,
  YEAR(p.pay_date)                         AS sale_year,
  MONTH(p.pay_date)                        AS sale_month,
  DATE_FORMAT(p.pay_date, '%Y-%m')         AS sale_period,
  p.user_id                                AS user_id,
  CONCAT(u.user_fname, ' ', u.user_sname)  AS sale_customer,
  p.inv_id                                 AS inv_id,
  e.course_id                              AS course_id,
  COALESCE(c.course_title, 'Engagement')   AS sale_item,
  -- A payment settles either an enrollment or an invoice, never both:
  -- tbl_payment carries a CHECK constraint saying exactly that, so this
  -- CASE is total rather than merely likely.
  CASE
    WHEN p.enroll_id IS NOT NULL THEN 'Course'
    WHEN p.inv_id    IS NOT NULL THEN 'Engagement'
    ELSE 'Other'
  END                                      AS sale_source,
  p.pay_paymentmethod                      AS sale_method,
  p.pay_amount                             AS sale_amount
FROM tbl_payment p
LEFT JOIN tbl_user       u ON u.user_id   = p.user_id
-- A course is reached through the enrollment the payment settles; there is
-- no course_id on tbl_payment, and assuming one is how this view first
-- failed to import.
LEFT JOIN tbl_enrollment e ON e.enroll_id = p.enroll_id
LEFT JOIN tbl_course     c ON c.course_id = e.course_id
-- Only money that actually cleared. A pending payment is not a sale.
WHERE p.pay_status = 'verified';


-- ============================================================================
--  Queries for the new sections — paste these into the SQL tab.
-- ============================================================================
-- Every sale, newest first:
--   SELECT * FROM vw_sales ORDER BY sale_date DESC;
--
-- The monthly sales report the accountant exports:
--   SELECT sale_period, COUNT(*) AS transactions, SUM(sale_amount) AS net
--     FROM vw_sales GROUP BY sale_period ORDER BY sale_period;
--
-- Sales split by what was sold:
--   SELECT sale_source, COUNT(*) AS transactions, SUM(sale_amount) AS net
--     FROM vw_sales GROUP BY sale_source;
--
-- How far along an engagement is: delivered over contracted, the same
-- arithmetic the progress bar on the project lead shows.
--   SELECT pr.proj_id, pr.proj_title,
--          pr.proj_contractedmeetings AS contracted,
--          SUM(m.meet_attendance = 'present') AS delivered,
--          SUM(m.meet_attendance = 'no_show') AS missed
--     FROM tbl_project pr
--     LEFT JOIN tbl_meeting m ON m.proj_id = pr.proj_id
--    GROUP BY pr.proj_id;
--
-- A course with its lessons and how many sections each one holds:
--   SELECT c.course_title, l.lesson_sequence, l.lesson_title,
--          COUNT(s.sect_id) AS sections
--     FROM tbl_course c
--     JOIN tbl_courselesson l ON l.course_id = c.course_id
--     LEFT JOIN tbl_coursesection s ON s.lesson_id = l.lesson_id
--    GROUP BY c.course_id, l.lesson_id
--    ORDER BY c.course_title, l.lesson_sequence;


-- ============================================================================
--  SECTION 8 — SAMPLE DATA FOR THE NEW TABLES
--  Delete this section if you want the new tables empty.
-- ============================================================================

-- ── A course being built ────────────────────────────────────────────────────
-- Draft, so it is still editable and deletable. One lesson holding three
-- sections in order: a passage of text, then a video, then a question — which
-- is the whole point of sections being rows. A single "content" column could
-- not put commentary above a video and a quiz below it.
INSERT INTO tbl_course
  (user_id, cat_id, course_title, course_desc, course_difficultylevel,
   course_duration, course_tier, course_status, course_price)
VALUES
  (2, 1, 'Feedback Fluency', 'Giving feedback people can act on',
   'Beginner', 180, 'premium', 'draft', 1500.00);
SET @course := LAST_INSERT_ID();

INSERT INTO tbl_courselesson (course_id, lesson_title, lesson_sequence)
VALUES (@course, 'Why feedback fails', 1);
SET @lesson := LAST_INSERT_ID();

INSERT INTO tbl_coursesection
  (lesson_id, sect_title, sect_type, sect_body, sect_sequence)
VALUES
  (@lesson, 'The setup', 'description',
   'Most feedback is about the person giving it.', 1);

INSERT INTO tbl_coursesection
  (lesson_id, sect_title, sect_type, sect_filename, sect_filetype, sect_sequence)
VALUES
  (@lesson, 'Watch this first', 'file', 'intro.mp4', 'video/mp4', 2);

INSERT INTO tbl_coursesection
  (lesson_id, sect_title, sect_type, sect_body, sect_sequence)
VALUES
  (@lesson, 'Check yourself', 'multiplechoice',
   'What makes feedback actionable?', 3);
SET @quiz := LAST_INSERT_ID();

INSERT INTO tbl_sectionoption (sect_id, opt_text, opt_iscorrect, opt_sequence)
VALUES
  (@quiz, 'It names a specific behaviour', 1, 1),
  (@quiz, 'It is wrapped in two compliments', 0, 2),
  (@quiz, 'It is delivered in writing', 0, 3);

-- A second page, because a course with two lessons is the case the single
-- table could not have held.
INSERT INTO tbl_courselesson (course_id, lesson_title, lesson_sequence)
VALUES (@course, 'Running the conversation', 2);
SET @lesson2 := LAST_INSERT_ID();

INSERT INTO tbl_coursesection
  (lesson_id, sect_title, sect_type, sect_body, sect_sequence)
VALUES
  (@lesson2, 'Opening', 'description',
   'Say what you saw before you say what you thought.', 1);


-- ── An engagement being delivered ───────────────────────────────────────────
-- Four contracted sessions: two delivered, one missed, and a replacement
-- added so the client still receives the four they agreed to. Progress is
-- delivered over contracted — 2 of 4 — and the replacement does not raise
-- the denominator, which is the reason the two numbers are kept apart.
UPDATE tbl_project SET proj_contractedmeetings = 4 WHERE proj_id = 1;

INSERT INTO tbl_meeting
  (proj_id, meet_sequence, meet_title, meet_scheduledat, meet_attendance,
   meet_attendancemarkedat, meet_attendancemarkedby, meet_minutes,
   meet_minuteslocked)
VALUES
  (1, 1, 'Kickoff and diagnostics', '2026-07-22 10:00:00', 'present',
   '2026-07-23 09:00:00', 'Coach Tina Sioson',
   'Agreed the scope and the cadence. Cohort list to follow.', 1),
  (1, 2, 'Module one', '2026-08-05 10:00:00', 'present',
   '2026-08-06 09:00:00', 'Coach Tina Sioson', NULL, 0),
  (1, 3, NULL, '2026-08-19 10:00:00', 'no_show',
   '2026-08-20 09:00:00', 'Coach Tina Sioson', NULL, 0),
  (1, 4, NULL, '2026-09-16 10:00:00', NULL, NULL, NULL, NULL, 0);

-- The make-up session for the one that was missed. It points at the meeting
-- it stands in for, so the record says why it exists.
INSERT INTO tbl_meeting
  (proj_id, meet_sequence, meet_title, meet_replacesid)
VALUES
  (1, 5, 'Replacement for 3rd meeting',
   (SELECT meet_id FROM (SELECT meet_id FROM tbl_meeting
                          WHERE proj_id = 1 AND meet_sequence = 3) AS m));


-- ============================================================================
--  Check the sample data — paste into the SQL tab.
-- ============================================================================
-- The engagement's progress, the same figure the console shows:
--   SELECT pr.proj_title,
--          pr.proj_contractedmeetings                AS contracted,
--          SUM(m.meet_attendance = 'present')        AS delivered,
--          SUM(m.meet_attendance = 'no_show')        AS missed,
--          COUNT(m.meet_id)                          AS scheduled,
--          ROUND(100 * SUM(m.meet_attendance = 'present')
--                / pr.proj_contractedmeetings)       AS percent
--     FROM tbl_project pr
--     JOIN tbl_meeting m ON m.proj_id = pr.proj_id
--    WHERE pr.proj_id = 1
--    GROUP BY pr.proj_id;
--
-- Note scheduled (5) exceeds contracted (4): the replacement lets the client
-- still receive four, without four becoming five.
--
-- The course as an author sees it, in order:
--   SELECT l.lesson_sequence AS page, l.lesson_title,
--          s.sect_sequence   AS pos, s.sect_type, s.sect_title,
--          COALESCE(s.sect_body, s.sect_filename) AS content
--     FROM tbl_courselesson l
--     JOIN tbl_coursesection s ON s.lesson_id = l.lesson_id
--    ORDER BY l.lesson_sequence, s.sect_sequence;
--
-- The quiz and its options:
--   SELECT s.sect_body AS question, o.opt_text, o.opt_iscorrect
--     FROM tbl_coursesection s
--     JOIN tbl_sectionoption o ON o.sect_id = s.sect_id
--    WHERE s.sect_type = 'multiplechoice'
--    ORDER BY o.opt_sequence;
