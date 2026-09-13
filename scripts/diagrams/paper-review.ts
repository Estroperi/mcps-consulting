/**
 * Build the paper review page: every fix, with the text to paste.
 *
 *   npx tsx scripts/diagrams/paper-review.ts
 *
 * Three rules from Wesly's brief shape everything below.
 *
 * Anything already approved stays exactly as it is. Nothing is reworded
 * for taste — a cell only appears here if it contradicts the revised
 * diagrams, contradicts another table, or is a typo.
 *
 * Where a cell does change, it keeps the paper's own words and sentence
 * shape. The replacements are edits to the existing sentence, not new
 * sentences written over the top, so a reader who knows the old table
 * can still recognise the new one.
 *
 * And the title is settled: A Web-Based Consultancy Management System
 * featuring AI-Assisted Client and Project Operations for MCPS
 * Consulting, everywhere it appears.
 *
 * ── Email, after Sya's second pass ──────────────────────────────────
 *
 * Email Service is not an entity. That was the panel's ruling and it
 * stands. But email is still how several of these messages travel, and
 * saying so is not the same as putting a box on the boundary. So the
 * word email stays in the prose, the meeting link comes back as 11.6,
 * the inquiry reply is 12.3 Send Email Response, and 13.2 notifies the
 * customer again. The only phrase that goes is "the external email
 * service", which names it as a party the system exchanges data with.
 * The arrows run to the Customer, who is the party that receives them.
 */

import fs from "node:fs";
import path from "node:path";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const TITLE =
  "A Web-Based Consultancy Management System featuring AI-Assisted Client and Project Operations for MCPS Consulting";

type Fix = {
  /** Row, table or page. */
  where: string;
  /** Which cell or field. */
  field: string;
  /** Quoted from the paper as it stands. */
  before: string;
  /** What to paste in its place. */
  after: string;
  /** One line, only where the reason is not obvious. */
  why?: string;
};

/* ─── 4.1 Product Backlog ────────────────────────────────────────────── */

const BACKLOG: Fix[] = [
  {
    where: "PB001",
    field: "Acceptance Criteria",
    before:
      "Customer must register first before logging in. The system records the registration details and sends a confirmation email. After confirmation, the customer can log in, while the admin and accountant can log in using their authorized accounts. The system redirects to their assigned dashboards and allows password reset for incorrect or forgotten credentials",
    after:
      "Customer must register first before logging in. The system records the registration details and sends a confirmation email. After confirmation, the customer can log in, while the admin and accountant can log in using their authorized accounts. The system redirects to their assigned dashboards and allows password reset for incorrect or forgotten credentials.",
    why: "Only the full stop at the end. The confirmation email stays — it never named Email Service as a party.",
  },
  {
    where: "PB003",
    field: "Status",
    before: "(blank)",
    after: "In Progress",
    why: "Every other row carries one. If feedback shipped with the content site, use Finished instead.",
  },
  {
    where: "PB003 to PB015",
    field: "Sprint",
    before: "(blank)",
    after: "Sprint 2",
    why: "Only PB001 and PB002 say Sprint 1. Put the real sprint number in — the point is that no cell stays blank.",
  },
  {
    where: "PB005",
    field: "Priority",
    before: "Could",
    after: "Should",
    why: "The only Could in the backlog, while events are named as a headline feature in both the executive summary and the project context.",
  },
  {
    where: "PB005",
    field: "Acceptance Criteria",
    before:
      "Customers can join the upcoming events displayed in the system with full details. The customer inputs their full name and email to register. A confirmation is sent through the external email service. The customer receives another message when the admin sends the meeting link.",
    after:
      "Customers can join the upcoming events displayed in the system with full details. The customer inputs their full name and email to register. A confirmation is sent to the customer's registered email address. The registration is made available to the admin in the registrant list.",
    why: "The confirmation email stays; only external email service goes. The meeting link moves out of here entirely — it is the link to a consultation, so it belongs to Book an Appointment.",
  },
  {
    where: "PB007",
    field: "Acceptance Criteria",
    before:
      "The customer can pay through Gcash or Maya. The system records the payment details against the course or the invoice being settled, and submits it for verification. Access or the invoice balance is updated once the payment is verified.",
    after:
      "The customer can pay through GCash or Maya. The system records the payment details against the course or the invoice being settled, and records the payment as confirmed. Access or the invoice balance is updated once the payment is recorded.",
    why: "The Accountant stopped verifying when Verify Payment merged into Manage Invoice and Payment. GCash also takes a capital C.",
  },
  {
    where: "PB010",
    field: "I want to be able to…",
    before:
      "I can manage newsletters, events, and courses through one dashboard by publishing, editing and deleting content and sending event meeting links, and track subscriber, feedback, event registrant and enrollee lists.",
    after:
      "I can manage newsletters, events, and courses through one dashboard by publishing, editing and deleting content, and track subscriber, feedback, event registrant and enrollee lists.",
  },
  {
    where: "PB010",
    field: "Acceptance Criteria",
    before:
      "The admin can create and publish newsletters, events and courses with the required details, edit and delete published content, view customer feedback and subscribers, view event registrants and course enrollees, and send meeting links to all registered customers through the external email service. Published content is displayed on the website for Customers to view.",
    after:
      "The admin can create and publish newsletters, events and courses with the required details, edit and delete published content, view customer feedback and subscribers, and view event registrants and course enrollees. Published content is displayed on the website for Customers to view.",
    why: "The meeting link clause goes. The link belongs to Manage Appointment, not to content, so 11.0 has no sending step at all.",
  },
  {
    where: "PB011",
    field: "Acceptance Criteria",
    before:
      "Admin can view pending booking requests, approve or reject them, select an available time slot, provide a meeting link or rejection reason, and block unavailable dates or schedules from customer bookings. The customer is notified of the decision through the external email service.",
    after:
      "Admin can view pending booking requests, approve or reject them, select an available time slot, provide a meeting link or rejection reason, and block unavailable dates or schedules from customer bookings. The meeting link for an approved booking is sent to the customer by email, and the booking status is displayed to the customer through Book an Appointment.",
    why: "Two things separate here. 13.3 Send Meeting Link by Email follows an approval and only an approval. The decision itself is not sent anywhere — it is the status, and 8.4 View Appointment Status already reads it.",
  },
  {
    where: "PB012",
    field: "Acceptance Criteria",
    before:
      "The system records submitted inquiries and forwards them to the admin for review. After reviewing the inquiry details, the admin enters a response, which is saved with the inquiry and sent to the customer through the external email service.",
    after:
      "The system records submitted inquiries and forwards them to the admin for review. After reviewing the inquiry details, the admin enters a response, which is saved with the inquiry and sent to the customer's registered email address, and the inquiry is closed once the response is sent.",
    why: "Sending is 12.3 Send Email Response on the revised sheet, and the closing step is added.",
  },
  {
    where: "PB013",
    field: "Acceptance Criteria, accountant sentence",
    before:
      "Accountant can read engagement details to support billing and view all customer-shared files, but cannot attach documents or modify records.",
    after:
      "Accountant can read engagement details to support billing and download the signed contract, but cannot attach documents or modify records.",
    why: "The accountant receives the contract, not the whole document library.",
  },
  {
    where: "PB014",
    field: "I want to be able to…",
    before:
      "I can create and manage invoices, record payments, and verify submitted payments to maintain accurate financial records.",
    after:
      "I can create and manage invoices, record payments, and review submitted payments to maintain accurate financial records.",
  },
  {
    where: "PB014",
    field: "Acceptance Criteria",
    before:
      "Accountant can create and issue invoices, attach invoice files to share with customers, set installment schedules, record cash payments, and verify submitted payments, while the system automatically updates the corresponding invoice status upon payment verification, logs verified payments in the activity log, and makes issued invoices available to customers on their project.",
    after:
      "Accountant can create and issue invoices, attach invoice files to share with customers, set installment schedules, record cash payments, and review the payment list, while the system automatically updates the corresponding invoice balance when a payment is recorded, logs recorded payments in the activity log, and makes issued invoices available to customers on their project.",
  },
  {
    where: "PB015",
    field: "Acceptance Criteria, opening clause",
    before:
      "Accountant can select a year or report period and export a sales report derived directly from verified payments and issued invoices",
    after:
      "Accountant can select a year or report period and export a sales report derived directly from recorded payments and issued invoices",
  },
  {
    where: "PB007, PB009, PB010, PB011, PB013, PB014",
    field: "Status",
    before: "In progress",
    after: "In Progress",
    why: "Both spellings appear. This one sits better beside Finished.",
  },
];

