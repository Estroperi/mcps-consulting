-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Generation Time: Sep 27, 2026 at 06:35 PM
-- Server version: 10.4.32-MariaDB
-- PHP Version: 8.2.12

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `mcps_consulting`
--

-- --------------------------------------------------------

--
-- Table structure for table `tbl_appointment`
--

CREATE TABLE `tbl_appointment` (
  `app_id` int(15) NOT NULL,
  `user_id` int(15) DEFAULT NULL,
  `app_date` date DEFAULT NULL,
  `app_timeslot1` time DEFAULT NULL,
  `app_timeslot2` time DEFAULT NULL,
  `app_timeslot3` time DEFAULT NULL,
  `app_approvedtime` time DEFAULT NULL,
  `app_status` enum('pending','approved','rejected','cancelled','completed') DEFAULT NULL,
  `app_meetinglink` varchar(255) DEFAULT NULL,
  `app_rejectionreason` varchar(500) DEFAULT NULL,
  `app_createdat` datetime DEFAULT NULL,
  `app_topic` varchar(100) DEFAULT NULL,
  `app_description` varchar(1000) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `tbl_blockedschedule`
--

CREATE TABLE `tbl_blockedschedule` (
  `block_id` int(15) NOT NULL,
  `user_id` int(15) DEFAULT NULL,
  `app_id` int(15) DEFAULT NULL,
  `block_date` date DEFAULT NULL,
  `block_starttime` time DEFAULT NULL,
  `block_endtime` time DEFAULT NULL,
  `block_wholeday` tinyint(1) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `tbl_category`
--

CREATE TABLE `tbl_category` (
  `cat_id` int(15) NOT NULL,
  `cat_name` varchar(60) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `tbl_content`
--

CREATE TABLE `tbl_content` (
  `cont_id` int(15) NOT NULL,
  `nl_id` int(15) DEFAULT NULL,
  `crs_id` int(15) DEFAULT NULL,
  `event_id` int(15) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `tbl_contenttag`
--

CREATE TABLE `tbl_contenttag` (
  `tag_id` int(15) NOT NULL,
  `cont_id` int(15) DEFAULT NULL,
  `tag_name` varchar(40) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `tbl_course`
--

CREATE TABLE `tbl_course` (
  `course_id` int(15) NOT NULL,
  `cat_id` int(15) DEFAULT NULL,
  `course_title` varchar(100) DEFAULT NULL,
  `course_desc` varchar(300) DEFAULT NULL,
  `course_duration` int(15) DEFAULT NULL,
  `course_status` enum('draft','published') DEFAULT NULL,
  `course_coverage` varchar(255) DEFAULT NULL,
  `course_published` datetime DEFAULT NULL,
  `course_totalenrollee` int(4) DEFAULT NULL,
  `course_createdat` datetime DEFAULT NULL,
  `course_delivery` enum('async','sync') DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `tbl_courserating`
--

CREATE TABLE `tbl_courserating` (
  `rate_id` int(15) NOT NULL,
  `user_id` int(15) DEFAULT NULL,
  `course_id` int(15) DEFAULT NULL,
  `rate_score` int(1) DEFAULT NULL,
  `rate_recommend` enum('yes','maybe','no') DEFAULT NULL,
  `rate_comment` varchar(1000) DEFAULT NULL,
  `rate_createdat` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `tbl_courselesson`
--

CREATE TABLE `tbl_courselesson` (
  `lesson_id` int(15) NOT NULL,
  `course_id` int(15) DEFAULT NULL,
  `lesson_title` varchar(150) DEFAULT NULL,
  `lesson_sequence` int(4) DEFAULT NULL,
  `lesson_createdat` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `tbl_coursesection`
--

CREATE TABLE `tbl_coursesection` (
  `sect_id` int(15) NOT NULL,
  `lesson_id` int(15) DEFAULT NULL,
  `sect_title` varchar(150) DEFAULT NULL,
  `sect_type` enum('description','file','multiplechoice') DEFAULT NULL,
  `sect_body` varchar(10000) DEFAULT NULL,
  `sect_filename` varchar(255) DEFAULT NULL,
  `sect_filetype` varchar(100) DEFAULT NULL,
  `sect_filesize` int(15) DEFAULT NULL,
  `sect_sequence` int(4) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `tbl_enrollment`
--

CREATE TABLE `tbl_enrollment` (
  `enroll_id` int(15) NOT NULL,
  `user_id` int(15) DEFAULT NULL,
  `course_id` int(15) DEFAULT NULL,
  `enroll_date` datetime DEFAULT NULL,
  `enroll_status` enum('active','completed') DEFAULT NULL,
  `enroll_progress` int(3) DEFAULT NULL,
  `enroll_completedat` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `tbl_event`
--

CREATE TABLE `tbl_event` (
  `event_id` int(15) NOT NULL,
  `user_id` int(15) DEFAULT NULL,
  `event_name` varchar(60) DEFAULT NULL,
  `event_desc` varchar(300) DEFAULT NULL,
  `event_date` date DEFAULT NULL,
  `event_time` time DEFAULT NULL,
  `event_capacity` int(15) DEFAULT NULL,
  `event_link` varchar(255) DEFAULT NULL,
  `event_createdat` datetime DEFAULT NULL,
  `event_pubmat` varchar(255) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `tbl_eventregistration`
--

CREATE TABLE `tbl_eventregistration` (
  `evreg_id` int(15) NOT NULL,
  `event_id` int(15) DEFAULT NULL,
  `user_id` int(15) DEFAULT NULL,
  `evreg_date` datetime DEFAULT NULL,
  `evreg_linksent` tinyint(1) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `tbl_feedback`
--

CREATE TABLE `tbl_feedback` (
  `fb_id` int(15) NOT NULL,
  `user_id` int(15) DEFAULT NULL,
  `cont_id` int(15) DEFAULT NULL,
  `fb_message` varchar(2000) DEFAULT NULL,
  `fb_createdat` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `tbl_inquiry`
--

CREATE TABLE `tbl_inquiry` (
  `inq_id` int(15) NOT NULL,
  `user_id` int(15) DEFAULT NULL,
  `inq_reason` enum('Consulting Engagement','Corporate Training','Speaking Inquiry','Media or Press','Other') DEFAULT NULL,
  `inq_message` varchar(500) DEFAULT NULL,
  `inq_response` varchar(1000) DEFAULT NULL,
  `inq_status` enum('unread','read') DEFAULT NULL,
  `inq_datereceived` datetime DEFAULT NULL,
  `inq_conversation` varchar(10000) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `tbl_installment`
--

CREATE TABLE `tbl_installment` (
  `inst_id` int(15) NOT NULL,
  `inv_id` int(15) DEFAULT NULL,
  `inst_sequence` int(4) DEFAULT NULL,
  `inst_label` varchar(60) DEFAULT NULL,
  `inst_amount` decimal(10,2) DEFAULT NULL,
  `inst_duedate` date DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `tbl_invoice`
--

CREATE TABLE `tbl_invoice` (
  `inv_id` int(15) NOT NULL,
  `proj_id` int(15) DEFAULT NULL,
  `do_id` int(15) DEFAULT NULL,
  `inv_duedate` date DEFAULT NULL,
  `inv_subtotal` decimal(10,2) DEFAULT NULL,
  `inv_vatrate` decimal(5,4) DEFAULT NULL,
  `inv_totalamount` decimal(10,2) DEFAULT NULL,
  `inv_settledamount` decimal(10,2) DEFAULT NULL,
  `inv_balanceamount` decimal(10,2) DEFAULT NULL,
  `inv_status` enum('draft','sent','paid','void') DEFAULT NULL,
  `inv_description` varchar(300) DEFAULT NULL,
  `inv_createdat` datetime DEFAULT NULL,
  `inv_createdby` varchar(60) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `tbl_invoiceitem`
--

CREATE TABLE `tbl_invoiceitem` (
  `item_id` int(15) NOT NULL,
  `inv_id` int(15) DEFAULT NULL,
  `item_description` varchar(200) DEFAULT NULL,
  `item_quantity` decimal(8,2) DEFAULT NULL,
  `item_unit` enum('item','hour') DEFAULT NULL,
  `item_unitprice` decimal(10,2) DEFAULT NULL,
  `item_sequence` int(4) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `tbl_lessonprogress`
--

CREATE TABLE `tbl_lessonprogress` (
  `lp_id` int(15) NOT NULL,
  `enroll_id` int(15) DEFAULT NULL,
  `lesson_id` int(15) DEFAULT NULL,
  `lp_completedat` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `tbl_meeting`
--

CREATE TABLE `tbl_meeting` (
  `mee_id` int(15) NOT NULL,
  `proj_id` int(15) DEFAULT NULL,
  `mee_sequence` int(4) DEFAULT NULL,
  `mee_title` varchar(150) DEFAULT NULL,
  `mee_scheduledat` datetime DEFAULT NULL,
  `mee_attendance` enum('present','no_show') DEFAULT NULL,
  `mee_attendancemarkedat` datetime DEFAULT NULL,
  `mee_attendanceby` varchar(120) DEFAULT NULL,
  `mee_replaced` int(15) DEFAULT NULL,
  `mee_minutes` varchar(10000) DEFAULT NULL,
  `mee_summary` varchar(5000) DEFAULT NULL,
  `mee_minuteslocked` tinyint(1) DEFAULT NULL,
  `mee_createdat` datetime DEFAULT NULL,
  `mee_missedreason` varchar(1000) DEFAULT NULL,
  `mee_accesscode` char(6) DEFAULT NULL,
  `course_id` int(15) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `tbl_newsletter`
--

CREATE TABLE `tbl_newsletter` (
  `nl_id` int(15) NOT NULL,
  `nl_title` varchar(60) DEFAULT NULL,
  `nl_desc` varchar(300) DEFAULT NULL,
  `nl_body` varchar(10000) DEFAULT NULL,
  `nl_pubdate` date DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `tbl_payment`
--

CREATE TABLE `tbl_payment` (
  `pay_id` int(15) NOT NULL,
  `user_id` int(15) DEFAULT NULL,
  `inv_id` int(15) DEFAULT NULL,
  `inst_id` int(15) DEFAULT NULL,
  `pay_amount` decimal(10,2) DEFAULT NULL,
  `pay_referencenumber` varchar(40) DEFAULT NULL,
  `pay_proofFilename` varchar(60) DEFAULT NULL,
  `pay_date` date DEFAULT NULL,
  `pay_paymentmethod` enum('GCash','Maya','Bank Transfer','Cash') DEFAULT NULL,
  `pay_status` enum('pending','verified') DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `tbl_paymentchannel`
--

CREATE TABLE `tbl_paymentchannel` (
  `chan_id` int(15) NOT NULL,
  `user_id` int(15) DEFAULT NULL,
  `chan_kind` enum('GCash','Maya') DEFAULT NULL,
  `chan_label` varchar(60) DEFAULT NULL,
  `chan_accountname` varchar(60) DEFAULT NULL,
  `chan_accountnumber` varchar(30) DEFAULT NULL,
  `chan_qrimage` varchar(255) DEFAULT NULL,
  `chan_isenabled` tinyint(1) DEFAULT NULL,
  `chan_updatedat` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `tbl_project`
--

CREATE TABLE `tbl_project` (
  `proj_id` int(15) NOT NULL,
  `user_id` int(15) DEFAULT NULL,
  `proj_title` varchar(60) DEFAULT NULL,
  `proj_summary` varchar(300) DEFAULT NULL,
  `proj_uploadedby` varchar(60) DEFAULT NULL,
  `proj_status` enum('draft','active','archived') DEFAULT NULL,
  `proj_contractmeetings` int(4) DEFAULT NULL,
  `proj_datestarted` date DEFAULT NULL,
  `proj_createdat` datetime DEFAULT NULL,
  `proj_contactperson` varchar(100) DEFAULT NULL,
  `proj_contactposition` varchar(100) DEFAULT NULL,
  `proj_companyaddress` varchar(300) DEFAULT NULL,
  `proj_proposaldate` date DEFAULT NULL,
  `proj_investment` decimal(14,2) DEFAULT NULL,
  `proj_paymentterms` varchar(1000) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `tbl_projectcourse`
--

CREATE TABLE `tbl_projectcourse` (
  `pc_id` int(15) NOT NULL,
  `proj_id` int(15) DEFAULT NULL,
  `course_id` int(15) DEFAULT NULL,
  `pc_grantedat` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `tbl_projectdocument`
--

CREATE TABLE `tbl_projectdocument` (
  `doc_id` int(15) NOT NULL,
  `proj_id` int(15) DEFAULT NULL,
  `meet_id` int(15) DEFAULT NULL,
  `doc_filename` varchar(60) DEFAULT NULL,
  `doc_type` enum('file','contract') DEFAULT NULL,
  `doc_createdat` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `tbl_projectparticipant`
--

CREATE TABLE `tbl_projectparticipant` (
  `part_id` int(15) NOT NULL,
  `proj_id` int(15) DEFAULT NULL,
  `user_id` int(15) DEFAULT NULL,
  `part_name` varchar(100) DEFAULT NULL,
  `part_email` varchar(60) DEFAULT NULL,
  `part_addedat` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `tbl_sectionoption`
--

CREATE TABLE `tbl_sectionoption` (
  `opt_id` int(15) NOT NULL,
  `sect_id` int(15) DEFAULT NULL,
  `opt_text` varchar(300) DEFAULT NULL,
  `opt_correct` tinyint(1) DEFAULT NULL,
  `opt_sequence` int(4) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `tbl_sessioncheckin`
--

CREATE TABLE `tbl_sessioncheckin` (
  `chk_id` int(15) NOT NULL,
  `mee_id` int(15) DEFAULT NULL,
  `user_id` int(15) DEFAULT NULL,
  `chk_email` varchar(60) DEFAULT NULL,
  `chk_createdat` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `tbl_subscriber`
--

CREATE TABLE `tbl_subscriber` (
  `sub_id` int(15) NOT NULL,
  `user_id` int(15) DEFAULT NULL,
  `sub_status` enum('active','unsubscribed') DEFAULT NULL,
  `sub_createdat` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `tbl_user`
--

CREATE TABLE `tbl_user` (
  `user_id` int(15) NOT NULL,
  `user_fname` varchar(60) DEFAULT NULL,
  `user_sname` varchar(60) DEFAULT NULL,
  `user_email` varchar(60) DEFAULT NULL,
  `user_country` varchar(60) DEFAULT NULL,
  `user_company` varchar(100) DEFAULT NULL,
  `user_password` varchar(60) DEFAULT NULL,
  `user_role` enum('customer','consultant','accountant') DEFAULT NULL,
  `user_isverified` tinyint(1) DEFAULT NULL,
  `user_status` enum('active','deactivated','blocked','deleted') DEFAULT NULL,
  `user_deactivatedat` datetime DEFAULT NULL,
  `user_deletedat` datetime DEFAULT NULL,
  `user_resetcode` char(64) DEFAULT NULL,
  `user_resetexpireat` datetime DEFAULT NULL,
  `user_createdat` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Indexes for dumped tables
--

--
-- Indexes for table `tbl_appointment`
--
ALTER TABLE `tbl_appointment`
  ADD PRIMARY KEY (`app_id`),
  ADD KEY `idx_tbl_appointment_user_id` (`user_id`);

--
-- Indexes for table `tbl_blockedschedule`
--
ALTER TABLE `tbl_blockedschedule`
  ADD PRIMARY KEY (`block_id`),
  ADD KEY `idx_tbl_blockedschedule_user_id` (`user_id`),
  ADD KEY `idx_tbl_blockedschedule_app_id` (`app_id`);

--
-- Indexes for table `tbl_category`
--
ALTER TABLE `tbl_category`
  ADD PRIMARY KEY (`cat_id`);

--
-- Indexes for table `tbl_content`
--
ALTER TABLE `tbl_content`
  ADD PRIMARY KEY (`cont_id`),
  ADD KEY `idx_tbl_content_nl_id` (`nl_id`),
  ADD KEY `idx_tbl_content_crs_id` (`crs_id`),
  ADD KEY `idx_tbl_content_event_id` (`event_id`);

--
-- Indexes for table `tbl_contenttag`
--
ALTER TABLE `tbl_contenttag`
  ADD PRIMARY KEY (`tag_id`),
  ADD KEY `idx_tbl_contenttag_cont_id` (`cont_id`);

--
-- Indexes for table `tbl_course`
--
ALTER TABLE `tbl_course`
  ADD PRIMARY KEY (`course_id`),
  ADD KEY `idx_tbl_course_cat_id` (`cat_id`);

--
-- Indexes for table `tbl_courserating`
--
ALTER TABLE `tbl_courserating`
  ADD PRIMARY KEY (`rate_id`),
  ADD UNIQUE KEY `uq_tbl_courserating_user_id_course_id` (`user_id`,`course_id`),
  ADD KEY `idx_tbl_courserating_course_id` (`course_id`);

--
-- Indexes for table `tbl_courselesson`
--
ALTER TABLE `tbl_courselesson`
  ADD PRIMARY KEY (`lesson_id`),
  ADD KEY `idx_tbl_courselesson_course_id` (`course_id`);

--
-- Indexes for table `tbl_coursesection`
--
ALTER TABLE `tbl_coursesection`
  ADD PRIMARY KEY (`sect_id`),
  ADD KEY `idx_tbl_coursesection_lesson_id` (`lesson_id`);

--
-- Indexes for table `tbl_enrollment`
--
ALTER TABLE `tbl_enrollment`
  ADD PRIMARY KEY (`enroll_id`),
  ADD KEY `idx_tbl_enrollment_user_id` (`user_id`),
  ADD KEY `idx_tbl_enrollment_course_id` (`course_id`);

--
-- Indexes for table `tbl_event`
--
ALTER TABLE `tbl_event`
  ADD PRIMARY KEY (`event_id`),
  ADD KEY `idx_tbl_event_user_id` (`user_id`);

--
-- Indexes for table `tbl_eventregistration`
--
ALTER TABLE `tbl_eventregistration`
  ADD PRIMARY KEY (`evreg_id`),
  ADD KEY `idx_tbl_eventregistration_event_id` (`event_id`),
  ADD KEY `idx_tbl_eventregistration_user_id` (`user_id`);

--
-- Indexes for table `tbl_feedback`
--
ALTER TABLE `tbl_feedback`
  ADD PRIMARY KEY (`fb_id`),
  ADD KEY `idx_tbl_feedback_user_id` (`user_id`),
  ADD KEY `idx_tbl_feedback_cont_id` (`cont_id`);

--
-- Indexes for table `tbl_inquiry`
--
ALTER TABLE `tbl_inquiry`
  ADD PRIMARY KEY (`inq_id`),
  ADD KEY `idx_tbl_inquiry_user_id` (`user_id`);

--
-- Indexes for table `tbl_installment`
--
ALTER TABLE `tbl_installment`
  ADD PRIMARY KEY (`inst_id`),
  ADD KEY `idx_tbl_installment_inv_id` (`inv_id`);

--
-- Indexes for table `tbl_invoice`
--
ALTER TABLE `tbl_invoice`
  ADD PRIMARY KEY (`inv_id`),
  ADD KEY `idx_tbl_invoice_proj_id` (`proj_id`),
  ADD KEY `idx_tbl_invoice_do_id` (`do_id`);

--
-- Indexes for table `tbl_invoiceitem`
--
ALTER TABLE `tbl_invoiceitem`
  ADD PRIMARY KEY (`item_id`),
  ADD KEY `idx_tbl_invoiceitem_inv_id` (`inv_id`);

--
-- Indexes for table `tbl_lessonprogress`
--
ALTER TABLE `tbl_lessonprogress`
  ADD PRIMARY KEY (`lp_id`),
  ADD KEY `idx_tbl_lessonprogress_enroll_id` (`enroll_id`),
  ADD KEY `idx_tbl_lessonprogress_lesson_id` (`lesson_id`);

--
-- Indexes for table `tbl_meeting`
--
ALTER TABLE `tbl_meeting`
  ADD PRIMARY KEY (`mee_id`),
  ADD KEY `idx_tbl_meeting_proj_id` (`proj_id`),
  ADD KEY `idx_tbl_meeting_mee_replaced` (`mee_replaced`),
  ADD UNIQUE KEY `uq_tbl_meeting_proj_id_mee_accesscode` (`proj_id`,`mee_accesscode`),
  ADD KEY `idx_tbl_meeting_course_id` (`course_id`);

--
-- Indexes for table `tbl_newsletter`
--
ALTER TABLE `tbl_newsletter`
  ADD PRIMARY KEY (`nl_id`);

--
-- Indexes for table `tbl_payment`
--
ALTER TABLE `tbl_payment`
  ADD PRIMARY KEY (`pay_id`),
  ADD KEY `idx_tbl_payment_user_id` (`user_id`),
  ADD KEY `idx_tbl_payment_inv_id` (`inv_id`),
  ADD KEY `idx_tbl_payment_inst_id` (`inst_id`);

--
-- Indexes for table `tbl_paymentchannel`
--
ALTER TABLE `tbl_paymentchannel`
  ADD PRIMARY KEY (`chan_id`),
  ADD KEY `idx_tbl_paymentchannel_user_id` (`user_id`);

--
-- Indexes for table `tbl_project`
--
ALTER TABLE `tbl_project`
  ADD PRIMARY KEY (`proj_id`),
  ADD KEY `idx_tbl_project_user_id` (`user_id`);

--
-- Indexes for table `tbl_projectcourse`
--
ALTER TABLE `tbl_projectcourse`
  ADD PRIMARY KEY (`pc_id`),
  ADD KEY `idx_tbl_projectcourse_proj_id` (`proj_id`),
  ADD KEY `idx_tbl_projectcourse_course_id` (`course_id`);

--
-- Indexes for table `tbl_projectdocument`
--
ALTER TABLE `tbl_projectdocument`
  ADD PRIMARY KEY (`doc_id`),
  ADD KEY `idx_tbl_projectdocument_proj_id` (`proj_id`),
  ADD KEY `idx_tbl_projectdocument_meet_id` (`meet_id`);

--
-- Indexes for table `tbl_projectparticipant`
--
ALTER TABLE `tbl_projectparticipant`
  ADD PRIMARY KEY (`part_id`),
  ADD KEY `idx_tbl_projectparticipant_proj_id` (`proj_id`),
  ADD KEY `idx_tbl_projectparticipant_user_id` (`user_id`);

--
-- Indexes for table `tbl_sectionoption`
--
ALTER TABLE `tbl_sectionoption`
  ADD PRIMARY KEY (`opt_id`),
  ADD KEY `idx_tbl_sectionoption_sect_id` (`sect_id`);

--
-- Indexes for table `tbl_sessioncheckin`
--
ALTER TABLE `tbl_sessioncheckin`
  ADD PRIMARY KEY (`chk_id`),
  ADD UNIQUE KEY `uq_tbl_sessioncheckin_mee_id_chk_email` (`mee_id`,`chk_email`),
  ADD KEY `idx_tbl_sessioncheckin_user_id` (`user_id`);

--
-- Indexes for table `tbl_subscriber`
--
ALTER TABLE `tbl_subscriber`
  ADD PRIMARY KEY (`sub_id`),
  ADD KEY `idx_tbl_subscriber_user_id` (`user_id`);

--
-- Indexes for table `tbl_user`
--
ALTER TABLE `tbl_user`
  ADD PRIMARY KEY (`user_id`);

--
-- Constraints for dumped tables
--

--
-- Constraints for table `tbl_appointment`
--
ALTER TABLE `tbl_appointment`
  ADD CONSTRAINT `fk_17_tbl_appointment_user_id` FOREIGN KEY (`user_id`) REFERENCES `tbl_user` (`user_id`);

--
-- Constraints for table `tbl_blockedschedule`
--
ALTER TABLE `tbl_blockedschedule`
  ADD CONSTRAINT `fk_18_tbl_blockedschedule_user_id` FOREIGN KEY (`user_id`) REFERENCES `tbl_user` (`user_id`),
  ADD CONSTRAINT `fk_19_tbl_blockedschedule_app_id` FOREIGN KEY (`app_id`) REFERENCES `tbl_appointment` (`app_id`);

--
-- Constraints for table `tbl_content`
--
ALTER TABLE `tbl_content`
  ADD CONSTRAINT `fk_07_tbl_content_nl_id` FOREIGN KEY (`nl_id`) REFERENCES `tbl_newsletter` (`nl_id`),
  ADD CONSTRAINT `fk_08_tbl_content_crs_id` FOREIGN KEY (`crs_id`) REFERENCES `tbl_course` (`course_id`),
  ADD CONSTRAINT `fk_09_tbl_content_event_id` FOREIGN KEY (`event_id`) REFERENCES `tbl_event` (`event_id`);

--
-- Constraints for table `tbl_contenttag`
--
ALTER TABLE `tbl_contenttag`
  ADD CONSTRAINT `fk_10_tbl_contenttag_cont_id` FOREIGN KEY (`cont_id`) REFERENCES `tbl_content` (`cont_id`);

--
-- Constraints for table `tbl_course`
--
ALTER TABLE `tbl_course`
  ADD CONSTRAINT `fk_01_tbl_course_cat_id` FOREIGN KEY (`cat_id`) REFERENCES `tbl_category` (`cat_id`);

--
-- Constraints for table `tbl_courserating`
--
ALTER TABLE `tbl_courserating`
  ADD CONSTRAINT `fk_45_tbl_courserating_user_id` FOREIGN KEY (`user_id`) REFERENCES `tbl_user` (`user_id`),
  ADD CONSTRAINT `fk_46_tbl_courserating_course_id` FOREIGN KEY (`course_id`) REFERENCES `tbl_course` (`course_id`);

--
-- Constraints for table `tbl_courselesson`
--
ALTER TABLE `tbl_courselesson`
  ADD CONSTRAINT `fk_02_tbl_courselesson_course_id` FOREIGN KEY (`course_id`) REFERENCES `tbl_course` (`course_id`);

--
-- Constraints for table `tbl_coursesection`
--
ALTER TABLE `tbl_coursesection`
  ADD CONSTRAINT `fk_03_tbl_coursesection_lesson_id` FOREIGN KEY (`lesson_id`) REFERENCES `tbl_courselesson` (`lesson_id`);

--
-- Constraints for table `tbl_enrollment`
--
ALTER TABLE `tbl_enrollment`
  ADD CONSTRAINT `fk_05_tbl_enrollment_course_id` FOREIGN KEY (`course_id`) REFERENCES `tbl_course` (`course_id`),
  ADD CONSTRAINT `fk_06_tbl_enrollment_user_id` FOREIGN KEY (`user_id`) REFERENCES `tbl_user` (`user_id`);

--
-- Constraints for table `tbl_event`
--
ALTER TABLE `tbl_event`
  ADD CONSTRAINT `fk_14_tbl_event_user_id` FOREIGN KEY (`user_id`) REFERENCES `tbl_user` (`user_id`);

--
-- Constraints for table `tbl_eventregistration`
--
ALTER TABLE `tbl_eventregistration`
  ADD CONSTRAINT `fk_15_tbl_eventregistration_event_id` FOREIGN KEY (`event_id`) REFERENCES `tbl_event` (`event_id`),
  ADD CONSTRAINT `fk_16_tbl_eventregistration_user_id` FOREIGN KEY (`user_id`) REFERENCES `tbl_user` (`user_id`);

--
-- Constraints for table `tbl_feedback`
--
ALTER TABLE `tbl_feedback`
  ADD CONSTRAINT `fk_11_tbl_feedback_cont_id` FOREIGN KEY (`cont_id`) REFERENCES `tbl_content` (`cont_id`),
  ADD CONSTRAINT `fk_12_tbl_feedback_user_id` FOREIGN KEY (`user_id`) REFERENCES `tbl_user` (`user_id`);

--
-- Constraints for table `tbl_inquiry`
--
ALTER TABLE `tbl_inquiry`
  ADD CONSTRAINT `fk_20_tbl_inquiry_user_id` FOREIGN KEY (`user_id`) REFERENCES `tbl_user` (`user_id`);

--
-- Constraints for table `tbl_installment`
--
ALTER TABLE `tbl_installment`
  ADD CONSTRAINT `fk_31_tbl_installment_inv_id` FOREIGN KEY (`inv_id`) REFERENCES `tbl_invoice` (`inv_id`);

--
-- Constraints for table `tbl_invoice`
--
ALTER TABLE `tbl_invoice`
  ADD CONSTRAINT `fk_28_tbl_invoice_proj_id` FOREIGN KEY (`proj_id`) REFERENCES `tbl_project` (`proj_id`),
  ADD CONSTRAINT `fk_29_tbl_invoice_do_id` FOREIGN KEY (`do_id`) REFERENCES `tbl_projectdocument` (`doc_id`);

--
-- Constraints for table `tbl_invoiceitem`
--
ALTER TABLE `tbl_invoiceitem`
  ADD CONSTRAINT `fk_30_tbl_invoiceitem_inv_id` FOREIGN KEY (`inv_id`) REFERENCES `tbl_invoice` (`inv_id`);

--
-- Constraints for table `tbl_lessonprogress`
--
ALTER TABLE `tbl_lessonprogress`
  ADD CONSTRAINT `fk_36_tbl_lessonprogress_enroll_id` FOREIGN KEY (`enroll_id`) REFERENCES `tbl_enrollment` (`enroll_id`),
  ADD CONSTRAINT `fk_37_tbl_lessonprogress_lesson_id` FOREIGN KEY (`lesson_id`) REFERENCES `tbl_courselesson` (`lesson_id`);

--
-- Constraints for table `tbl_meeting`
--
ALTER TABLE `tbl_meeting`
  ADD CONSTRAINT `fk_22_tbl_meeting_proj_id` FOREIGN KEY (`proj_id`) REFERENCES `tbl_project` (`proj_id`),
  ADD CONSTRAINT `fk_23_tbl_meeting_mee_replaced` FOREIGN KEY (`mee_replaced`) REFERENCES `tbl_meeting` (`mee_id`),
  ADD CONSTRAINT `fk_42_tbl_meeting_course_id` FOREIGN KEY (`course_id`) REFERENCES `tbl_course` (`course_id`);

--
-- Constraints for table `tbl_payment`
--
ALTER TABLE `tbl_payment`
  ADD CONSTRAINT `fk_32_tbl_payment_user_id` FOREIGN KEY (`user_id`) REFERENCES `tbl_user` (`user_id`),
  ADD CONSTRAINT `fk_34_tbl_payment_inv_id` FOREIGN KEY (`inv_id`) REFERENCES `tbl_invoice` (`inv_id`),
  ADD CONSTRAINT `fk_35_tbl_payment_inst_id` FOREIGN KEY (`inst_id`) REFERENCES `tbl_installment` (`inst_id`);

--
-- Constraints for table `tbl_paymentchannel`
--
ALTER TABLE `tbl_paymentchannel`
  ADD CONSTRAINT `fk_47_tbl_paymentchannel_user_id` FOREIGN KEY (`user_id`) REFERENCES `tbl_user` (`user_id`);

--
-- Constraints for table `tbl_project`
--
ALTER TABLE `tbl_project`
  ADD CONSTRAINT `fk_21_tbl_project_user_id` FOREIGN KEY (`user_id`) REFERENCES `tbl_user` (`user_id`);

--
-- Constraints for table `tbl_projectcourse`
--
ALTER TABLE `tbl_projectcourse`
  ADD CONSTRAINT `fk_38_tbl_projectcourse_proj_id` FOREIGN KEY (`proj_id`) REFERENCES `tbl_project` (`proj_id`),
  ADD CONSTRAINT `fk_39_tbl_projectcourse_course_id` FOREIGN KEY (`course_id`) REFERENCES `tbl_course` (`course_id`);

--
-- Constraints for table `tbl_projectdocument`
--
ALTER TABLE `tbl_projectdocument`
  ADD CONSTRAINT `fk_24_tbl_projectdocument_proj_id` FOREIGN KEY (`proj_id`) REFERENCES `tbl_project` (`proj_id`),
  ADD CONSTRAINT `fk_25_tbl_projectdocument_meet_id` FOREIGN KEY (`meet_id`) REFERENCES `tbl_meeting` (`mee_id`);

--
-- Constraints for table `tbl_projectparticipant`
--
ALTER TABLE `tbl_projectparticipant`
  ADD CONSTRAINT `fk_40_tbl_projectparticipant_proj_id` FOREIGN KEY (`proj_id`) REFERENCES `tbl_project` (`proj_id`),
  ADD CONSTRAINT `fk_41_tbl_projectparticipant_user_id` FOREIGN KEY (`user_id`) REFERENCES `tbl_user` (`user_id`);

--
-- Constraints for table `tbl_sectionoption`
--
ALTER TABLE `tbl_sectionoption`
  ADD CONSTRAINT `fk_04_tbl_sectionoption_sect_id` FOREIGN KEY (`sect_id`) REFERENCES `tbl_coursesection` (`sect_id`);

--
-- Constraints for table `tbl_sessioncheckin`
--
ALTER TABLE `tbl_sessioncheckin`
  ADD CONSTRAINT `fk_43_tbl_sessioncheckin_mee_id` FOREIGN KEY (`mee_id`) REFERENCES `tbl_meeting` (`mee_id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_44_tbl_sessioncheckin_user_id` FOREIGN KEY (`user_id`) REFERENCES `tbl_user` (`user_id`);

--
-- Constraints for table `tbl_subscriber`
--
ALTER TABLE `tbl_subscriber`
  ADD CONSTRAINT `fk_13_tbl_subscriber_user_id` FOREIGN KEY (`user_id`) REFERENCES `tbl_user` (`user_id`);
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
