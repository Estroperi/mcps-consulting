-- ============================================================================
--  MCPS Consulting — Web-Based Consultancy Management System
--  MySQL / MariaDB schema for XAMPP. The ERD is generated from this file.
--
--  Import:  phpMyAdmin → Import → choose this file → Go
--  or CLI:  C:\xampp\mysql\bin\mysql.exe -u root < MCPS_XAMPP_SCHEMA.sql
--
--  Every table is created whole, in dependency order, so each foreign key has
--  its parent already present and the Structure tab in phpMyAdmin shows the
--  same columns the ERD does. Section 8 is sample data — delete it if you
--  want an empty database.
--
--  Brought up to the fourth round of client revisions:
--    * tbl_user        user_status, so an account can be deactivated without
--                      deleting it; the reset token behind Forgot password
--    * tbl_subscriber  one-click subscribe from a signed-in account, so the
--                      subscriber is always a user and the name and address
--                      are read from tbl_user
--    * tbl_event       a start time and a capacity: every event is a free
--                      webinar, and it archives itself when it starts or fills
--    * tbl_invoice     VAT, the line items and the payment plan the accountant
--                      encodes (tbl_invoiceitem, tbl_installment), and the
--                      contract it is billed against
--    * tbl_payment     which instalment a payment settles; a reference number
--                      for online payments only, since cash has none
--    * longer meeting links, rejection reasons and newsletter comments
--
--  And to the fifth round, and the activity diagrams of 27 September:
--    * tbl_user        the Forgot password step is a verification code sent
--                      by email and typed back in, so the reset columns hold
--                      a code, looked up with the email — not a unique link
--    * tbl_contenttag  a newsletter post's topic tags, one row per tag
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
--
-- user_status is how an admin stops someone who has left. Deleting the row
-- would be refused by every payment and invoice that points at it, and would
-- take their history with it if it were not; deactivating keeps the history
-- and closes the door. Sign-in checks it after the password.
--
-- The reset code is the Forgot password step, for every role: a verification
-- code is emailed, typed back in, and checked here until it is right. Only its
-- hash is stored, so a copy of the database cannot be used to reset anyone's
-- password. It is looked up together with the email the user typed, never on
-- its own — six digits repeat across accounts, which is why it is not unique.
-- One outstanding reset per account: asking again replaces the code, and using
-- it clears both columns.
CREATE TABLE tbl_user (
  user_id             INT(15)      NOT NULL AUTO_INCREMENT,
  user_fname          VARCHAR(60)  NOT NULL,
  user_mname          VARCHAR(60)      NULL,
  user_sname          VARCHAR(60)  NOT NULL,
  user_email          VARCHAR(60)  NOT NULL,
  user_password       VARCHAR(60)  NOT NULL,
  user_role           ENUM('customer','admin','accountant') NOT NULL DEFAULT 'customer',
  user_isverified     TINYINT(1)   NOT NULL DEFAULT 0,
  user_status         ENUM('active','deactivated') NOT NULL DEFAULT 'active',
  user_resetcode      CHAR(64)         NULL,
  user_resetexpiresat DATETIME         NULL,
  user_createdat      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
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

-- Newsletter posts and articles: prose with a body and a publication date.
-- cont_pubdate is NULL while the post is a draft; publishing sets it, and
-- that is what puts the post on the newsletter feed.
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

-- A post's topic tags, as the composer takes them: typed under the body or
-- picked from the suggestions, stored lower case without the "#", at most
-- ten to a post. A post has several, so each is a row of its own rather than
-- a list in one column of tbl_content: a list cannot be searched or counted
-- tag by tag, and it would break first normal form. The unique key stops the
-- same tag being put on the same post twice.
CREATE TABLE tbl_contenttag (
  ctag_id   INT(15)     NOT NULL AUTO_INCREMENT,
  cont_id   INT(15)     NOT NULL,
  ctag_name VARCHAR(40) NOT NULL,
  PRIMARY KEY (ctag_id),
  UNIQUE KEY uq_contenttag_pair (cont_id, ctag_name),
  KEY ix_contenttag_name (ctag_name),
  CONSTRAINT fk_contenttag_content FOREIGN KEY (cont_id)
    REFERENCES tbl_content (cont_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- A scheduled webinar. Every event is a free webinar, so there is no type
-- column and no price. There is no status column either: an event leaves the
-- customer's side and moves to the admin's Archived list on its own, the
-- moment its start time passes or its seats fill — read off event_date,
-- event_time, event_capacity and the registrant count, never a flag someone
-- has to remember to flip. event_link is the meeting URL sent to registrants.
CREATE TABLE tbl_event (
  event_id        INT(15)      NOT NULL AUTO_INCREMENT,
  user_id         INT(15)      NOT NULL,
  event_name      VARCHAR(60)  NOT NULL,
  event_desc      VARCHAR(300)     NULL,
  event_date      DATE         NOT NULL,
  event_time      TIME         NOT NULL,
  event_capacity  INT(5)           NULL,
  event_link      VARCHAR(255)     NULL,
  event_createdat DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (event_id),
  KEY ix_event_user (user_id),
  KEY ix_event_when (event_date, event_time),
  CONSTRAINT fk_event_user FOREIGN KEY (user_id)
    REFERENCES tbl_user (user_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  -- NULL means unlimited seats; a number means the event can fill.
  CONSTRAINT chk_event_capacity CHECK (event_capacity IS NULL OR event_capacity > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- A purchasable product. course_tier decides whether enrolment routes through
-- payment at all, so it is a constrained value rather than free text. Money is
-- DECIMAL, never INT or FLOAT.
--
-- A draft stays on the admin's compose page and nowhere else; publishing sets
-- course_status and course_publishedat and moves it to the catalogue. The NEW
-- sticker is read off course_publishedat — within seven days of it — so it
-- comes off by itself.
CREATE TABLE tbl_course (
  course_id              INT(15)       NOT NULL AUTO_INCREMENT,
  user_id                INT(15)       NOT NULL,
  cat_id                 INT(15)           NULL,
  course_title           VARCHAR(100)  NOT NULL,
  course_desc            VARCHAR(300)      NULL,
  course_difficultylevel VARCHAR(100)      NULL,
  course_duration        INT(5)            NULL,
  course_tier            ENUM('free','premium') NOT NULL DEFAULT 'free',
  course_status          ENUM('draft','published') NOT NULL DEFAULT 'draft',
  course_coverimage      VARCHAR(255)      NULL,
  course_publishedat     DATETIME          NULL,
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

-- A course holds lessons; a lesson holds sections; a section is one block of
-- teaching — a passage of text, a file, or a question. Three tables rather
-- than one because a lesson genuinely has an order to it: a video sits in the
-- middle with commentary above and below it, and that is a sequence of rows,
-- not one column with everything crammed into it.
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

-- The comments under a newsletter post. Many customers comment on one post,
-- so a comment is a row; a single column on tbl_content would have held
-- exactly one comment, forever. Commenting needs a signed-in account, which
-- is why user_id is NOT NULL and the author's name is not copied here.
CREATE TABLE tbl_feedback (
  fb_id        INT(15)       NOT NULL AUTO_INCREMENT,
  user_id      INT(15)       NOT NULL,
  cont_id      INT(15)       NOT NULL,
  fb_message   VARCHAR(2000) NOT NULL,
  fb_createdat DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (fb_id),
  KEY ix_fb_user (user_id),
  KEY ix_fb_content (cont_id, fb_createdat),
  CONSTRAINT fk_fb_user FOREIGN KEY (user_id)
    REFERENCES tbl_user (user_id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_fb_content FOREIGN KEY (cont_id)
    REFERENCES tbl_content (cont_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Subscribing is one click from a signed-in account: there is no address to
-- type, and a visitor is sent to sign in first. So every subscriber is a user,
-- user_id is NOT NULL and UNIQUE, and the name and email the admin sees are
-- read from tbl_user rather than copied into a second place that could go
-- stale. Unsubscribing sets a status rather than deleting the row, so a later
-- import cannot mail someone who opted out.
CREATE TABLE tbl_subscriber (
  sub_id        INT(15)  NOT NULL AUTO_INCREMENT,
  user_id       INT(15)  NOT NULL,
  sub_status    ENUM('active','unsubscribed') NOT NULL DEFAULT 'active',
  sub_createdat DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (sub_id),
  UNIQUE KEY uq_sub_user (user_id),
  CONSTRAINT fk_sub_user FOREIGN KEY (user_id)
    REFERENCES tbl_user (user_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- A user attends many events and an event has many attendees: the notation
-- itself forces this third table. evreg_linksent lets the admin see who has
-- already been sent the meeting link, so a resend does not mail everyone twice.
CREATE TABLE tbl_eventregistration (
  evreg_id       INT(15)    NOT NULL AUTO_INCREMENT,
  event_id       INT(15)    NOT NULL,
  user_id        INT(15)    NOT NULL,
  evreg_date     DATETIME   NOT NULL DEFAULT CURRENT_TIMESTAMP,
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
-- The unique key enforces the exception "already enrolled".
CREATE TABLE tbl_enrollment (
  enroll_id            INT(15)    NOT NULL AUTO_INCREMENT,
  user_id              INT(15)    NOT NULL,
  course_id            INT(15)    NOT NULL,
  enroll_date          DATETIME   NOT NULL DEFAULT CURRENT_TIMESTAMP,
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
-- Booking needs a signed-in account. Three preferred times is a fixed business
-- rule, so it is enforced by the column count rather than by application code.
--
-- A request is answered once. The admin either picks one of the three times
-- and sends the meeting link — which approves it — or sends a rejection with
-- a reason. Both are final: nothing moves a row out of 'rejected', and an
-- approved request is not decided again.
CREATE TABLE tbl_appointment (
  app_id              INT(15)      NOT NULL AUTO_INCREMENT,
  user_id             INT(15)      NOT NULL,
  app_date            DATE         NOT NULL,
  app_timeslot1       TIME         NOT NULL,
  app_timeslot2       TIME             NULL,
  app_timeslot3       TIME             NULL,
  app_approvedtime    TIME             NULL,
  app_status          ENUM('pending','approved','rejected','cancelled','completed')
                                   NOT NULL DEFAULT 'pending',
  app_meetinglink     VARCHAR(255)     NULL,
  app_rejectionreason VARCHAR(500)     NULL,
  app_createdat       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (app_id),
  KEY ix_app_user (user_id),
  KEY ix_app_date (app_date, app_status),
  CONSTRAINT fk_app_user FOREIGN KEY (user_id)
    REFERENCES tbl_user (user_id) ON DELETE CASCADE ON UPDATE CASCADE,
  -- Approving means a time was picked and a link was sent; rejecting means a
  -- reason was given. The row cannot claim either without the other half.
  CONSTRAINT chk_app_decision CHECK (
    (app_status <> 'approved' OR (app_approvedtime IS NOT NULL AND app_meetinglink IS NOT NULL))
    AND
    (app_status <> 'rejected' OR app_rejectionreason IS NOT NULL)
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- The admin blocks a date SO THAT no appointment exists on it. If the block
-- were a column on tbl_appointment, blocking an empty day would be impossible
-- — which is the entire purpose of the feature. Blocking is done from inside
-- the bookings calendar, on the day itself.
CREATE TABLE tbl_blockedschedule (
  block_id        INT(15)    NOT NULL AUTO_INCREMENT,
  user_id         INT(15)    NOT NULL,
  app_id          INT(15)        NULL,
  block_date      DATE       NOT NULL,
  block_starttime TIME           NULL,
  block_endtime   TIME           NULL,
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
-- SEND RESPONSE would be writing something the store cannot hold.
CREATE TABLE tbl_inquiry (
  inq_id           INT(15)       NOT NULL AUTO_INCREMENT,
  user_id          INT(15)       NOT NULL,
  inq_reason       ENUM('Consulting Mgmt','Corporate Training','Speaking','Others')
                                 NOT NULL DEFAULT 'Others',
  inq_message      VARCHAR(500)  NOT NULL,
  inq_response     VARCHAR(1000)     NULL,
  inq_status       ENUM('new','addressed') NOT NULL DEFAULT 'new',
  inq_datereceived DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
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
--
-- A contract buys a number of sessions. That number lives here and never
-- moves; tbl_meeting holds what is actually scheduled, and there can be more
-- of those once a missed session is made up. Keeping the two apart is the
-- point: ten contracted, two missed, twelve scheduled still means ten owed.
CREATE TABLE tbl_project (
  proj_id                 INT(15)      NOT NULL AUTO_INCREMENT,
  user_id                 INT(15)      NOT NULL,
  proj_title              VARCHAR(60)  NOT NULL,
  proj_summary            VARCHAR(300)     NULL,
  proj_uploadedby         VARCHAR(60)      NULL,
  proj_status             ENUM('draft','active','completed') NOT NULL DEFAULT 'draft',
  proj_contractedmeetings INT(4)       NOT NULL DEFAULT 0,
  -- The day the contract was signed, which the project shows as its date
  -- started. Read off the contract when the system can find it there, and
  -- entered by the admin when it cannot — so it is its own column, not
  -- proj_createdat, which is only when the record was typed in.
  proj_datestarted        DATE             NULL,
  proj_createdat          DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (proj_id),
  KEY ix_proj_user (user_id),
  CONSTRAINT fk_proj_user FOREIGN KEY (user_id)
    REFERENCES tbl_user (user_id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- One session of an engagement — what the accountant reads as the Session
-- Tracker, and the admin runs as the meeting plan.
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

-- Two different roles upload to the same project: the admin adds project
-- files, the accountant attaches the contract. A single filename column would
-- let the second upload silently destroy the first — and the data flow
-- diagrams carry a flow called DOCUMENT LIST, which one column cannot produce.
--
-- A document is shared *at* a session — the deck from the second, the minutes
-- of the fourth — and meet_id says which. That is all the Session Tracker
-- needs to say "View shared document" or "No shared document". NULL keeps its
-- meaning: the contract belongs to the whole engagement and to no single
-- meeting. ON DELETE SET NULL because removing a meeting must not take the
-- paperwork shared at it along with it.
CREATE TABLE tbl_projectdocument (
  doc_id        INT(15)     NOT NULL AUTO_INCREMENT,
  proj_id       INT(15)     NOT NULL,
  meet_id       INT(15)         NULL,
  user_id       INT(15)     NOT NULL,
  doc_filename  VARCHAR(60) NOT NULL,
  doc_type      ENUM('project file','contract') NOT NULL DEFAULT 'project file',
  doc_createdat DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (doc_id),
  KEY ix_doc_project (proj_id),
  KEY ix_doc_meeting (meet_id),
  KEY ix_doc_user (user_id),
  CONSTRAINT fk_doc_project FOREIGN KEY (proj_id)
    REFERENCES tbl_project (proj_id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_doc_meeting FOREIGN KEY (meet_id)
    REFERENCES tbl_meeting (meet_id) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_doc_user FOREIGN KEY (user_id)
    REFERENCES tbl_user (user_id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- The bill raised against an engagement, and against the signed contract the
-- accountant read before encoding it (doc_id). inv_settledamount and
-- inv_balanceamount only make sense if an invoice can be PARTLY settled, which
-- means more than one payment — which is why the foreign key sits on
-- tbl_payment and not here.
--
-- The VAT rate is stored per invoice, not read from a setting at display
-- time: a rate change must not silently rewrite what an issued invoice said.
-- inv_totalamount is the subtotal with VAT, and everything downstream —
-- instalments, payments, balances — works off that one number.
CREATE TABLE tbl_invoice (
  inv_id             INT(15)       NOT NULL AUTO_INCREMENT,
  user_id            INT(15)       NOT NULL,
  proj_id            INT(15)           NULL,
  doc_id             INT(15)           NULL,
  inv_duedate        DATE          NOT NULL,
  inv_subtotal       DECIMAL(10,2) NOT NULL,
  inv_vatrate        DECIMAL(5,4)  NOT NULL DEFAULT 0.0000,
  inv_totalamount    DECIMAL(10,2) NOT NULL,
  inv_settledamount  DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  inv_balanceamount  DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  inv_status         ENUM('draft','sent','paid','void') NOT NULL DEFAULT 'draft',
  inv_description    VARCHAR(300)      NULL,
  inv_createdat      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  inv_createdby      VARCHAR(60)       NULL,
  PRIMARY KEY (inv_id),
  KEY ix_inv_user (user_id),
  KEY ix_inv_project (proj_id),
  KEY ix_inv_contract (doc_id),
  CONSTRAINT fk_inv_user FOREIGN KEY (user_id)
    REFERENCES tbl_user (user_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_inv_project FOREIGN KEY (proj_id)
    REFERENCES tbl_project (proj_id) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_inv_contract FOREIGN KEY (doc_id)
    REFERENCES tbl_projectdocument (doc_id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- What the invoice charges for, one line each. item_unit is what the quantity
-- counts: 'hour' prints as rate per hour times hours, which is how a time and
-- materials engagement is actually billed. The subtotal is the sum of these.
CREATE TABLE tbl_invoiceitem (
  item_id          INT(15)       NOT NULL AUTO_INCREMENT,
  inv_id           INT(15)       NOT NULL,
  item_description VARCHAR(200)  NOT NULL,
  item_quantity    DECIMAL(8,2)  NOT NULL DEFAULT 1.00,
  item_unit        ENUM('item','hour') NOT NULL DEFAULT 'item',
  item_unitprice   DECIMAL(10,2) NOT NULL,
  item_sequence    INT(4)        NOT NULL DEFAULT 1,
  PRIMARY KEY (item_id),
  UNIQUE KEY uq_item_sequence (inv_id, item_sequence),
  CONSTRAINT fk_item_invoice FOREIGN KEY (inv_id)
    REFERENCES tbl_invoice (inv_id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT chk_item_amounts CHECK (item_quantity > 0 AND item_unitprice >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- The payment plan the accountant sets on an invoice: a downpayment, then
-- milestones, each with its own amount and due date. Every invoice has at
-- least one; a single instalment means "due in full". Amounts are stored
-- rather than derived from a percentage, so an odd split (60,000 into 3
-- is fine, 100,000 into 3 is not) cannot drift by a peso from the total.
-- Whether an instalment is paid is read off the payments against it.
CREATE TABLE tbl_installment (
  inst_id       INT(15)       NOT NULL AUTO_INCREMENT,
  inv_id        INT(15)       NOT NULL,
  inst_sequence INT(4)        NOT NULL,
  inst_label    VARCHAR(60)       NULL,
  inst_amount   DECIMAL(10,2) NOT NULL,
  inst_duedate  DATE          NOT NULL,
  PRIMARY KEY (inst_id),
  UNIQUE KEY uq_inst_sequence (inv_id, inst_sequence),
  CONSTRAINT fk_inst_invoice FOREIGN KEY (inv_id)
    REFERENCES tbl_invoice (inv_id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT chk_inst_amount CHECK (inst_amount > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- One row per movement of money, whichever rail it came in on, so the
-- accountant reconciles from a single ledger.
--
-- enroll_id and inv_id are both nullable and EXACTLY ONE is set: a payment
-- settles either a course enrolment or an engagement invoice, never both and
-- never neither. Crow's foot notation cannot draw an exclusive arc, so the
-- rule is enforced here by chk_payment_target. inst_id narrows an invoice
-- payment to one instalment of its plan, and only an invoice payment has one.
--
-- An online payment (GCash, Maya, bank transfer) carries the reference number
-- from the customer's receipt and is verified when it is submitted. Cash has
-- no reference: the accountant records it by hand, which is the cash branch
-- of the invoicing activity diagram.
CREATE TABLE tbl_payment (
  pay_id              INT(15)       NOT NULL AUTO_INCREMENT,
  user_id             INT(15)       NOT NULL,
  enroll_id           INT(15)           NULL,
  inv_id              INT(15)           NULL,
  inst_id             INT(15)           NULL,
  pay_amount          DECIMAL(10,2) NOT NULL,
  pay_referencenumber VARCHAR(16)       NULL,
  pay_prooffilename   VARCHAR(60)       NULL,
  pay_date            DATE          NOT NULL,
  pay_paymentmethod   ENUM('Gcash','Maya','Bank Transfer','Cash') NOT NULL,
  pay_status          ENUM('pending','verified') NOT NULL DEFAULT 'pending',
  PRIMARY KEY (pay_id),
  KEY ix_pay_user (user_id),
  KEY ix_pay_enroll (enroll_id),
  KEY ix_pay_invoice (inv_id),
  KEY ix_pay_installment (inst_id),
  CONSTRAINT fk_pay_user FOREIGN KEY (user_id)
    REFERENCES tbl_user (user_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_pay_enroll FOREIGN KEY (enroll_id)
    REFERENCES tbl_enrollment (enroll_id) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_pay_invoice FOREIGN KEY (inv_id)
    REFERENCES tbl_invoice (inv_id) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_pay_installment FOREIGN KEY (inst_id)
    REFERENCES tbl_installment (inst_id) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT chk_payment_target CHECK (
    (enroll_id IS NOT NULL AND inv_id IS NULL)
    OR
    (enroll_id IS NULL AND inv_id IS NOT NULL)
  ),
  CONSTRAINT chk_payment_installment CHECK (inst_id IS NULL OR inv_id IS NOT NULL),
  CONSTRAINT chk_payment_reference CHECK (
    pay_paymentmethod = 'Cash' OR pay_referencenumber IS NOT NULL
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- ============================================================================
--  SECTION 6 — RUNTIME SWITCHES
-- ============================================================================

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


-- ============================================================================
--  SECTION 7 — SALES
--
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
-- ============================================================================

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
--  SECTION 8 — SAMPLE DATA
--  Delete everything below this line if you want an empty database.
--  Passwords are placeholder hashes, not real credentials.
-- ============================================================================

INSERT INTO tbl_user
  (user_fname, user_mname, user_sname, user_email, user_password, user_role,
   user_isverified, user_status)
VALUES
  ('Tina',  'S', 'Sioson',    'tina@mcpsconsulting.test',    '$2y$10$placeholderhashplaceholderhashplaceholderhashAAA', 'admin',      1, 'active'),
  ('Wesly', 'O', 'Dela Cruz', 'wesly@mcpsconsulting.test',   '$2y$10$placeholderhashplaceholderhashplaceholderhashBBB', 'accountant', 1, 'active'),
  ('Maria', 'L', 'Santos',    'maria.santos@example.test',   '$2y$10$placeholderhashplaceholderhashplaceholderhashCCC', 'customer',   1, 'active'),
  ('Jose',  NULL,'Reyes',     'jose.reyes@example.test',     '$2y$10$placeholderhashplaceholderhashplaceholderhashDDD', 'customer',   0, 'active'),
  -- Someone who has left: the account is kept, and it cannot sign in.
  ('Ana',   NULL,'Cruz',      'ana.cruz@example.test',       '$2y$10$placeholderhashplaceholderhashplaceholderhashEEE', 'customer',   1, 'deactivated');

-- Jose asked for a password reset a few minutes ago. The column holds the
-- SHA-256 of the six-digit code in the email, never the code itself.
UPDATE tbl_user
   SET user_resetcode      = SHA2('482913', 256),
       user_resetexpiresat = NOW() + INTERVAL 15 MINUTE
 WHERE user_id = 4;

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
      '2026-08-10', 'Tina Sioson'),
  -- A draft: no publication date, so it is not on the feed yet.
  (1, 'newsletter', 'What Hybrid Work Did to Onboarding',
      'Draft for the November issue.',
      'The first ninety days used to happen by osmosis...',
      NULL, 'Tina Sioson');

-- One upcoming webinar with seats, one that has already started. The dates
-- are relative to the day you import, so one is always open and one archived.
INSERT INTO tbl_event (user_id, event_name, event_desc, event_date, event_time, event_capacity, event_link)
VALUES
  (1, 'HR Foundations Webinar', 'A two-hour introduction for small firms.',
      CURDATE() + INTERVAL 21 DAY, '14:00:00', 100, 'https://meet.example.test/hr-foundations'),
  (1, 'Leading Through Change', 'For managers running a restructure.',
      CURDATE() - INTERVAL 10 DAY, '10:00:00', NULL, 'https://meet.example.test/leading-through-change');

INSERT INTO tbl_course
  (user_id, cat_id, course_title, course_desc, course_difficultylevel,
   course_duration, course_tier, course_status, course_publishedat, course_price)
VALUES
  (1, 1, 'Coaching for First-Time Managers', 'Six modules on practical coaching.',
      'Beginner', 6, 'premium', 'published', '2026-07-01 09:00:00', 4500.00),
  (1, 2, 'Workplace Communication Basics', 'A free primer.',
      'Beginner', 3, 'free', 'published', NOW() - INTERVAL 2 DAY, NULL);
-- ^ published two days before the import, so it wears the NEW sticker.

-- Maria subscribed with one click from her account; Jose later unsubscribed.
INSERT INTO tbl_subscriber (user_id, sub_status) VALUES
  (3, 'active'),
  (4, 'unsubscribed');

-- Tags on the two published posts; the draft has none yet.
INSERT INTO tbl_contenttag (cont_id, ctag_name) VALUES
  (1, 'retention'),
  (1, 'leadership'),
  (1, 'team building'),
  (2, 'org design'),
  (2, 'leadership');   -- one tag, two posts

INSERT INTO tbl_feedback (user_id, cont_id, fb_message) VALUES
  (3, 1, 'This matched exactly what we are seeing in our team.'),
  (4, 1, 'Would love a follow-up on remote teams.');   -- two comments, one post

INSERT INTO tbl_eventregistration (event_id, user_id, evreg_linksent) VALUES
  (1, 3, 1),
  (1, 4, 0);   -- two registrants, one event

-- Free course: access granted immediately.
INSERT INTO tbl_enrollment (user_id, course_id, enroll_accessgranted) VALUES
  (3, 2, 1);
-- Premium course: enrolment first, access withheld until payment clears.
INSERT INTO tbl_enrollment (user_id, course_id, enroll_accessgranted) VALUES
  (3, 1, 0);

-- One request waiting, one approved at the second of its three times, one
-- rejected with a reason. The last two are final.
INSERT INTO tbl_appointment
  (user_id, app_date, app_timeslot1, app_timeslot2, app_timeslot3,
   app_approvedtime, app_status, app_meetinglink, app_rejectionreason)
VALUES
  (3, '2026-10-01', '09:00:00', '13:00:00', '15:30:00',
      NULL, 'pending', NULL, NULL),
  (4, '2026-10-02', '10:00:00', '14:00:00', NULL,
      '14:00:00', 'approved', 'https://meet.example.test/consult-reyes', NULL),
  (3, '2026-10-05', '09:00:00', NULL, NULL,
      NULL, 'rejected', NULL, 'The consultant is at a client site all day on the 5th.');

-- A leave day nobody asked for, an afternoon off, and the slot the approved
-- appointment took.
INSERT INTO tbl_blockedschedule (user_id, app_id, block_date, block_wholeday, block_starttime, block_endtime)
VALUES
  (1, NULL, '2026-10-07', 1, NULL, NULL),
  (1, NULL, '2026-10-08', 0, '13:00:00', '17:00:00'),
  (1, 2,    '2026-10-02', 0, '14:00:00', '15:00:00');

INSERT INTO tbl_inquiry (user_id, inq_reason, inq_message, inq_status) VALUES
  (4, 'Corporate Training', 'Do you run sessions for teams under ten people?', 'new'),
  (3, 'Speaking', 'Are you available for a November conference?', 'addressed');
UPDATE tbl_inquiry
   SET inq_response = 'Yes — we run half-day sessions for teams of six upward.'
 WHERE inq_status = 'addressed';

INSERT INTO tbl_project
  (user_id, proj_title, proj_summary, proj_uploadedby, proj_status, proj_contractedmeetings,
   proj_datestarted)
VALUES
  (3, 'Santos Retail — OD Review', 'Quarter-long organisational review.',
      'Tina Sioson', 'active', 4, '2026-07-15');

-- Four contracted sessions: two delivered, one missed, one to come.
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
-- it stands in for, so the record says why it exists. Progress is delivered
-- over contracted — 2 of 4 — and the replacement does not raise the
-- denominator, which is the reason the two numbers are kept apart.
INSERT INTO tbl_meeting
  (proj_id, meet_sequence, meet_title, meet_replacesid)
VALUES
  (1, 5, 'Replacement for 3rd meeting',
   (SELECT meet_id FROM (SELECT meet_id FROM tbl_meeting
                          WHERE proj_id = 1 AND meet_sequence = 3) AS m));

-- Two documents on one project, uploaded by two different roles. The scope
-- was shared at the first session; the contract belongs to no session.
INSERT INTO tbl_projectdocument (proj_id, meet_id, user_id, doc_filename, doc_type) VALUES
  (1, 1,    1, 'santos-scope-of-work.pdf',   'project file'),
  (1, NULL, 2, 'santos-signed-contract.pdf', 'contract');

-- Billed against the signed contract (doc 2): forty hours at 1,500.
INSERT INTO tbl_invoice
  (user_id, proj_id, doc_id, inv_duedate, inv_subtotal, inv_vatrate,
   inv_totalamount, inv_settledamount, inv_balanceamount, inv_status,
   inv_description, inv_createdby)
VALUES
  (3, 1, 2, '2026-10-15', 60000.00, 0.0000,
      60000.00, 20000.00, 40000.00, 'sent',
      'Phase 1 of 3 — discovery and interviews.', 'Wesly Dela Cruz');

INSERT INTO tbl_invoiceitem
  (inv_id, item_description, item_quantity, item_unit, item_unitprice, item_sequence)
VALUES
  (1, 'Discovery interviews and diagnostics', 40.00, 'hour', 1500.00, 1);

-- The plan: a downpayment and two milestones, summing to the total.
INSERT INTO tbl_installment (inv_id, inst_sequence, inst_label, inst_amount, inst_duedate)
VALUES
  (1, 1, 'Downpayment',      20000.00, '2026-08-15'),
  (1, 2, 'Milestone 2 of 3', 20000.00, '2026-09-15'),
  (1, 3, 'Milestone 3 of 3', 20000.00, '2026-10-15');

-- One invoice, two payments against two instalments: the reason the key
-- sits on the payment.
INSERT INTO tbl_payment
  (user_id, enroll_id, inv_id, inst_id, pay_amount, pay_referencenumber,
   pay_date, pay_paymentmethod, pay_status)
VALUES
  (3, NULL, 1, 1, 20000.00, 'GC2026080100123', '2026-08-14', 'Gcash', 'verified'),
  (3, NULL, 1, 2, 15000.00, 'MY2026082200456', '2026-08-22', 'Maya',  'pending');

-- A course payment instead: enroll_id set, inv_id null.
INSERT INTO tbl_payment
  (user_id, enroll_id, inv_id, inst_id, pay_amount, pay_referencenumber,
   pay_date, pay_paymentmethod, pay_status)
VALUES
  (3, 2, NULL, NULL, 4500.00, 'GC2026081500789', '2026-08-15', 'Gcash', 'pending');

-- A course being built: a draft, so it is still editable and deletable, and
-- it is on the compose page only. One lesson holding three sections in order
-- — a passage of text, then a video, then a question — which is the whole
-- point of sections being rows.
INSERT INTO tbl_course
  (user_id, cat_id, course_title, course_desc, course_difficultylevel,
   course_duration, course_tier, course_status, course_price)
VALUES
  (1, 1, 'Feedback Fluency', 'Giving feedback people can act on',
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

-- A second page, because a course with two lessons is the case a single
-- table could not have held.
INSERT INTO tbl_courselesson (course_id, lesson_title, lesson_sequence)
VALUES (@course, 'Running the conversation', 2);
SET @lesson2 := LAST_INSERT_ID();

INSERT INTO tbl_coursesection
  (lesson_id, sect_title, sect_type, sect_body, sect_sequence)
VALUES
  (@lesson2, 'Opening', 'description',
   'Say what you saw before you say what you thought.', 1);

INSERT INTO tbl_setting (setting_key, setting_value)
VALUES ('ai_enabled', 'false');


-- ============================================================================
--  Quick checks — paste these into the SQL tab to see the model working.
-- ============================================================================
-- Twenty-three tables and one view:
--   SHOW FULL TABLES;
--
-- Sign-in: the password is not the only thing checked.
--   SELECT user_email, user_role, user_status FROM tbl_user;
--
-- The subscriber list the admin sees, with names read from the account:
--   SELECT CONCAT(u.user_fname, ' ', u.user_sname) AS name, u.user_email, s.sub_status
--     FROM tbl_subscriber s JOIN tbl_user u ON u.user_id = s.user_id;
--
-- Which events are still open, and which have archived themselves:
--   SELECT e.event_name, e.event_date, e.event_time, e.event_capacity,
--          COUNT(r.evreg_id) AS registered,
--          CASE
--            WHEN TIMESTAMP(e.event_date, e.event_time) <= NOW() THEN 'archived'
--            WHEN e.event_capacity IS NOT NULL
--                 AND COUNT(r.evreg_id) >= e.event_capacity THEN 'full'
--            ELSE 'open'
--          END AS state
--     FROM tbl_event e LEFT JOIN tbl_eventregistration r ON r.event_id = e.event_id
--    GROUP BY e.event_id;
--
-- Courses that still wear the NEW sticker:
--   SELECT course_title, course_publishedat FROM tbl_course
--    WHERE course_status = 'published'
--      AND course_publishedat >= NOW() - INTERVAL 7 DAY;
--
-- The invoice balance derived from its payments, not typed in:
--   SELECT i.inv_id, i.inv_totalamount,
--          COALESCE(SUM(CASE WHEN p.pay_status='verified' THEN p.pay_amount END),0) AS settled,
--          i.inv_totalamount
--            - COALESCE(SUM(CASE WHEN p.pay_status='verified' THEN p.pay_amount END),0) AS balance
--     FROM tbl_invoice i LEFT JOIN tbl_payment p ON p.inv_id = i.inv_id
--    GROUP BY i.inv_id;
--
-- The payment plan, and how much of each instalment has come in:
--   SELECT t.inst_sequence, t.inst_label, t.inst_amount, t.inst_duedate,
--          COALESCE(SUM(CASE WHEN p.pay_status='verified' THEN p.pay_amount END),0) AS paid
--     FROM tbl_installment t LEFT JOIN tbl_payment p ON p.inst_id = t.inst_id
--    WHERE t.inv_id = 1
--    GROUP BY t.inst_id ORDER BY t.inst_sequence;
--
-- The Session Tracker: each meeting, and whether a document was shared at it.
--   SELECT m.meet_sequence, m.meet_title, m.meet_attendance,
--          IF(COUNT(d.doc_id) > 0, 'View shared document', 'No shared document') AS shared
--     FROM tbl_meeting m LEFT JOIN tbl_projectdocument d ON d.meet_id = m.meet_id
--    WHERE m.proj_id = 1
--    GROUP BY m.meet_id ORDER BY m.meet_sequence;
--
-- The engagement's progress: delivered over contracted. Five are scheduled
-- but four were contracted — the replacement does not make four into five.
--   SELECT pr.proj_title,
--          pr.proj_contractedmeetings                AS contracted,
--          SUM(m.meet_attendance = 'present')        AS delivered,
--          SUM(m.meet_attendance = 'no_show')        AS missed,
--          COUNT(m.meet_id)                          AS scheduled
--     FROM tbl_project pr JOIN tbl_meeting m ON m.proj_id = pr.proj_id
--    GROUP BY pr.proj_id;
--
-- The monthly sales report the accountant exports:
--   SELECT sale_period, COUNT(*) AS transactions, SUM(sale_amount) AS net
--     FROM vw_sales GROUP BY sale_period ORDER BY sale_period;
--
-- The rules rejecting bad rows (each of these SHOULD fail):
--   -- a payment against nothing
--   INSERT INTO tbl_payment (user_id, pay_amount, pay_date, pay_paymentmethod)
--   VALUES (3, 100.00, '2026-08-24', 'Cash');
--   -- an online payment with no reference number
--   INSERT INTO tbl_payment (user_id, inv_id, pay_amount, pay_date, pay_paymentmethod)
--   VALUES (3, 1, 100.00, '2026-08-24', 'Gcash');
--   -- an approval with no meeting link
--   UPDATE tbl_appointment SET app_status = 'approved', app_approvedtime = '09:00:00'
--    WHERE app_id = 1;