/* ─── 4.2 Event Table ────────────────────────────────────────────────── */

const EVENTS: Fix[] = [
  {
    where: "Row 1, Register",
    field: "Use Case",
    before: "Register",
    after: "Log In «extend» Register",
    why: "Register is an extension of Log In now, not a use case of its own. Writing it this way keeps the row and matches the use case diagram.",
  },
  {
    where: "Row 1, Register",
    field: "Response",
    before:
      "The system displays the registration form, creates a new customer account, and sends a confirmation through the external email service.",
    after:
      "The system displays the registration form, creates a new customer account, and sends a confirmation to the customer's registered email address.",
  },
  {
    where: "Enroll Course",
    field: "Response",
    before:
      "The enrollment record is created. Free courses grant access immediately; premium courses proceed to payment and are granted access once the payment is verified.",
    after:
      "The enrollment record is created. Free courses grant access immediately; premium courses proceed to payment and are granted access once the payment is recorded.",
  },
  {
    where: "Send Payment",
    field: "Response",
    before:
      "The payment details are recorded and submitted for verification. Once verified, course access is granted or the invoice balance is updated.",
    after:
      "The payment details are recorded and confirmed. Once recorded, course access is granted or the invoice balance is updated.",
  },
  {
    where: "Manage Services Content",
    field: "Response",
    before:
      "Published content is made available on the website. Subscriber, feedback, registrant and enrollee lists are displayed, and meeting links are sent to registered participants.",
    after:
      "Published content is made available on the website. Subscriber, feedback, registrant and enrollee lists are displayed.",
    why: "The meeting link moves to Manage Appointment. Nothing else on this row changes.",
  },
  {
    where: "Manage Appointment",
    field: "Response",
    before:
      "The booking status is updated, the system calendar is updated, and the customer is notified of the decision.",
    after:
      "The booking status is updated, the system calendar is updated, and the meeting link for an approved booking is sent to the customer by email. The customer views the booking status through Book an Appointment.",
    why: "The link is sent; the decision is read. Destination stays Admin, Customer.",
  },
  {
    where: "Manage Invoice and Payments",
    field: "Use Case",
    before: "Manage Invoice and Payments",
    after: "Manage Invoice and Payment",
    why: "Singular on level 1 and in Table 4.17. The gap analysis says Payments too — change it there as well.",
  },
  {
    where: "Manage Invoice and Payment",
    field: "Response, middle clause",
    before:
      "updates the related invoice or enrollment status after payment verification",
    after:
      "updates the related invoice or enrollment status when the payment is recorded",
  },
];

/* ─── 4.1.4 Use Case Full Descriptions ───────────────────────────────── */

