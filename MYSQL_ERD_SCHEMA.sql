-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║  MCPS Consulting — data dictionary as MySQL, for XAMPP               ║
-- ║                                                                      ║
-- ║  Ten tables with the tbl_ prefix, matching the revised hand-drawn    ║
-- ║  ERD. Import this and phpMyAdmin's Designer draws the diagram from   ║
-- ║  the foreign keys.                                                   ║
-- ║                                                                      ║
-- ║  ⚠ This is NOT the application's database. The running platform is   ║
-- ║  on Postgres/Supabase — see SUPABASE_SETUP.sql. This one matches     ║
-- ║  what the paper documents and defends.                               ║
-- ║                                                                      ║
-- ║  ── How to use ─────────────────────────────────────────────────     ║
-- ║  1. Start Apache + MySQL in the XAMPP control panel                  ║
-- ║  2. Open http://localhost/phpmyadmin                                 ║
-- ║  3. Import tab → choose this file → Go                               ║
-- ║  4. Pick mcps_consulting → Designer                                  ║
-- ║                                                                      ║
-- ║  ── What changed from the hand-drawn version ───────────────────     ║
-- ║  Three foreign keys were wrong and are corrected here; each is       ║
-- ║  marked ✎ FIXED at the table it affects. Lost fields are marked      ║
-- ║  ✎ RESTORED. Two tables are new: tbl_category, which the drawing     ║
-- ║  referenced but never defined, and tbl_subscriber, which the DFD     ║
-- ║  needs and the drawing had nowhere to put.                           ║
-- ╚══════════════════════════════════════════════════════════════════════╝

CREATE DATABASE IF NOT EXISTS mcps_consulting
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;

USE mcps_consulting;

-- Child-first, so foreign keys never block a re-import.
DROP TABLE IF EXISTS tbl_payment;
DROP TABLE IF EXISTS tbl_invoice;
DROP TABLE IF EXISTS tbl_project;
DROP TABLE IF EXISTS tbl_subscriber;
DROP TABLE IF EXISTS tbl_registerevent;
DROP TABLE IF EXISTS tbl_content;
DROP TABLE IF EXISTS tbl_inquiry;
DROP TABLE IF EXISTS tbl_blockschedule;
DROP TABLE IF EXISTS tbl_appointment;
DROP TABLE IF EXISTS tbl_course;
DROP TABLE IF EXISTS tbl_category;
DROP TABLE IF EXISTS tbl_user;
-- Old un-prefixed tables from the first pass.
DROP TABLE IF EXISTS invoice_records;
DROP TABLE IF EXISTS project_records;
DROP TABLE IF EXISTS inquiry_records;
DROP TABLE IF EXISTS payment_records;
DROP TABLE IF EXISTS appointment_records;
DROP TABLE IF EXISTS newsletter_event_records;
DROP TABLE IF EXISTS course_records;
DROP TABLE IF EXISTS user_records;


