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
  block_date      DATE      NOT NULL,
  block_starttime TIME          NULL,
  block_endtime   TIME          NULL,
  block_wholeday  TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (block_id),
  KEY ix_block_user (user_id),
  KEY ix_block_date (block_date),
  CONSTRAINT fk_block_user FOREIGN KEY (user_id)
    REFERENCES tbl_user (user_id) ON DELETE CASCADE ON UPDATE CASCADE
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