const USECASES: Fix[] = [
  {
    where: "Table 4.3 Register",
    field: "Triggering Event",
    before: "The user clicks the “Sign Up” button and proceeds to enter their credentials.",
    after: "The user clicks the “Register” button and proceeds to enter their credentials.",
    why: "The event table says the Register button. One name for one button.",
  },
  {
    where: "Table 4.3 Register",
    field: "Postconditions, third bullet",
    before:
      "A confirmation is sent to the user's email address through the external email service",
    after: "A confirmation is sent to the user's registered email address.",
    why: "Only the words external email service go. The verification email itself stays, and so does the flow that sends it.",
  },
  {
    where: "Table 4.4 Log In",
    field: "Brief Description, first sentence",
    before:
      "This use case allowed registered users to surely login into the system using their registered credentials.",
    after:
      "This use case allows registered users to log in to the system using their registered credentials.",
  },
  {
    where: "Table 4.4",
    field: "Caption",
    before: "Table 4.4: Log In use case full case description",
    after: "Table 4.4: Log In use case full description",
  },
  {
    where: "Table 4.5",
    field: "Caption",
    before: "Table 4.5: View Services Content case full case description",
    after: "Table 4.5: View Services Content use case full description",
  },
  {
    where: "Table 4.10 Send Payment",
    field: "Scenario",
    before:
      "Customer wants to enroll in a premium course offered through the MCPS Consulting platform.",
    after:
      "Customer wants to pay for a premium course or settle an engagement invoice through the MCPS Consulting platform.",
    why: "The backlog and the event table both say the payment can settle an invoice. The scenario was narrower than the rest of the paper.",
  },
  {
    where: "Table 4.10 Send Payment",
    field: "Brief Description, last clause",
    before:
      "while the system records and tracks the payment status for verification with the help of payment gateway.",
    after:
      "while the system records the payment against the course or the invoice being settled with the help of a payment gateway.",
  },
  {
    where: "Table 4.10 Send Payment",
    field: "Actors",
    before: "Customer, Accountant",
    after: "Customer",
    why: "The Accountant is not in Send Payment any more, and the use case diagram links it to the Customer only.",
  },
  {
    where: "Table 4.10 Send Payment",
    field: "Related Use Case",
    before: "Verify Payment, Manage Invoice",
    after: "Enroll Course, Manage Invoice and Payment",
    why: "Verify Payment no longer exists; the panel merged it.",
  },
  {
    where: "Table 4.10 Send Payment",
    field: "Postconditions, second bullet",
    before: "The client's enrollment status is updated for payment verification.",
    after:
      "The enrollment status or invoice balance is updated once the payment is recorded.",
  },
  {
    where: "Table 4.10 Send Payment",
    field: "Flow of Activities",
    before:
      "Actor 1–5 with two steps beginning “Selects a payment”; System 1.1–5.1 including “Sends the payment record to the accountant for verification”",
    after:
      "Actor\n1. Completes the course enrollment process or opens an issued invoice.\n2. Reviews the amount due and the payment instructions.\n3. Selects a payment method and submits payment details.\n4. Confirms the payment submission.\n\nSystem\n1.1 Records the enrollment details and displays the required payment information.\n2.1 Provides the available payment options.\n3.1 Validates and records the submitted payment information.\n4.1 Records the payment as confirmed and updates the course access or the invoice balance.",
    why: "The old steps 3 and 4 both began “Selects a payment”, and 3.1 read “Validates the records the submitted payment information”.",
  },
  {
    where: "Table 4.10 Send Payment",
    field: "Exception Conditions, second bullet",
    before:
      "If the payment is not verified by the Accountant, the enrollment status will remain pending.",
    after:
      "If the payment is not completed, the enrollment status will remain pending and access is not granted.",
  },
  {
    where: "Table 4.14 Manage Inquiry",
    field: "Actors",
    before: "Customer, Admin",
    after: "Admin",
    why: "The use case diagram links Manage Inquiry to the Admin. Add the Customer to Stakeholders instead, below.",
  },
  {
    where: "Table 4.14 Manage Inquiry",
    field: "Stakeholders, add a bullet",
    before: "(only Admin is listed)",
    after:
      "● Customer: Receives the response to the inquiry they submitted.",
  },
  {
    where: "Table 4.14 Manage Inquiry",
    field: "Related Use Case",
    before: "Send Inquiry",
    after: "Utilize AI Assistance and Send Inquiry",
    why: "Send Inquiry was merged into it.",
  },
  {
    where: "Table 4.14 Manage Inquiry",
    field: "Postconditions, third bullet",
    before: "The customer receives the admin reply external email service.",
    after: "The customer receives the admin reply at their registered email address, and the inquiry is closed.",
    why: "A word was missing from this bullet. Only external email service is reworded.",
  },
  {
    where: "Table 4.14 Manage Inquiry",
    field: "Flow of Activities",
    before:
      "Actor 1 Logs into the system, paired with System 1.1 Displays the list of customer inquiries",
    after:
      "Actor\n1. Logs into the system.\n2. Navigates to the Inquiries Dashboard.\n3. Selects an inquiry to review.\n4. Enters a response to the inquiry.\n5. Clicks Send Reply.\n\nSystem\n1.1 Verifies the credentials and opens the admin dashboard.\n2.1 Displays the list of customer inquiries.\n3.1 Displays the complete inquiry details.\n4.1 Validates the response.\n5.1 Saves the response, sends it to the customer's registered email address, and closes the inquiry.",
    why: "The columns were off by one the whole way down. Only 1.1 is new text; the rest are the same lines moved down a row.",
  },
  {
    where: "Table 4.15 Manage Appointment",
    field: "Postconditions, last two bullets",
    before:
      "● The customer receives an email notification containing the booking status and, if approved, the meeting link.\n● The customer is notified of the decision through the external email service.",
    after:
      "● The meeting link for an approved booking is sent to the customer by email.\n● The booking status is displayed to the customer through Book an Appointment.",
    why: "Two bullets said the same thing, and both sent the decision. What is emailed is the link. The status is read, not sent.",
  },
  {
    where: "Table 4.15 Manage Appointment",
    field: "Flow of Activities",
    before: "The actor column starts at step 2, so every pair is off by one",
    after:
      "Actor\n1. The admin navigates to the “Bookings” page.\n2. The admin selects a pending appointment request.\n3. The admin reviews the booking request.\n4. The admin approves the booking request and selects one of the customer’s preferred time slots.\n5. The admin enters the meeting link and submits the approval.\n6. The admin blocks unavailable dates or time slots when necessary.\n\nSystem\n1.1 The system displays all pending and processed appointment requests.\n2.1 The system displays the customer’s booking details, including the selected date and three preferred time slots.\n3.1 The system allows the admin to approve or reject the request.\n4.1 The system updates the booking status to approved.\n5.1 The system saves the approval and sends the selected schedule and meeting link to the customer by email.\n6.1 The system updates the booking calendar, making the blocked schedule unavailable for future bookings.",
    why: "Same steps, renumbered from 1, with request → requests, updated → updates, to approve → to approved, and the stray apostrophe in slot’s removed.",
  },
  {
    where: "Table 4.16 Manage Project Lead",
    field: "Brief Description, third sentence",
    before:
      "System rules automatically calculate progress, fix attendance records, and add replacement meetings for missed sessions without changing contracted totals.",
    after:
      "System rules automatically calculate progress, lock attendance records once recorded, and add replacement meetings for missed sessions without changing contracted totals.",
    why: "fix reads as repair. The postcondition two lines down already says locked.",
  },
  {
    where: "Table 4.16 Manage Project Lead",
    field: "Related Use Case",
    before: "Manage Invoice and Payments",
    after: "Manage Invoice and Payment",
  },
  {
    where: "Table 4.16 Manage Project Lead",
    field: "Stakeholders, Admin and Accountant bullets",
    before:
      "● Admin :To create projects…\n● Accountant : To view engagement details, contracts, and shared files to support billing without modifying records.",
    after:
      "● Admin: To create projects, manage session plans, record attendance/minutes, and maintain engagement records.\n● Accountant: To view engagement details and the signed contract to support billing without modifying records.",
    why: "Spacing around the colon, and the accountant sees the contract rather than every shared file.",
  },
  {
    where: "Table 4.17 Manage Invoice and Payment",
    field: "Scenario",
    before:
      "The accountant wants to create and manage invoices and verify payments for customer transactions.",
    after:
      "The accountant wants to create and manage invoices and review the payments recorded against them.",
  },
  {
    where: "Table 4.17 Manage Invoice and Payment",
    field: "Brief Description, last two sentences",
    before:
      "The accountant can view invoice and payment details, set installment schedules, record cash payments, and verify submitted online payments. Verified payments update the related invoice or enrollment status and are recorded in the activity log.",
    after:
      "The accountant can view invoice and payment details, set installment schedules, record cash payments, and review submitted online payments. Recorded payments update the related invoice balance and are logged in the activity log.",
  },
  {
    where: "Table 4.17 Manage Invoice and Payment",
    field: "Related Use Case",
    before: "Manage Project lead",
    after: "Manage Project Lead",
  },
  {
    where: "Table 4.17 Manage Invoice and Payment",
    field: "Stakeholders, first bullet",
    before: "● Accountant: Creates, updates, verifies, and manages invoices and payment",
    after: "● Accountant: Creates, updates, issues, and manages invoices and payments.",
  },
  {
    where: "Table 4.17 Manage Invoice and Payment",
    field: "Preconditions, first bullet",
    before: "The accountant is logged in into the system.",
    after: "The accountant is logged in to the system.",
  },
  {
    where: "Table 4.17 Manage Invoice and Payment",
    field: "Postconditions, last three bullets",
    before:
      "● The customer receives an email notification regarding the issued invoice and payment\n● Payment records are successfully created or updated\n● Verified payments update the related invoice status",
    after:
      "● The customer receives an email notification regarding the issued invoice and payment.\n● Payment records are successfully created or updated.\n● Recorded payments update the related invoice balance.",
  },
  {
    where: "Table 4.17 Manage Invoice and Payment",
    field: "Flow of Activities",
    before:
      "Admin or Accountant logs in and navigates to the Project Leads page. Admin clicks “Add Project Lead”. Admin enters project lead details. Customer navigates to “Track Progress”. Customer downloads shared documents.",
    after:
      "Actor\n1. The Accountant navigates to the Transaction Dashboard.\n2. The Accountant selects the project lead to be billed and enters the invoice line items.\n3. The Accountant sets an installment schedule where required.\n4. The Accountant issues the invoice.\n5. The Accountant opens the payment list.\n\nSystem\n1.1 The system displays the issued invoices and the payments recorded against them.\n2.1 The system records the draft invoice and links it to the selected project lead.\n3.1 The system records the installment details against the invoice.\n4.1 The system marks the invoice as issued and makes it available to the customer on their project.\n5.1 The system displays the payments recorded through the platform with their references, and updates the invoice balance for each one.",
    why: "This is the big one. The flow in the paper is Manage Project Lead's, pasted in — Actors says Accountant while the steps have the Admin adding project leads and the Customer downloading documents.",
  },
  {
    where: "Table 4.17 Manage Invoice and Payment",
    field: "Exception Conditions, second bullet",
    before:
      "If there is no project available or the selected project does not have a signed contract, the system prevent invoice creation.",
    after:
      "If there is no project available or the selected project does not have a signed contract, the system prevents invoice creation.",
  },
  {
    where: "Table 4.18 Generate Sales Report",
    field: "Triggering Event",
    before:
      "The Accountant logs into the system, accesses the Transaction dashboard,selects the desired report type, and sets the applicable date range and filters and clicks “export”.",
    after:
      "The Accountant logs into the system, accesses the Transaction dashboard, selects the report period or year, and clicks “export”.",
    why: "Missing space after the comma, and the backlog says a year or report period — not a report type with date filters.",
  },
  {
    where: "Table 4.18 Generate Sales Report",
    field: "Brief Description",
    before:
      "the Accountant generates sales figures derived directly from verified payments and issued invoices",
    after:
      "the Accountant generates sales figures derived directly from recorded payments and issued invoices",
  },
  {
    where: "Table 4.18 Generate Sales Report",
    field: "Flow of Activities, actor step 2",
    before:
      "The Accountant selects the desired report type and applies the necessary filters, such as date range, transaction status, or category.",
    after: "The Accountant selects the year or report period.",
    why: "Same reason as the triggering event: the filters listed here are not in PB015.",
  },
];