-- ─── tbl_user ──────────────────────────────────────────────────────────
-- The hub. Every other table records something a person did.
CREATE TABLE tbl_user (
  user_id        INT AUTO_INCREMENT PRIMARY KEY,
  user_fname     VARCHAR(100)  NOT NULL,
  user_gname     VARCHAR(100),
  user_sname     VARCHAR(100)  NOT NULL,
  user_email     VARCHAR(255)  NOT NULL,
  user_password  VARCHAR(255)  NOT NULL COMMENT 'Hashed, never plain',
  user_role      ENUM('customer','admin','accountant') NOT NULL DEFAULT 'customer',
  user_createdat DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_email (user_email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COMMENT='D1 — accounts for customers and staff';


-- ─── tbl_category ──────────────────────────────────────────────────────
-- ✎ NEW. The drawing gave tbl_course a category_id foreign key but never
-- defined what it pointed at, so the key could not be created at all.
CREATE TABLE tbl_category (
  cat_id   INT AUTO_INCREMENT PRIMARY KEY,
  cat_name VARCHAR(100) NOT NULL,
  cat_desc VARCHAR(255),
  UNIQUE KEY uq_cat_name (cat_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COMMENT='Course categories, referenced by tbl_course';


-- ─── tbl_course ────────────────────────────────────────────────────────
CREATE TABLE tbl_course (
  course_id              INT AUTO_INCREMENT PRIMARY KEY,
  user_id                INT           NOT NULL COMMENT 'Staff member who published it',
  cat_id                 INT                    COMMENT '✎ FIXED — now points at a real table',
  course_title           VARCHAR(255)  NOT NULL,
  course_desc            TEXT,
  course_difficultylevel ENUM('beginner','intermediate','advanced') DEFAULT 'beginner',
  course_duration        VARCHAR(50),
  course_tier            ENUM('free','premium') NOT NULL DEFAULT 'free',
  course_price           DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  course_rating          DECIMAL(3,2)           COMMENT '0.00 to 5.00 — decimal(1,1) would cap at 0.9',
  course_totalenrollee   INT           NOT NULL DEFAULT 0,
  course_createdat       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '✎ RESTORED',
  KEY idx_course_user (user_id),
  KEY idx_course_cat (cat_id),
  CONSTRAINT fk_course_user FOREIGN KEY (user_id) REFERENCES tbl_user (user_id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_course_category FOREIGN KEY (cat_id) REFERENCES tbl_category (cat_id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COMMENT='D3 — Learning Hub catalogue';


-- ─── tbl_appointment ───────────────────────────────────────────────────
-- Three preferred slots in, one approved out.
CREATE TABLE tbl_appointment (
  app_id              INT AUTO_INCREMENT PRIMARY KEY,
  user_id             INT      NOT NULL,
  app_date            DATE     NOT NULL,
  app_timeslot1       TIME     NOT NULL COMMENT 'First preference',
  app_timeslot2       TIME              COMMENT 'Second preference',
  app_timeslot3       TIME              COMMENT 'Third preference',
  app_approvedtime    TIME              COMMENT 'Which one the admin confirmed',
  app_status          ENUM('pending','approved','rejected','cancelled','completed')
                        NOT NULL DEFAULT 'pending',
  app_meetinglink     VARCHAR(255),
  app_rejectionreason TEXT,
  app_createdat       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_app_user (user_id),
  KEY idx_app_date (app_date),
  CONSTRAINT fk_app_user FOREIGN KEY (user_id) REFERENCES tbl_user (user_id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COMMENT='D2 — consultation bookings and their approval';


-- ─── tbl_blockschedule ─────────────────────────────────────────────────
-- ✎ NEW, from the app_blockschedule column on the latest drawing.
-- Blocking is a real requirement — DFD 12.3 Auto Block Schedule — but it
-- is not an appointment. A block has no attendee, no three preferred
-- slots and no approval to give; putting it on tbl_appointment would
-- mean every query that counts bookings has to remember to exclude rows
-- that were never bookings. It gets its own table.
CREATE TABLE tbl_blockschedule (
  block_id       INT AUTO_INCREMENT PRIMARY KEY,
  user_id        INT      NOT NULL COMMENT 'Staff member who closed the time',
  block_date     DATE     NOT NULL,
  block_scope    ENUM('whole day','specific time') NOT NULL DEFAULT 'whole day',
  block_time     TIME              COMMENT 'Null when the whole day is closed',
  block_reason   VARCHAR(300)      COMMENT 'Sent to anyone whose request is declined',
  block_createdat DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_block_user (user_id),
  KEY idx_block_date (block_date),
  UNIQUE KEY uq_block_slot (block_date, block_time),
  CONSTRAINT fk_block_user FOREIGN KEY (user_id) REFERENCES tbl_user (user_id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COMMENT='Time taken off the booking calendar';


-- ─── tbl_inquiry ───────────────────────────────────────────────────────
-- user_id is nullable and name/email are back: the level 1 diagram shows
-- VISITOR sending an inquiry, and a visitor has no account.
CREATE TABLE tbl_inquiry (
  inq_id            INT AUTO_INCREMENT PRIMARY KEY,
  user_id           INT               COMMENT '✎ FIXED — nullable, guests may write in',
  inq_name          VARCHAR(200) NOT NULL COMMENT '✎ RESTORED',
  inq_email         VARCHAR(255) NOT NULL COMMENT '✎ RESTORED',
  inq_reason        ENUM('Consulting Management','Corporate Training','Speaking Inquiry','Others'),
  inq_message       TEXT         NOT NULL,
  inq_adminresponse TEXT              COMMENT '✎ RESTORED',
  inq_datereceived  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  inq_dateresponded DATETIME          COMMENT '✎ RESTORED',
  KEY idx_inq_user (user_id),
  CONSTRAINT fk_inq_user FOREIGN KEY (user_id) REFERENCES tbl_user (user_id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COMMENT='D6 — contact-form messages and their replies';


-- ─── tbl_content ───────────────────────────────────────────────────────
-- Newsletters and events. The registerevent_id foreign key the drawing
-- put here has been removed: it made one article belong to one
-- registration, when an event has many registrants. The key now lives on
-- tbl_registerevent, pointing back at this table.
CREATE TABLE tbl_content (
  cont_id          INT AUTO_INCREMENT PRIMARY KEY,
  user_id          INT          NOT NULL COMMENT 'Author',
  cont_type        ENUM('newsletter','event') NOT NULL COMMENT '✎ RESTORED',
  cont_title       VARCHAR(255) NOT NULL,
  cont_desc        TEXT,
  cont_body        LONGTEXT,
  cont_eventdate   DATETIME              COMMENT 'Events only · ✎ RESTORED',
  cont_meetinglink VARCHAR(255)          COMMENT 'Events only · ✎ RESTORED',
  cont_pubdate     DATETIME,
  cont_comment     VARCHAR(300)          COMMENT 'Reader feedback on the article',
  cont_createdby   VARCHAR(150),
  KEY idx_cont_user (user_id),
  KEY idx_cont_type (cont_type),
  CONSTRAINT fk_cont_user FOREIGN KEY (user_id) REFERENCES tbl_user (user_id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COMMENT='D5a — published newsletters and events';


-- ─── tbl_registerevent ─────────────────────────────────────────────────
-- ✎ FIXED. One row per person per event. The drawing put the foreign key
-- the other way round and kept event_name, event_date and event_link
-- here, which repeats the event on every registrant. Those belong to
-- tbl_content; this table now points at it.
CREATE TABLE tbl_registerevent (
  registerevent_id INT AUTO_INCREMENT PRIMARY KEY,
  cont_id          INT      NOT NULL COMMENT '✎ FIXED — which event was registered for',
  user_id          INT               COMMENT 'Null for a guest registrant',
  reg_fullname     VARCHAR(200) NOT NULL,
  reg_email        VARCHAR(255) NOT NULL,
  reg_organization VARCHAR(255),
  reg_status       ENUM('registered','attended','cancelled') NOT NULL DEFAULT 'registered',
  reg_registeredat DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_reg_cont (cont_id),
  KEY idx_reg_user (user_id),
  UNIQUE KEY uq_reg_once (cont_id, reg_email),
  CONSTRAINT fk_reg_content FOREIGN KEY (cont_id) REFERENCES tbl_content (cont_id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_reg_user FOREIGN KEY (user_id) REFERENCES tbl_user (user_id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COMMENT='D5b — one row per registrant per event';


-- ─── tbl_subscriber ────────────────────────────────────────────────────
-- ✎ NEW. DFD 14.1 reads subscribers and feedback out of D5, and the
-- drawing had nowhere to put either.
CREATE TABLE tbl_subscriber (
  sub_id           INT AUTO_INCREMENT PRIMARY KEY,
  user_id          INT               COMMENT 'Null for a guest subscriber',
  sub_fullname     VARCHAR(200),
  sub_email        VARCHAR(255) NOT NULL,
  sub_organization VARCHAR(255),
  sub_comment      TEXT              COMMENT 'Newsletter feedback',
  sub_status       ENUM('subscribed','unsubscribed') NOT NULL DEFAULT 'subscribed',
  sub_createdat    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_sub_email (sub_email),
  KEY idx_sub_user (user_id),
  CONSTRAINT fk_sub_user FOREIGN KEY (user_id) REFERENCES tbl_user (user_id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COMMENT='D5c — newsletter subscribers and their feedback';


-- ─── tbl_project ───────────────────────────────────────────────────────
-- Prefix settled on proj_ throughout, the duplicated filename dropped,
-- and the unfinished field name resolved.
CREATE TABLE tbl_project (
  proj_id           INT AUTO_INCREMENT PRIMARY KEY,
  user_id           INT          NOT NULL,
  proj_title        VARCHAR(255) NOT NULL,
  proj_summary      TEXT,
  proj_organization VARCHAR(255)          COMMENT '✎ RESTORED',
  proj_email        VARCHAR(255)          COMMENT 'Billing contact · ✎ RESTORED',
  proj_filename     VARCHAR(255)          COMMENT 'The signed contract',
  proj_uploadedby   VARCHAR(150),
  proj_status       ENUM('draft','active','archived') NOT NULL DEFAULT 'draft',
  proj_createdat    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '✎ RESTORED',
  KEY idx_proj_user (user_id),
  CONSTRAINT fk_proj_user FOREIGN KEY (user_id) REFERENCES tbl_user (user_id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COMMENT='D7 — consulting engagements and their contracts';


-- ─── tbl_invoice ───────────────────────────────────────────────────────
-- ✎ FIXED. The pay_id foreign key the drawing put here made an invoice
-- settleable by exactly one payment, which an instalment plan cannot be.
-- The key now lives on tbl_payment.
CREATE TABLE tbl_invoice (
  inv_id             INT AUTO_INCREMENT PRIMARY KEY,
  user_id            INT           NOT NULL COMMENT 'Billed to',
  proj_id            INT           NOT NULL COMMENT 'Raised against',
  inv_number         VARCHAR(50)   NOT NULL,
  inv_date           DATE          NOT NULL COMMENT 'Issued · ✎ RESTORED',
  inv_duedate        DATE          NOT NULL,
  inv_amount         DECIMAL(12,2) NOT NULL COMMENT 'Total billed · ✎ RESTORED',
  inv_settledamount  DECIMAL(12,2) NOT NULL DEFAULT 0.00 COMMENT 'Keep in step with tbl_payment',
  inv_balanceamount  DECIMAL(12,2) NOT NULL DEFAULT 0.00 COMMENT 'inv_amount less settled',
  inv_status         ENUM('draft','sent','paid','void') NOT NULL DEFAULT 'draft',
  inv_description    TEXT,
  inv_lineitem       TEXT,
  inv_createdat      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  inv_createdby      VARCHAR(150)  NOT NULL,
  UNIQUE KEY uq_inv_number (inv_number),
  KEY idx_inv_user (user_id),
  KEY idx_inv_proj (proj_id),
  CONSTRAINT fk_inv_user FOREIGN KEY (user_id) REFERENCES tbl_user (user_id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_inv_project FOREIGN KEY (proj_id) REFERENCES tbl_project (proj_id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COMMENT='D8 — invoices raised against an engagement';


-- ─── tbl_payment ───────────────────────────────────────────────────────
-- inv_id lives here, which is what lets one invoice take several
-- payments. Both course_id and inv_id are nullable: a payment either
-- buys a course or settles an invoice, not usually both.
CREATE TABLE tbl_payment (
  pay_id              INT AUTO_INCREMENT PRIMARY KEY,
  user_id             INT           NOT NULL,
  course_id           INT                    COMMENT 'Null when it settles an invoice',
  inv_id              INT                    COMMENT '✎ FIXED — moved here from tbl_invoice',
  pay_amount          DECIMAL(12,2) NOT NULL,
  pay_referencenumber VARCHAR(100)  NOT NULL COMMENT 'Gateway ref, or OR number for cash',
  pay_date            DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  pay_paymentmethod   ENUM('gcash','maya','bank_transfer','cash') NOT NULL,
  pay_verifiedby      VARCHAR(150)           COMMENT '✎ RESTORED',
  UNIQUE KEY uq_pay_reference (pay_referencenumber),
  KEY idx_pay_user (user_id),
  KEY idx_pay_course (course_id),
  KEY idx_pay_invoice (inv_id),
  CONSTRAINT fk_pay_user FOREIGN KEY (user_id) REFERENCES tbl_user (user_id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_pay_course FOREIGN KEY (course_id) REFERENCES tbl_course (course_id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_pay_invoice FOREIGN KEY (inv_id) REFERENCES tbl_invoice (inv_id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COMMENT='D4 — money received, however it arrived';


-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║  Sample rows — enough to exercise every foreign key. Safe to delete. ║
-- ╚══════════════════════════════════════════════════════════════════════╝

INSERT INTO tbl_user (user_fname, user_gname, user_sname, user_email, user_password, user_role) VALUES
  ('Ma. Cristina','S.','Sioson','coach@mcps.test','hashed','admin'),
  ('Joana','R.','Marquez','accountant@mcps.test','hashed','accountant'),
  ('Marcia','D.','Reyes','client@mcps.test','hashed','customer'),
  ('Reyna','B.','Calderon','rcalderon@mariposa.ph','hashed','customer');

INSERT INTO tbl_category (cat_name, cat_desc) VALUES
  ('Leadership','Leading teams and people'),
  ('Coaching','Coaching skills and practice'),
  ('Wellbeing','Sustainable pace and rest');

INSERT INTO tbl_course
  (user_id, cat_id, course_title, course_desc, course_difficultylevel, course_duration, course_tier, course_price, course_rating, course_totalenrollee) VALUES
  (1,1,'The Feedback Fluency Lab','Giving feedback people can act on.','intermediate','6 weeks','premium',1999.00,4.80,42),
  (1,2,'Coach Yourself First','Self-awareness before leading others.','beginner','4 weeks','premium',2499.00,4.90,31),
  (1,3,'Rest as Strategy','A short primer on sustainable pace.','beginner','1 hour','free',0.00,4.60,118);

INSERT INTO tbl_appointment
  (user_id, app_date, app_timeslot1, app_timeslot2, app_timeslot3, app_approvedtime, app_status, app_meetinglink) VALUES
  (3,'2026-09-02','09:00:00','10:30:00','14:00:00','09:00:00','approved','https://meet.google.com/abc-defg-hij'),
  (4,'2026-09-04','13:00:00','15:30:00',NULL,NULL,'pending',NULL);

INSERT INTO tbl_appointment
  (user_id, app_date, app_timeslot1, app_status, app_rejectionreason) VALUES
  (3,'2026-09-07','11:00:00','rejected','Coach Tina is at a client offsite that week. Please pick another day.');

INSERT INTO tbl_inquiry (user_id, inq_name, inq_email, inq_reason, inq_message, inq_adminresponse, inq_dateresponded) VALUES
  (NULL,'Karen Bautista','karen@logistics.ph','Consulting Management','Asking about a change-readiness engagement.','Sent a proposal and two call times.','2026-08-10 16:02:00'),
  (3,'Marcia Reyes','client@mcps.test','Corporate Training','Can the coaching circle take two more people?',NULL,NULL);

INSERT INTO tbl_content (user_id, cont_type, cont_title, cont_desc, cont_body, cont_eventdate, cont_meetinglink, cont_pubdate, cont_createdby) VALUES
  (1,'newsletter','The quiet collapse of engagement','Why people stop speaking up.','Full article body.',NULL,NULL,'2026-07-14 09:00:00','Coach Tina'),
  (1,'event','Personal Leadership Masterclass','A half-day working session.','Agenda and outline.','2026-09-18 13:00:00','https://zoom.us/j/8392384234','2026-08-01 09:00:00','Coach Tina');

-- Two registrants against the one event — the shape the old FK forbade.
INSERT INTO tbl_registerevent (cont_id, user_id, reg_fullname, reg_email, reg_organization, reg_status) VALUES
  (2,3,'Marcia Reyes','client@mcps.test','Aboitiz Group','registered'),
  (2,NULL,'Karen Bautista','karen@logistics.ph','Northport Logistics','registered');

INSERT INTO tbl_subscriber (user_id, sub_fullname, sub_email, sub_organization, sub_comment, sub_status) VALUES
  (NULL,'Karen Bautista','karen@logistics.ph','Northport Logistics','The section on psychological safety landed.','subscribed'),
  (3,'Marcia Reyes','client@mcps.test','Aboitiz Group',NULL,'subscribed');

INSERT INTO tbl_project (user_id, proj_title, proj_summary, proj_organization, proj_email, proj_filename, proj_uploadedby, proj_status) VALUES
  (4,'Mariposa Group · Leadership academy rollout','Six-month academy for 24 frontline managers.','Mariposa Group','rcalderon@mariposa.ph','Signed contract — Mariposa Group.pdf','Joana Marquez','active'),
  (3,'Aboitiz · Senior leaders coaching circle','Executive coaching circle, eight sessions.','Aboitiz Group','client@mcps.test','Signed contract — Aboitiz Group.pdf','Joana Marquez','active');

INSERT INTO tbl_invoice
  (user_id, proj_id, inv_number, inv_date, inv_duedate, inv_amount, inv_settledamount, inv_balanceamount, inv_status, inv_description, inv_lineitem, inv_createdby) VALUES
  (4,1,'INV-2026-0001','2026-06-01','2026-07-01',139000.00,139000.00,     0.00,'paid','Discovery phase.','Discovery workshop; 12 stakeholder interviews','Joana Marquez'),
  (4,1,'INV-2026-0002','2026-07-28','2026-09-26',220800.00, 88320.00,132480.00,'sent','Cohort 1 delivery.','Cohort 1 facilitation (6 sessions); materials','Joana Marquez'),
  (3,2,'INV-2026-0003','2026-07-25','2026-09-03',197120.00, 98560.00, 98560.00,'sent','Coaching circle.','Executive coaching 40 hrs; 360 assessment x6','Joana Marquez');

-- INV-2026-0001 settled by two payments, which is the point of the fix.
INSERT INTO tbl_payment
  (user_id, course_id, inv_id, pay_amount, pay_referencenumber, pay_date, pay_paymentmethod, pay_verifiedby) VALUES
  (3,   1, NULL,  1999.00,'GC7F2K9Q4M',  '2026-08-06 09:58:00','gcash',        'System · auto-verified'),
  (4,NULL,    1, 69500.00,'BPI-449021',  '2026-06-22 11:05:00','bank_transfer','Joana Marquez'),
  (4,NULL,    1, 69500.00,'BPI-461877',  '2026-06-28 14:20:00','bank_transfer','Joana Marquez'),
  (4,NULL,    2, 88320.00,'OR-2026-0188','2026-08-09 15:40:00','cash',         'Joana Marquez'),
  (3,NULL,    3, 98560.00,'GC5521PLQ8',  '2026-07-30 09:12:00','gcash',        'System · auto-verified');

INSERT INTO tbl_blockschedule (user_id, block_date, block_scope, block_time, block_reason) VALUES
  (1,'2026-09-07','whole day',NULL,'Coach Tina is at a client offsite that week.'),
  (1,'2026-09-04','specific time','14:00:00','Board meeting.');
