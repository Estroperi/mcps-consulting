/**
 * What actually happens on each sheet, step by step.
 *
 * A DFD says which data moves where. It does not say what the person
 * typed to start it or what they get back, and that is the half a reader
 * needs in order to check the diagram against the system. So each sheet
 * gets a walkthrough: who acts, what crosses the arrow, and what the box
 * on the other end does with it.
 *
 * Every flow name below is quoted from the diagram. If a label changes
 * in level2.ts and not here, the walkthrough is describing a system that
 * no longer exists — which is why the drift check in level2-page.ts reads
 * both and complains.
 */

export type Step = {
  /** Where the step starts: an actor, a sub-process, or a store. */
  from: string;
  /** The flow's label, exactly as the diagram spells it. */
  flow: string;
  /** Where it lands and what happens there. */
  does: string;
};

export type Walk = {
  /** One sentence: what the person came here to do. */
  opens: string;
  steps: Step[];
  /** One sentence: what they walk away with. */
  ends: string;
};

/** Keyed by figure — the parent's number, or the figure's key where a process has two (see figureId). */
export const WALK: Record<string, Walk> = {
  "1.0-register": {
    opens:
      "A customer without an account wants one. Only customers register here; staff accounts are made by the admin in Manage User Account.",
    steps: [
      {
        from: "Customer",
        flow: "Registration Details",
        does: "They fill in their first name, last name, email and password. 1.1 Enter Registration Details checks them against the Stored User Records in D1, so an email already in use is refused and the form asks again.",
      },
      {
        from: "1.1 Enter Registration Details",
        flow: "Account Confirmation",
        does: "The details are valid, so a confirmation email goes to the address they gave.",
      },
      {
        from: "1.1 Enter Registration Details",
        flow: "Pending Account Details",
        does: "Held for 1.2 until the customer confirms the address is theirs.",
      },
      {
        from: "1.2 Confirm Email Address",
        flow: "New Account Data",
        does: "The customer opens the link in the email, and the account is written to D1.",
      },
    ],
    ends: "The customer has an account with a confirmed email, ready to log in at 1.3.",
  },

  "1.0-login": {
    opens:
      "Somebody wants into the system. The customer, the admin and the accountant use the same page, and which console opens is decided by the account, not by the page.",
    steps: [
      {
        from: "Customer, Admin or Accountant",
        flow: "Login Credentials",
        does: "They type their email and password. 1.3 Enter Login Credentials compares them with the Stored User Records and reads the role on the account.",
      },
      {
        from: "1.3 Enter Login Credentials",
        flow: "Account Confirmation",
        does: "They match, so the user is signed in to the console their role opens: the customer dashboard, the admin console or the finance console.",
      },
      {
        from: "Customer, Admin or Accountant",
        flow: "Reset Request",
        does: "Somebody who forgot their password asks for a reset. 1.4 Request Password Reset finds the account in D1.",
      },
      {
        from: "1.4 Request Password Reset",
        flow: "Verification Code",
        does: "A code goes to the account's email address.",
      },
      {
        from: "Customer, Admin or Accountant",
        flow: "Verification Code",
        does: "They type the code into 1.5 Enter Verification Code, which checks it and asks again while it is wrong.",
      },
      {
        from: "1.6 Set New Password",
        flow: "Updated Password",
        does: "They choose a New Password, and it is written to D1. They sign in with it at 1.3.",
      },
    ],
    ends: "The user is signed in to the console their role allows — after a reset, with the new password.",
  },

  "2.0": {
    opens: "A customer is reading the public site.",
    steps: [
      {
        from: "Customer",
        flow: "Page Request",
        does: "They open the services pages. 2.1 Browse Services Content reads the Published Content from D2.",
      },
      {
        from: "2.1 Browse Services Content",
        flow: "Content List",
        does: "What the company has published is shown to them.",
      },
      {
        from: "Customer",
        flow: "Page Request",
        does: "They open one piece of content, and 2.2 View Content Details shows it in full.",
      },
      {
        from: "Customer",
        flow: "Subscription Data",
        does: "If they want updates, 2.3 Subscribe to Updates takes their signed-in account and writes the Subscriber Details to D2.",
      },
    ],
    ends: "The customer has read what they came for, and may now be subscribed to what comes next.",
  },

  "3.0": {
    opens:
      "A customer wants to say something about what they read. The customer does one thing here, and that is why there is no second level.",
    steps: [
      {
        from: "Customer",
        flow: "Feedback Details",
        does: "They write it and submit. 3.0 Submit Feedback saves it to D2 and shows it under the post.",
      },
    ],
    ends: "The feedback is stored against the content it is about, where the admin reads it in 11.2.",
  },

  "4.0": {
    opens:
      "A customer has a question. They ask the assistant, and when it cannot answer, the same thread becomes an inquiry for the admin.",
    steps: [
      {
        from: "Customer",
        flow: "Chatbot Inquiry",
        does: "They type the question. 4.1 Ask AI Assistance reads it and searches the Published Content in D2.",
      },
      {
        from: "4.1 Ask AI Assistance",
        flow: "Chatbot Recommendation",
        does: "The answer found in the content goes back to the customer in the chat.",
      },
      {
        from: "4.1 Ask AI Assistance",
        flow: "Unanswered Inquiry",
        does: "The assistant could not fully answer, or the customer still needs help, so the chat opens the inquiry form.",
      },
      {
        from: "Customer",
        flow: "Inquiry Message",
        does: "They fill in the reason and the message in 4.2 Fill In Inquiry Form.",
      },
      {
        from: "4.3 Send Inquiry to Admin",
        flow: "Inquiry Details",
        does: "The inquiry is recorded in D3 with the chat transcript, so the admin can see what was already tried.",
      },
      {
        from: "4.3 Send Inquiry to Admin",
        flow: "Inquiry Confirmation",
        does: "The customer is told a person has it.",
      },
    ],
    ends: "Either the customer has their answer in the chat, or their question is waiting for the admin in 12.1.",
  },

  "5.0": {
    opens: "A customer wants a seat at an upcoming free webinar.",
    steps: [
      {
        from: "D4 Enrollment and Event Records",
        flow: "Event Details",
        does: "5.1 View Events shows the events still open.",
      },
      {
        from: "5.1 View Events",
        flow: "Event List",
        does: "The customer picks one in 5.2 Select Event.",
      },
      {
        from: "5.2 Select Event",
        flow: "Selected Event",
        does: "If it still has a slot, the registration form opens.",
      },
      {
        from: "Customer",
        flow: "Event Registration",
        does: "They submit their first name, last name and email. 5.3 Submit Event Registration validates it and saves the Event Registrant Details to D4.",
      },
      {
        from: "5.3 Submit Event Registration",
        flow: "Registration Confirmation",
        does: "The customer is emailed that they have a seat.",
      },
    ],
    ends: "The customer holds a seat, and the admin sees them on the registrant list in 11.3.",
  },

  "6.0": {
    opens: "A customer wants to take a course in the Learning Hub.",
    steps: [
      {
        from: "D4 Enrollment and Event Records",
        flow: "Course Details",
        does: "6.1 View Course shows the published courses.",
      },
      {
        from: "6.1 View Course",
        flow: "Course List",
        does: "6.2 Search Published Content narrows the list to what they are looking for.",
      },
      {
        from: "Customer",
        flow: "Course Selection",
        does: "They choose one in 6.3 Select Course.",
      },
      {
        from: "6.3 Select Course",
        flow: "Free Course",
        does: "A free course goes to 6.4 Enroll Free Course, which grants access and saves the Enrollee Details to D4.",
      },
      {
        from: "6.3 Select Course",
        flow: "Premium Course",
        does: "A premium course goes to 6.5 Enroll Premium Course, which waits for the Confirmed Payment in D5 that 7.0 writes.",
      },
      {
        from: "6.5 Enroll Premium Course",
        flow: "Course Access",
        does: "Once the payment is there, the course opens and the enrollee is saved.",
      },
    ],
    ends: "The customer is enrolled, and the course's lessons are open to them.",
  },

  "7.0": {
    opens: "A customer is paying — for a premium course, or an invoice instalment.",
    steps: [
      {
        from: "Customer",
        flow: "Payment Details",
        does: "They see what is owed in 7.1 Check Payment Amount.",
      },
      {
        from: "7.1 Check Payment Amount",
        flow: "Payment Amount",
        does: "The amount goes to 7.2 Pay Online, where they pay with GCash or Maya.",
      },
      {
        from: "7.2 Pay Online",
        flow: "Customer Payment",
        does: "They pay through GCash or Maya and submit the reference number it gives them; the payment is recorded in D5.",
      },
      {
        from: "7.2 Pay Online",
        flow: "Payment Confirmation",
        does: "The customer is told it went through.",
      },
    ],
    ends: "The payment is on record in D5, where 6.5 and 14.4 read it.",
  },

  "8.0": {
    opens: "A customer wants a consultation.",
    steps: [
      {
        from: "D6 Appointment Records",
        flow: "Available Slots",
        does: "8.1 Check Availability shows the calendar with booked and blocked days taken out.",
      },
      {
        from: "Customer",
        flow: "Preferred Slot",
        does: "They pick a date and up to three times in 8.2 Select Date and Time.",
      },
      {
        from: "8.2 Select Date and Time",
        flow: "Chosen Date and Time",
        does: "8.3 Submit Booking Request sends it, and the Appointment Details are saved to D6 as pending.",
      },
      {
        from: "8.4 View Appointment Status",
        flow: "Current Status",
        does: "Later, the customer reads whether the admin approved or rejected it.",
      },
    ],
    ends: "The request is waiting for the admin in 13.1, and the customer can check on it any time.",
  },

  "9.0": {
    opens:
      "An engagement, from the admin opening it to the customer reading what came out of it.",
    steps: [
      {
        from: "Admin",
        flow: "New Project Lead",
        does: "9.1 Add New Project saves the Project Details to D7.",
      },
      {
        from: "Admin",
        flow: "Attached Project Document",
        does: "9.2 Attach Project Contract stores the contract, and the Shared Project Document goes to the accountant, who bills against it.",
      },
      {
        from: "Admin",
        flow: "Meeting Plan Details",
        does: "9.3 Set Meeting Plan sets how many sessions were contracted and when.",
      },
      {
        from: "Admin",
        flow: "Attendance Record",
        does: "After each meeting, 9.4 Record Meeting Attendance saves who came and updates the project's progress.",
      },
      {
        from: "9.4 Record Meeting Attendance",
        flow: "Missed Session",
        does: "A no-show goes to 9.5 Reschedule Session, where the admin sets a new date.",
      },
      {
        from: "Admin",
        flow: "Session Minutes",
        does: "9.7 Record Session Minutes saves the notes, and the AI summary with them, while 9.6 Share Project Document shares the files.",
      },
      {
        from: "9.8 View Project List",
        flow: "Project Progress",
        does: "The customer sees their projects and how far along each one is.",
      },
      {
        from: "Customer",
        flow: "Selected Project",
        does: "They open one in 9.9 View Project Document and read the Document List.",
      },
      {
        from: "9.10 View Issued Invoice",
        flow: "Issued Invoice",
        does: "They read the invoice the accountant issued, from D8.",
      },
    ],
    ends: "Every contracted session is delivered, recorded and shared, and the customer can read all of it.",
  },

  "10.0": {
    opens: "The admin decides who can sign in.",
    steps: [
      {
        from: "10.1 Manage User Account",
        flow: "User Account List",
        does: "The admin opens user accounts, and the list is read from D1.",
      },
      {
        from: "Admin",
        flow: "New Account Details",
        does: "For a new staff member, 10.2 Enter New Account Details validates the details and writes the New User Account to D1.",
      },
      {
        from: "10.3 Select User Account",
        flow: "Selected Account",
        does: "For someone already on the list, the admin picks their account.",
      },
      {
        from: "Admin",
        flow: "Account Update",
        does: "10.4 Edit Account Details takes the changes, and 10.5 Update Role and Access saves the Updated User Records.",
      },
      {
        from: "Admin",
        flow: "Deactivation Request",
        does: "For a staff member who has left, 10.6 Deactivate User Account revokes their sign-in and saves the Updated User Records.",
      },
    ],
    ends: "The user records say who can sign in, and 1.3 checks them every time someone does.",
  },

  "11.0": {
    opens: "The admin runs the public site and reads who responded to it.",
    steps: [
      {
        from: "11.1 View Course Enrollee",
        flow: "Enrollee List",
        does: "The admin sees who enrolled in each course, read from D4.",
      },
      {
        from: "11.2 View Subscriber and Feedback",
        flow: "Subscriber/Feedback List",
        does: "The admin sees the subscribers and the feedback left on the posts.",
      },
      {
        from: "11.3 View Event Registrant",
        flow: "Registrant List",
        does: "The admin sees who registered for an event, and that list is who the link goes to.",
      },
      {
        from: "Admin",
        flow: "Meeting Link Details",
        does: "11.4 Send Meeting Link by Email sends the link to every registrant.",
      },
      {
        from: "11.4 Send Meeting Link by Email",
        flow: "Meeting Link",
        does: "Each registrant receives it by email.",
      },
      {
        from: "Admin",
        flow: "New Content Details",
        does: "11.5 Compose Newsletter, Event, or Course publishes it — tagged new for a week — or keeps it as a draft, in D2.",
      },
      {
        from: "Admin",
        flow: "Selected Content",
        does: "11.6 Edit or Delete Event changes or removes it, and the Updated Content Details are saved.",
      },
    ],
    ends: "The site shows what the admin published, and the admin knows who is reading, registering and enrolling.",
  },

  "12.0": {
    opens: "The admin answers the inquiries the assistant could not.",
    steps: [
      {
        from: "12.1 View Inquiry",
        flow: "Inquiry List",
        does: "The admin reads the inquiry and its chat transcript from D3.",
      },
      {
        from: "Admin",
        flow: "Addressed Inquiry",
        does: "They write the reply in 12.2 Send Inquiry Response, which saves it to D3 and closes the inquiry.",
      },
      {
        from: "12.2 Send Inquiry Response",
        flow: "Inquiry Response",
        does: "The reply reaches the customer by email.",
      },
    ],
    ends: "The customer has a person's answer, and the inquiry is closed.",
  },

  "13.0": {
    opens: "The admin answers a booking request.",
    steps: [
      {
        from: "13.1 View Booking Request",
        flow: "Appointment List",
        does: "The admin reads the pending request and the customer's preferred times from D6.",
      },
      {
        from: "Admin",
        flow: "Approval Decision",
        does: "If a time works, 13.2 Mark Request Approved updates the request.",
      },
      {
        from: "Admin",
        flow: "Meeting Link Details",
        does: "13.3 Schedule Virtual Meeting takes the meeting link, and 13.4 Pick Preferred Time fixes the time.",
      },
      {
        from: "13.4 Pick Preferred Time",
        flow: "Meeting Link",
        does: "The customer is emailed the decision and the link.",
      },
      {
        from: "13.5 Mark Request Rejected",
        flow: "Rejected Request",
        does: "If none of the times work, the admin rejects it and enters the reason in 13.6.",
      },
      {
        from: "13.6 Enter Rejection Reason",
        flow: "Booking Decision",
        does: "The customer is emailed the decision with the reason.",
      },
      {
        from: "Admin",
        flow: "Blocked Slot",
        does: "Separately, 13.7 Block Schedule takes a date off the calendar so nobody can book it.",
      },
    ],
    ends: "Every request is answered once — approved with a time and a link, or rejected with a reason — and 8.4 shows the customer which.",
  },

  "14.0": {
    opens: "The accountant bills an engagement and follows the payments in.",
    steps: [
      {
        from: "Accountant",
        flow: "Encoded Invoice",
        does: "14.1 Encode Invoice takes the line items and saves the Invoice Details to D8.",
      },
      {
        from: "Accountant",
        flow: "Installment Schedule",
        does: "If it is paid by instalments, 14.2 Set Payment Plan splits it.",
      },
      {
        from: "14.2 Set Payment Plan",
        flow: "Installment Details",
        does: "14.3 Issue Invoice issues it, and the customer is notified.",
      },
      {
        from: "14.4 View Payment List",
        flow: "Payment List",
        does: "The accountant sees the payments that came in, read from D5.",
      },
      {
        from: "14.4 View Payment List",
        flow: "Online Payment",
        does: "A GCash or Maya payment is encoded in 14.5.",
      },
      {
        from: "14.4 View Payment List",
        flow: "Cash Payment",
        does: "A cash payment is encoded in 14.6.",
      },
      {
        from: "14.5 Encode Online Payment",
        flow: "Updated Invoice Balance",
        does: "Either way, a receipt is generated, the balance is updated, and the invoice is marked paid once nothing is left.",
      },
    ],
    ends: "The invoice's balance in D8 says exactly what is still owed.",
  },

  "15.0": {
    opens: "The accountant wants the sales for a period.",
    steps: [
      {
        from: "Accountant",
        flow: "Report Period",
        does: "They choose the dates in 15.1 Select Report Period, which compiles the Payment Records, the Invoice Details and the Enrollment Details into a report.",
      },
      {
        from: "15.1 Select Report Period",
        flow: "Compiled Sales Report",
        does: "Handed to 15.2 Print Sales Report.",
      },
      {
        from: "15.2 Print Sales Report",
        flow: "Sales Report",
        does: "The accountant gets the report, to read or to print.",
      },
    ],
    ends: "The period's sales, by month and by source — or a plain statement that there were none.",
  },
};