/* ─── 4.2 Gap Analysis ───────────────────────────────────────────────── */

const GAP: Fix[] = [
  {
    where: "Impact column, the whole table",
    field: "How Impact is set",
    before:
      "PB003 Should → Mid, PB004 Should → Mid, PB015 Should → Mid, but PB008 Should → High. PB005 is Could → Mid, so no row is ever Low.",
    after:
      "Must → High. Should → Mid. Could → Low.\n\nWith PB005 raised to Should, that gives: PB001 High, PB002 High, PB003 Mid, PB004 Mid, PB005 Mid, PB006 High, PB007 High, PB008 Mid, PB009 High, PB010 High, PB011 High, PB012 High, PB013 High, PB014 High, PB015 Mid.",
    why: "This is the question you asked. Only PB008 moves. If you think booking is genuinely High impact, raise PB008's priority to Must in the backlog instead and leave the Impact alone — but the two tables have to agree one way or the other.",
  },
  {
    where: "PB0144",
    field: "Product Backlog ID",
    before: "PB0144",
    after: "PB014",
  },
  {
    where: "PB001",
    field: "Impact",
    before: "HIgh",
    after: "High",
  },
  {
    where: "PB006",
    field: "Proposed Changes, last clause",
    before: "premium courses are released once payment is verified.",
    after: "premium courses are released once the payment is recorded.",
  },
  {
    where: "PB007",
    field: "Proposed Changes, last sentence",
    before:
      "The payment details are recorded against what is being paid for and submitted for verification.",
    after:
      "The payment details are recorded against what is being paid for and confirmed on submission.",
  },
  {
    where: "PB005",
    field: "Proposed Changes",
    before:
      "Adds an event registration feature where a customer registers through the website, receives an email confirmation, and later receives the meeting link.",
    after:
      "Adds an event registration feature where a customer registers through the website, receives an email confirmation, and appears on the admin's registrant list.",
    why: "The confirmation stays. The meeting link belongs to Book an Appointment.",
  },
  {
    where: "PB011",
    field: "Proposed Changes",
    before:
      "Provides a Manage Appointment feature where staff can view, approve, reject or reschedule requests, block unavailable dates, and have the customer notified automatically.",
    after:
      "Provides a Manage Appointment feature where staff can view, approve or reject requests, block unavailable dates, and send the meeting link for an approved booking to the customer by email.",
    why: "reschedule goes — the level-2 sheet has approve or reject and block schedule, and no reschedule step. And what is sent is the link, not the decision: the decision is the status, read through Book an Appointment.",
  },
  {
    where: "PB013",
    field: "Proposed Changes, accountant clause",
    before: "while accountants read engagement records and view shared customer files",
    after: "while accountants read engagement records and download the signed contract",
  },
  {
    where: "PB014",
    field: "Proposed Changes, second sentence",
    before:
      "records cash payments, and verifies submitted payments. Issued invoices and current balance appear on the customer's project.",
    after:
      "records cash payments, and reviews the payments recorded against each invoice. Issued invoices and current balance appear on the customer's project.",
  },
  {
    where: "PB015",
    field: "Proposed Changes",
    before:
      "Provides a Generate Sales Reports feature where the accountant can filter transaction records by date, client, or status, then generate and export reports, as well as print or download receipts.",
    after:
      "Provides a Generate Sales Reports feature where the accountant selects a year or report period, then generates and exports a sales report containing the overall summary, a monthly breakdown, and the itemized transactions behind them.",
    why: "PB015's own acceptance criteria says a year or report period. Client and status filters are not in the backlog, and receipts appear nowhere else in the paper.",
  },
  {
    where: "Caption",
    field: "Table number",
    before: "Table 4.20: Gap Analysis",
    after: "Table 4.19: Gap Analysis",
    why: "The use case tables end at 4.18 and there is no 4.19.",
  },
];

/* ─── Everything else ────────────────────────────────────────────────── */

const ELSEWHERE: Fix[] = [
  {
    where: "Cover page",
    field: "Title",
    before: "A Web-Based Consultancy Management System\nFor MCPS Consulting",
    after: TITLE,
    why: "Settled. Use the same wording on the cover, in the executive summary, and in the context diagram's system box.",
  },
  {
    where: "Executive Summary, page i",
    field: "The bracketed note above the text",
    before:
      "(Refer to the following when writing this part of your paper: How to Write an Executive Summary for Your Proposal How to Write a Compelling Executive Summary)",
    after: "(delete)",
    why: "The template instruction is printed in the submitted document.",
  },
  {
    where: "List of Tables, page iii",
    field: "The whole list",
    before: "The heading, and nothing under it.",
    after:
      "Table 4.1: Product Backlog\nTable 4.2: Event Table\nTable 4.3: Register use case full description\nTable 4.4: Log In use case full description\nTable 4.5: View Services Content use case full description\nTable 4.6: Submit Feedback use case full description\nTable 4.7: Utilize AI Assistance and Send Inquiry use case full description\nTable 4.8: Register Event use case full description\nTable 4.9: Enroll Course use case full description\nTable 4.10: Send Payment use case full description\nTable 4.11: Book an Appointment use case full description\nTable 4.12: Manage User Account use case full description\nTable 4.13: Manage Services Content use case full description\nTable 4.14: Manage Inquiry use case full description\nTable 4.15: Manage Appointment use case full description\nTable 4.16: Manage Project Lead use case full description\nTable 4.17: Manage Invoice and Payment use case full description\nTable 4.18: Generate Sales Report use case full description\nTable 4.19: Gap Analysis",
  },
  {
    where: "Page 51 onwards",
    field: "Section numbers in the body",
    before: "5.1 System Analysis and Design, 5.1.1 Context Diagram … 5.1.6 Deployment Diagram",
    after:
      "4.3 System Analysis and Design, 4.3.1 Context Diagram, 4.3.2 Data Flow Diagrams, 4.3.3 Entity-Relationship Diagrams, 4.3.4 Activity Diagrams, 4.3.5 Sequence Diagrams, 4.3.6 Deployment Diagram",
    why: "The table of contents already has them as 4.3. The body disagrees with its own contents page.",
  },
  {
    where: "Page 62",
    field: "Chapter number",
    before: "II. Results and Discussion",
    after: "V. Results and Discussion",
  },
  {
    where: "3.1.3 Software",
    field: "Four spellings and one word choice",
    before:
      "Youtube … two separate Google Calendar … excel is used to record information … Google Drive stores presentations, contracts, worksheets, and documentaries. Google forms are also used",
    after:
      "YouTube … two separate Google Calendars … Excel is used to record information … Google Drive stores presentations, contracts, worksheets, and documents. Google Forms are also used",
  },
  {
    where: "3.1.4 Network",
    field: "Two small things",
    before:
      "These include password protection, for Google accounts … allows employees to work from places",
    after:
      "These include password protection for Google accounts … allows employees to work from different places",
  },
  {
    where: "3.2.1 People, second paragraph",
    field: "Add one sentence at the start",
    before: "The Accountant will use the system to manage financial records…",
    after:
      "Customers will use the system to view the firm's published content, register for events, enroll in courses, book appointments, and follow their own engagements. The Accountant will use the system to manage financial records…",
    why: "The section names the Admin and the Accountant as system users and leaves out the Customer, who appears on more sheets than either.",
  },
];

/* ─── The two rewrites ───────────────────────────────────────────────── */

const EXEC = [
  `This project document outlines the development of ${TITLE}, a consulting firm specializing in Human Resources (HR) and Organizational Development (OD). The project aims to provide the organization with a centralized digital platform where the firm can present its services, interact with clients, manage its external activities, and expand its online offerings through a single platform.`,
  "MCPS Consulting currently relies on various platforms such as social media, email, spreadsheets, cloud storage, Notion, and separate calendar accounts. This setup results in scattered information, inefficient record management, unsynchronized schedules, and difficulties in monitoring inquiries and project progress. The proposed system addresses these challenges by consolidating essential business processes into a single web-based platform.",
  "The system will provide functionalities for managing appointments, client inquiries, project leads, transactions, events, and learning resources through the website. Customers will be able to access the firm's services, portfolio, newsletters, events, and learning resources through the website, and once registered may subscribe for updates, submit feedback, register for events, enroll in courses, send payments, and follow their own engagements. Admins manage user accounts, services content, appointments, inquiries, and project leads, where a lead is opened against a signed contract, a meeting plan records the sessions contracted, and progress is calculated from recorded attendance. Accountants encode and issue invoices against those contracts, set installment schedules, review the payments recorded against them, and generate sales reports for a selected period.",
  "An AI assistant, Clairéa, will also be integrated to help users navigate the platform, provide information based on published MCPS Consulting content, assist in finding relevant services, events, courses, and other resources, and support the submission of formal inquiries when further assistance is needed.",
  "Through the implementation of this system, MCPS Consulting is expected to achieve improved operational efficiency, organized information management, enhanced customer accessibility, and a stronger digital presence. The Learning Hub gives the firm a channel to distribute and monetize educational content. Overall, the project supports the firm's digital transformation by establishing a unified and scalable platform that can contribute to improved service delivery and long-term organizational growth.",
];

const EXEC_NOTES = [
  "Paragraphs 1, 2, 4 and 5 are the ones you already have. Only the marked phrases move.",
  "a A becomes the settled title, once.",
  "can result in becomes results in. The Statement of the Problem asserts these as facts two pages later, so hedging here reads as uncertainty about your own findings.",
  "events, webinars becomes events. A webinar is an event and the rest of the paper treats them as one.",
  "The stray comma in monitor, and access is gone along with the sentence it sat in — that sentence is now the Admin and Accountant sentences, which say the same thing by role.",
  "Paragraph 3 is the one that is genuinely rewritten. The old one listed features in a run and never named the Accountant or the meeting plan, which is the largest thing in the system.",
  "may also provide opportunities for the firm to distribute and monetize becomes gives the firm a channel to distribute and monetize. Same claim, stated once.",
];

const CONTEXT = [
  "The goal of this project is to design and develop a centralized web-based platform that consolidates the core needs of the business into one digital ecosystem. The public-facing website will serve as the professional home of MCPS Consulting, showcasing client credentials, services, and client portfolio, while allowing potential clients to book appointments directly through an integrated scheduling system. Central to this experience is Clairéa, an AI chatbot assistant named after the concept of clarity. Clairéa functions not as a scripted decision tree but as an intelligent language module capable of understanding what a Customer needs, navigating them to the right section of the platform, and engaging in natural conversation to answer questions in real time from the content MCPS Consulting has published, whether a Customer is exploring services, looking for a specific course, or trying to reach the team. When a question goes beyond what has been published, Clairéa carries the same conversation into a formal inquiry, so the Customer does not have to start again somewhere else.",
  "The internal system will function as a lightweight CRM where the team can log inquiries, monitor project statuses, and store files in an organized manner, replacing the current fragmented Excel and Notion setup. A project lead is opened against a signed contract, and the meeting plan drawn from that contract records how many sessions were agreed. Attendance is recorded once per session and session minutes are written up alongside it, and the system calculates progress as delivered sessions against contracted sessions, so the Customer and the team read the same figure without either having to ask the other.",
  "The Learning Hub will offer courses organized by topic, with free courses opening immediately and premium courses opening once the payment has been recorded. Content is also organized into browsable categories for users who prefer to discover rather than search.",
  "Additionally, to simplify event management and audience engagement, the system will include a Newsletter and Event Registration Dashboard. This feature allows MCPS Consulting to announce upcoming webinars, workshops, and training sessions directly through the platform. Users can register for events with a single click and receive their confirmation and meeting link by email, while the system provides MCPS with a centralized dashboard to monitor registration numbers and attendee details. This eliminates the need for manual tracking of attendees via social media or spreadsheets and reduces the administrative burden previously encountered when organizing webinars and public events.",
  "The platform also gives the firm's outsourced accountants a place to work. Invoices are encoded against the contract the engagement was opened on, installment schedules are set where required, payments recorded through the platform appear against the invoice they settle, and sales reports for a selected period are generated from those records rather than compiled by hand from separate files.",
  "Together, these components will enable MCPS Consulting to reach a wider audience, serve customers more efficiently, and transition from a personal-brand-driven model into a scalable, sustainable consulting enterprise.",
];

const CONTEXT_NOTES = [
  "Everything before this — the firm, the outsourced support, the fragmented workflow, Figure 1.1 — is untouched, as you asked.",
  "four core needs becomes the core needs. There are five components now that the accountant's side is written in, and a reader who counts would find four described and five listed.",
  "Paragraph 1 keeps its sentence, its clauses and its whether a Customer is exploring… ending. Two clauses are added: answers come from published content, and the conversation becomes an inquiry when it cannot. That is the merge the panel asked for.",
  "Paragraph 2 keeps its opening sentence word for word and gains the contract, the meeting plan, attendance, minutes and derived progress. monitor project statuses stays, because it is still true — it is now followed by what the monitoring is made of.",
  "Paragraph 3 loses aggregating Mrs. Tina's social media content, the subscriptions, and the AI search bar that analyses video transcripts and content metadata. None of the three has a backlog item or a process, and a feature described here but missing from the backlog is the easiest question a panel can ask.",
  "Paragraph 4 keeps its opening and its closing, and keeps the email. What goes is registered Gmail accounts, which was too specific, along with track RSVPs and send automated follow-up communications — neither is in the backlog, and the rest of the paper says registrants rather than RSVPs.",
  "Paragraph 5 is new. The Accountant is an actor on the use case diagram and owns two of the fifteen processes, and did not appear in the project context at all.",
  "The closing paragraph is unchanged.",
];

/* ─── Diagram change that came out of this ───────────────────────────── */

const DIAGRAM_NOTE = [
  "Email Service is still not an entity, and that is not being reopened. What changed is that email is allowed to be named where it actually happens — in a process, and in the prose — rather than being scrubbed out of the paper altogether.",
  "11.6 SEND MEETING LINK BY EMAIL joins the Manage Services Content sheet, fed by the registrant list from 11.5. View Enrollee renumbers to 11.7. Level 1 gains Meeting Link Details in from the Admin and Meeting Link out to the Customer.",
  "12.3 is SEND EMAIL RESPONSE rather than SEND RESPONSE. Same box, same arrows, the channel now named.",
  "The meeting link is not a content step. It is the link to a consultation, so it is 13.3 SEND MEETING LINK BY EMAIL on Manage Appointment, reached only from an approval, and BLOCK SCHEDULE renumbers to 13.4. Manage Services Content has no sending step at all, and View Enrollee renumbers back to 11.6.",
  "13.2 sends nothing to the Customer. The decision is the status, and 8.4 View Appointment Status is already the process that reads it — two routes to one answer is two things to keep in step.",
  "In every case the arrow runs to the Customer, because the Customer is the party that receives the message. Email is how it travels, which is a fact about the mechanism and belongs in the process name and the description, not in a box on the boundary.",
  "The backlog, the event table and use case 4.16 all say session minutes, and the system writes them. The Manage Project Lead level-2 sheet was the only place the step was missing, so the sheet moved rather than the paper.",
  "9.5 RECORD SESSION MINUTES is added between Record Meeting Attendance and Update Project Progress. The four boxes below it renumber: progress is 9.6, view project list is 9.7, view project document is 9.8, view invoice is 9.9.",
  "Level 1 gains two flows on 9.0 to balance it: Session Minutes in from the Admin, and Session Minutes Records out to D7. Level 0 gains Session Minutes on the Admin.",
  "The redrawn sheet is on the diagrams page.",
];

/* ─── The page ───────────────────────────────────────────────────────── */

const table = (rows: Fix[]) => `
  <div class="fixes">
    ${rows.map((f) => `
    <article class="fix">
      <div class="fix-head">
        <span class="fix-where">${esc(f.where)}</span>
        <span class="fix-field">${esc(f.field)}</span>
      </div>
      <div class="ba">
        <div class="before">
          <span class="ba-label">as it stands</span>
          <p>${esc(f.before).replace(/\n/g, "<br>")}</p>
        </div>
        <div class="after">
          <span class="ba-label">paste this</span>
          <p>${esc(f.after).replace(/\n/g, "<br>")}</p>
        </div>
      </div>
      ${f.why ? `<p class="why">${esc(f.why)}</p>` : ""}
    </article>`).join("")}
  </div>`;

const all = [...BACKLOG, ...EVENTS, ...USECASES, ...GAP, ...ELSEWHERE];

const html = `<title>MCPS Paper Fixes</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,600;1,6..72,400&family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap">

<style>
  :root {
    --ground:#f6f2ea; --surface:#fffdf9; --ink:#241a12; --ink-soft:#5c4d3c;
    --ink-faint:#8a7862; --rule:#e2d8c6; --rule-soft:#efe8da;
    --maroon:#7c1d2e; --gold:#8a6416; --green:#2f6146;
    --cut:#fbf3f0; --keep:#f2f7f2;
    --shadow:0 1px 2px rgba(60,44,26,.05), 0 10px 30px -18px rgba(60,44,26,.28);
    --display:"Newsreader", Georgia, "Times New Roman", serif;
    --body:"IBM Plex Sans", ui-sans-serif, system-ui, sans-serif;
    --mono:"IBM Plex Mono", ui-monospace, "Cascadia Code", monospace;
  }
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme="light"]) {
      --ground:#14100b; --surface:#1c1710; --ink:#f0e7d7; --ink-soft:#c0ae92;
      --ink-faint:#8e7d64; --rule:#3a2f20; --rule-soft:#2a2217;
      --maroon:#e29aab; --gold:#d7ae5f; --green:#8fc9a8;
      --cut:#241519; --keep:#161f18;
      --shadow:0 1px 2px rgba(0,0,0,.5), 0 10px 34px -18px rgba(0,0,0,.85);
    }
  }
  :root[data-theme="dark"] {
    --ground:#14100b; --surface:#1c1710; --ink:#f0e7d7; --ink-soft:#c0ae92;
    --ink-faint:#8e7d64; --rule:#3a2f20; --rule-soft:#2a2217;
    --maroon:#e29aab; --gold:#d7ae5f; --green:#8fc9a8;
    --cut:#241519; --keep:#161f18;
    --shadow:0 1px 2px rgba(0,0,0,.5), 0 10px 34px -18px rgba(0,0,0,.85);
  }

  * { box-sizing:border-box; }
  body {
    margin:0; background:var(--ground); color:var(--ink);
    font-family:var(--body); font-size:15px; line-height:1.62;
    -webkit-font-smoothing:antialiased;
  }
  .wrap { max-width:72rem; margin:0 auto; padding:3rem 1.5rem 5rem; }

  .mast { border-bottom:2px solid var(--ink); padding-bottom:1.5rem; }
  .eyebrow {
    font-family:var(--mono); font-size:.7rem; letter-spacing:.18em;
    text-transform:uppercase; color:var(--maroon); margin:0 0 .6rem;
  }
  h1 {
    font-family:var(--display); font-weight:600;
    font-size:clamp(2rem,4.6vw,3.1rem); line-height:1.08;
    letter-spacing:-.015em; margin:0; text-wrap:balance;
  }
  h1 em { font-style:italic; font-weight:400; color:var(--maroon); }
  .standfirst { margin:.9rem 0 0; max-width:62ch; font-size:1.06rem; color:var(--ink-soft); }

  .facts {
    display:flex; flex-wrap:wrap; gap:0 2.4rem; margin-top:1.6rem;
    padding-top:1.1rem; border-top:1px solid var(--rule-soft);
  }
  .fact { display:flex; flex-direction:column; gap:.1rem; }
  .fact dt {
    font-family:var(--mono); font-size:.66rem; letter-spacing:.14em;
    text-transform:uppercase; color:var(--ink-faint);
  }
  .fact dd { margin:0; font-family:var(--display); font-size:1.5rem; font-variant-numeric:tabular-nums; }

  section { margin-top:3.4rem; }
  h2 {
    font-family:var(--display); font-weight:600; font-size:1.6rem;
    letter-spacing:-.01em; margin:0 0 .35rem;
  }
  .lede { margin:0 0 1.4rem; max-width:66ch; color:var(--ink-soft); }
  p { max-width:68ch; }

  /* A fix is a single object: where it is, then the two versions side by
     side. Two columns rather than a table, because the replacement text
     is paragraphs and a table cell would set it in a strip four words
     wide. */
  .fixes { display:flex; flex-direction:column; gap:1.1rem; }
  .fix {
    border:1px solid var(--rule-soft); border-radius:3px;
    background:var(--surface); overflow:hidden;
  }
  .fix-head {
    display:flex; flex-wrap:wrap; align-items:baseline; gap:.3rem .9rem;
    padding:.7rem 1rem; border-bottom:1px solid var(--rule-soft);
  }
  .fix-where { font-family:var(--mono); font-size:.78rem; color:var(--maroon); }
  .fix-field {
    font-family:var(--mono); font-size:.66rem; letter-spacing:.12em;
    text-transform:uppercase; color:var(--ink-faint);
  }
  .ba { display:grid; grid-template-columns:1fr 1fr; }
  .before, .after { padding:.9rem 1rem 1.1rem; }
  .before { background:var(--cut); border-right:1px solid var(--rule-soft); }
  .after { background:var(--keep); }
  .ba-label {
    display:block; font-family:var(--mono); font-size:.6rem;
    letter-spacing:.14em; text-transform:uppercase; margin-bottom:.4rem;
  }
  .before .ba-label { color:var(--maroon); }
  .after .ba-label { color:var(--green); }
  .before p { margin:0; font-size:.88rem; color:var(--ink-faint); max-width:none; }
  .after p { margin:0; font-size:.92rem; max-width:none; }
  .why {
    margin:0; padding:.7rem 1rem; border-top:1px solid var(--rule-soft);
    font-size:.85rem; color:var(--ink-faint); max-width:none;
  }
  @media (max-width:52rem) {
    .ba { grid-template-columns:1fr; }
    .before { border-right:0; border-bottom:1px solid var(--rule-soft); }
  }

  .draft {
    background:var(--surface); border:1px solid var(--rule);
    border-left:3px solid var(--green); border-radius:3px;
    padding:1.6rem 1.8rem; box-shadow:var(--shadow); margin-top:1.2rem;
  }
  .draft p {
    margin:0 0 1rem; font-family:var(--display); font-size:1.02rem;
    line-height:1.62; max-width:72ch;
  }
  .draft p:last-child { margin:0; }
  .changes { margin-top:1.3rem; }
  .changes summary {
    font-family:var(--mono); font-size:.7rem; letter-spacing:.14em;
    text-transform:uppercase; color:var(--maroon); cursor:pointer;
  }
  .changes ul { margin:.8rem 0 0; padding-left:1.1rem; color:var(--ink-soft); font-size:.9rem; }
  .changes li { margin:.35rem 0; max-width:70ch; }

  .callout {
    margin:1.4rem 0 0; padding:1.1rem 1.3rem; background:var(--surface);
    border:1px solid var(--rule-soft); border-left:3px solid var(--gold);
    border-radius:3px;
  }
  .callout p { margin:0 0 .6rem; }
  .callout p:last-child { margin:0; }
  .callout ul { margin:.4rem 0 0; padding-left:1.1rem; }
  .callout li { margin:.3rem 0; max-width:70ch; }

  .titlebar {
    margin-top:1.2rem; padding:1rem 1.2rem; border:1px solid var(--green);
    border-radius:3px; background:var(--keep);
    font-family:var(--display); font-size:1.1rem; line-height:1.45;
  }

  footer {
    margin-top:4rem; padding-top:1.5rem; border-top:1px solid var(--rule);
    font-size:.88rem; color:var(--ink-faint);
  }
</style>

<div class="wrap">

  <header class="mast">
    <p class="eyebrow">MCPS Consulting &middot; paper fixes &middot; MSYADD1</p>
    <h1>Every fix, with the text <em>to paste</em>.</h1>
    <p class="standfirst">
      Left column is the paper as it stands, right column is what replaces it.
      Anything not listed here is approved and stays exactly as written. Where
      a cell does change, it keeps your words and your sentence shape &mdash;
      these are edits to the sentence you have, not new sentences written over
      the top.
    </p>
    <dl class="facts">
      <div class="fact"><dt>Fixes</dt><dd>${all.length}</dd></div>
      <div class="fact"><dt>Backlog</dt><dd>${BACKLOG.length}</dd></div>
      <div class="fact"><dt>Event table</dt><dd>${EVENTS.length}</dd></div>
      <div class="fact"><dt>Use cases</dt><dd>${USECASES.length}</dd></div>
      <div class="fact"><dt>Gap analysis</dt><dd>${GAP.length}</dd></div>
      <div class="fact"><dt>Elsewhere</dt><dd>${ELSEWHERE.length}</dd></div>
    </dl>
  </header>

  <section>
    <h2>The title</h2>
    <p class="lede">Settled. Use this wording on the cover page, in the executive summary, and in the context diagram's system box.</p>
    <div class="titlebar">${esc(TITLE)}</div>
  </section>

  <section>
    <h2>Two things to search for first</h2>
    <div class="callout">
      <p>
        Before working through the list, run two find-and-replaces. They
        account for most of it, and a panel that spots one will look for the
        rest.
      </p>
      <ul>
        <li>
          <b>verify, verified, verification &mdash; delete.</b> The Accountant
          stopped verifying when Verify Payment merged into Manage Invoice and
          Payment. The payment arrives already confirmed. Eleven places across
          four sections, and every one has to change.
        </li>
        <li>
          <b>the external email service &mdash; reword, don't delete.</b> That
          phrase names email as a party the system exchanges data with, which
          is what the panel threw out. Email itself is fine. Replace the phrase
          with <i>by email</i> or <i>to the customer's registered email
          address</i> and the sentence keeps its meaning. Seven places.
        </li>
      </ul>
    </div>
  </section>

  <section>
    <h2>Executive Summary</h2>
    <p class="lede">
      Paragraphs 1, 2, 4 and 5 are yours, with the marked phrases changed.
      Paragraph 3 is the one genuinely rewritten &mdash; it never named the
      Accountant or the meeting plan.
    </p>
    <div class="draft">
      ${EXEC.map((p) => `<p>${esc(p)}</p>`).join("")}
    </div>
    <details class="changes" open>
      <summary>What changed</summary>
      <ul>${EXEC_NOTES.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>
    </details>
  </section>

  <section>
    <h2>Project Context, the proposed half</h2>
    <p class="lede">
      Everything above this &mdash; the firm, the outsourced support, the
      fragmented workflow, Figure 1.1 &mdash; is untouched. This replaces from
      <i>The goal of this project is to design and develop&hellip;</i> to the
      end of the section.
    </p>
    <div class="draft">
      ${CONTEXT.map((p) => `<p>${esc(p)}</p>`).join("")}
    </div>
    <details class="changes" open>
      <summary>What changed</summary>
      <ul>${CONTEXT_NOTES.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>
    </details>
  </section>

  <section>
    <h2>Table 4.19 &middot; Gap Analysis</h2>
    <p class="lede">
      The first entry is the question you asked: whether the gap analysis
      follows the product backlog.
    </p>
    ${table(GAP)}
  </section>

  <section>
    <h2>Table 4.1 &middot; Product Backlog</h2>
    ${table(BACKLOG)}
  </section>

  <section>
    <h2>Table 4.2 &middot; Event Table</h2>
    ${table(EVENTS)}
  </section>

  <section>
    <h2>Tables 4.3 to 4.18 &middot; Use Case Full Descriptions</h2>
    <p class="lede">
      All sixteen exist and every level-1 process is covered. What is wrong is
      inside three of them.
    </p>
    ${table(USECASES)}
  </section>

  <section>
    <h2>Outside the four tables</h2>
    ${table(ELSEWHERE)}
  </section>

  <section>
    <h2>What moved on the diagram side</h2>
    <p class="lede">
      Everything above moves the paper. These move the diagram instead,
      because the paper was right.
    </p>
    <div class="callout">
      ${DIAGRAM_NOTE.map((n) => `<p>${esc(n)}</p>`).join("")}
    </div>
  </section>

  <footer>
    <p>
      Figure captions are not listed here. From Figure 4.3 onwards they still
      name the old process set &mdash; Register, View Project Lead, Manage
      Invoice, and Figure 4.16 Manage Inquiry &mdash; and every one of them
      changes when the new sheets go in. Renumbering them before that is
      renumbering something about to be replaced.
    </p>
  </footer>

</div>
`;

const out = path.join(process.cwd(), "public", "diagrams", "paper-review.html");
fs.writeFileSync(out, html);
console.log(`${out}  ${(html.length / 1024).toFixed(0)} KB   ${all.length} fixes`);
