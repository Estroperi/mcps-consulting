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

export const WALK: Record<string, Walk> = {
  "1.0": {
    opens:
      "Somebody wants into the system. Three kinds of people use the same door, and which console opens on the other side is decided by the account, not by the door.",
    steps: [
      {
        from: "Customer, Admin or Accountant",
        flow: "Login Credentials",
        does: "They type an email address and a password. 1.1 Input Credentials takes both without judging either.",
      },
      {
        from: "1.1 Input Credentials",
        flow: "Entered Account Details",
        does: "Handed to 1.2 Check Account, which is the only box allowed to talk to the user store.",
      },
      {
        from: "D1 User Records",
        flow: "Stored User Records",
        does: "1.2 reads the stored record for that email and compares the password against it.",
      },
      {
        from: "1.2 Check Account",
        flow: "Correct Account Details",
        does: "They match, so 1.3 Authenticate User Roles reads the role on the record and opens the console that role is entitled to.",
      },
      {
        from: "1.3 Authenticate User Roles",
        flow: "Account Confirmation",
        does: "Goes back to whichever of the three signed in. The same arrow serves all three because the answer is the same shape.",
      },
      {
        from: "1.2 Check Account",
        flow: "Incorrect Account Details",
        does: "The other branch. 1.4 Show Login Error says the email or password is wrong, without saying which, so nobody can use the form to discover which addresses are registered.",
      },
      {
        from: "1.4 Show Login Error",
        flow: "Login Error Message",
        does: "Returned to the person who tried, with a reset link attached.",
      },
      {
        from: "1.4 Show Login Error",
        flow: "Reset Link",
        does: "Offers 1.5 Reset Password. Nothing happens yet: a link is an offer, not a reset.",
      },
      {
        from: "Customer, Admin or Accountant",
        flow: "Reset Request",
        does: "They follow the link and set a new password. 1.5 writes the Updated Password to D1 and the old one stops working.",
      },
      {
        from: "Customer",
        flow: "Registration Details",
        does: "A person with no account at all. 1.6 Register New Account checks D1 for that email first, writes New Account Data if it is free, and returns an Account Confirmation. It sits inside Log In because registering is something you do once, on the way in.",
      },
    ],
    ends: "The person is either inside the console their role entitles them to, or looking at an error that tells them how to recover.",
  },

  "2.0": {
    opens:
      "A customer is reading the public site: services, articles, upcoming events. Subscribing happens here rather than beside it, because you subscribe from the thing you are already reading.",
    steps: [
      {
        from: "Customer",
        flow: "Page Request",
        does: "They open a section of the site. 2.1 Browse Services Content asks the content store what is published there.",
      },
      {
        from: "D2 Content Records",
        flow: "Published Content",
        does: "Only published rows come back. Drafts live in the same store and are filtered out here, not deleted.",
      },
      {
        from: "2.1 Browse Services Content",
        flow: "Content List",
        does: "The list renders, newest first.",
      },
      {
        from: "Customer",
        flow: "Page Request",
        does: "They click one item. 2.2 View Content Details reads the full row from D2 and returns it.",
      },
      {
        from: "Customer",
        flow: "Subscription Data",
        does: "They enter an email to follow updates. 2.3 Subscribe to Updates writes Subscriber Details to D2, against the content they were reading.",
      },
    ],
    ends: "The customer has read what they came for, and the admin now has a subscriber attached to a specific piece of content rather than to the site in general.",
  },

  "3.0": {
    opens:
      "A customer wants to say something about a service. There is no second level for this one, and the reason is the whole story.",
    steps: [
      {
        from: "Customer",
        flow: "Feedback Details",
        does: "They type it and send. 3.0 Submit Feedback writes the same Feedback Details straight to D2.",
      },
      {
        from: "3.0 Submit Feedback",
        flow: "Feedback Details",
        does: "Stored against the content it was about, where 11.4 will read it.",
      },
    ],
    ends: "One input, one write, and no decision in between — which is exactly why decomposing it would produce two boxes that restate the one above them.",
  },

  "4.0": {
    opens:
      "A customer has a question. They ask the assistant, and when the assistant cannot answer, the same thread becomes a formal inquiry rather than sending them somewhere else to start again.",
    steps: [
      {
        from: "Customer",
        flow: "Chatbot Inquiry",
        does: "They type the question. 4.1 Read Inquiry takes it as written.",
      },
      {
        from: "4.1 Read Inquiry",
        flow: "Search Keywords",
        does: "Handed to 4.2 Search Answer as the terms worth looking up.",
      },
      {
        from: "D2 Content Records",
        flow: "Published Content",
        does: "4.2 searches what the company has actually published. It does not invent an answer, which is why the store is on this sheet.",
      },
      {
        from: "4.2 Search Answer",
        flow: "Found Answer",
        does: "Something matched. 4.3 Send Recommendation returns it with the source it came from.",
      },
      {
        from: "4.3 Send Recommendation",
        flow: "Chatbot Recommendation",
        does: "Back to the customer, in the same thread they asked in.",
      },
      {
        from: "4.2 Search Answer",
        flow: "Unanswered Inquiry",
        does: "Nothing matched. 4.4 Send Inquiry offers to pass it to a person instead of guessing.",
      },
      {
        from: "Customer",
        flow: "Inquiry Message",
        does: "They add whatever context the chat did not capture, and send.",
      },
      {
        from: "4.4 Send Inquiry",
        flow: "Inquiry Details",
        does: "Written to D3 with the transcript attached, so the admin reading it in 12.1 can see what was already tried.",
      },
      {
        from: "4.4 Send Inquiry",
        flow: "Inquiry Confirmation",
        does: "The customer is told a person has it, so they stop waiting on the chat.",
      },
    ],
    ends: "Either the customer has their answer immediately, or their question is queued for an admin with the failed chat attached to it.",
  },

  "5.0": {
    opens: "A customer wants a seat at an upcoming event.",
    steps: [
      {
        from: "D4 Enrollment and Event Records",
        flow: "Event Details",
        does: "5.1 View Event reads the events and how many seats each has left.",
      },
      {
        from: "5.1 View Event",
        flow: "Event List",
        does: "Passed to 5.2 as the set of events that can still be registered for.",
      },
      {
        from: "Customer",
        flow: "Event Registration",
        does: "They submit their details for one of them. 5.2 Validate Event Registration checks the event is still open, has a seat, and that this person is not already on the list.",
      },
      {
        from: "5.2 Validate Event Registration",
        flow: "New Registrant Details",
        does: "It passed, so 5.3 Save Registrant is allowed to write.",
      },
      {
        from: "5.3 Save Registrant",
        flow: "Event Registrant Details",
        does: "Written to D4. This is the same row 11.5 reads when the admin asks who is coming.",
      },
      {
        from: "5.3 Save Registrant",
        flow: "Registration Confirmation",
        does: "The customer is told they have a seat.",
      },
    ],
    ends: "The customer holds a seat and the admin's registrant list is one longer, from a single write.",
  },

  "6.0": {
    opens:
      "A customer wants a course. Free courses open immediately; premium ones open when the money has landed, and taking that money is 7.0's job rather than a second payment step hidden in here.",
    steps: [
      {
        from: "D4 Enrollment and Event Records",
        flow: "Course Details",
        does: "6.1 View Course reads the catalog, including which tier each course is.",
      },
      {
        from: "6.1 View Course",
        flow: "Course List",
        does: "Handed to 6.2 as what is on offer.",
      },
      {
        from: "Customer",
        flow: "Course Selection",
        does: "They pick one. 6.2 Check Course Tier looks at that course's tier and nothing else — this is the only decision on the sheet.",
      },
      {
        from: "6.2 Check Course Tier",
        flow: "Free Enrollment",
        does: "Free. 6.3 Enroll Free Course records the intent with nothing to collect.",
      },
      {
        from: "6.3 Enroll Free Course",
        flow: "Confirmed Enrollment",
        does: "Straight to 6.5 Grant Access, skipping the money entirely.",
      },
      {
        from: "6.2 Check Course Tier",
        flow: "Premium Enrollment",
        does: "Premium. 6.4 Enroll Premium Course holds the enrolment open and shows the amount due.",
      },
      {
        from: "D5 Payment Records",
        flow: "Confirmed Payment",
        does: "6.4 waits for the payment 7.0 wrote. This is a read, not a second till: there is exactly one place in the system that takes money.",
      },
      {
        from: "6.4 Enroll Premium Course",
        flow: "Paid Enrollment",
        does: "The payment is there, so the enrolment is allowed through to 6.5.",
      },
      {
        from: "6.5 Grant Access",
        flow: "Course Access",
        does: "The customer can now open the lessons. Both branches meet here, so access is granted in one place and one way.",
      },
      {
        from: "6.5 Grant Access",
        flow: "New Enrollee",
        does: "Passed to 6.6 Save Enrollment.",
      },
      {
        from: "6.6 Save Enrollment",
        flow: "Enrollee Details",
        does: "Written to D4, where 11.6 reads it for the admin's enrollee list and 15.2 reads it to say what a payment was for.",
      },
    ],
    ends: "The customer is in the course, and there is one enrolment row that both the admin's list and the sales report can point at.",
  },

  "7.0": {
    opens:
      "A customer is paying for something. The accountant does not appear on this sheet at all, and that is the change: nobody approves the payment any more.",
    steps: [
      {
        from: "Customer",
        flow: "Payment Details",
        does: "They start a payment. 7.1 Check Amount works out what is actually owed rather than trusting the figure on the screen.",
      },
      {
        from: "7.1 Check Amount",
        flow: "Final Amount",
        does: "Handed to 7.2 Select Payment Method as the figure that will be charged.",
      },
      {
        from: "7.2 Select Payment Method",
        flow: "Reference Number",
        does: "The customer picks how to pay and the method returns its own reference. 7.3 Confirm Payment needs it to prove the payment happened.",
      },
      {
        from: "7.3 Confirm Payment",
        flow: "Customer Payment",
        does: "Written to D5 already confirmed, with its reference. 6.4 reads it to open a premium course and 14.4 reads it onto the accountant's list.",
      },
      {
        from: "7.3 Confirm Payment",
        flow: "Payment Confirmation",
        does: "The customer gets their receipt immediately rather than waiting for a person to agree.",
      },
    ],
    ends: "The money is recorded and two other processes can act on it without anyone approving anything.",
  },

  "8.0": {
    opens: "A customer wants an hour with a consultant.",
    steps: [
      {
        from: "Customer",
        flow: "Preferred Slot",
        does: "They say roughly when suits. 8.1 Check Availability turns that into a real question about the calendar.",
      },
      {
        from: "D6 Appointment Records",
        flow: "Available Slots",
        does: "8.1 reads what is actually free — which excludes anything 13.3 has blocked out.",
      },
      {
        from: "8.1 Check Availability",
        flow: "Available Slots",
        does: "Passed to 8.2 Select Slot as the only times that can be offered.",
      },
      {
        from: "Customer",
        flow: "Preferred Slot",
        does: "They choose one of the offered times.",
      },
      {
        from: "8.2 Select Slot",
        flow: "Chosen Appointment",
        does: "Handed to 8.3 Request Booking. It is still a request at this point, not a booking.",
      },
      {
        from: "8.3 Request Booking",
        flow: "Appointment Details",
        does: "Written to D6 as pending. The slot is held so nobody else can take it while an admin decides.",
      },
      {
        from: "D6 Appointment Records",
        flow: "Current Status",
        does: "Later, 8.4 View Appointment Status reads whatever 13.2 decided.",
      },
      {
        from: "8.4 View Appointment Status",
        flow: "Current Status",
        does: "The customer sees approved, rejected or still pending. This is the only way the decision reaches them, which is why 13.2 has no arrow to the customer.",
      },
    ],
    ends: "The customer holds a pending slot and has one place to look for the answer.",
  },

  "9.0": {
    opens:
      "An engagement is being run. This is the sheet that changed most, because the system changed most here: a lead is opened against a signed contract, the contract says how many sessions were bought, and progress is counted from attendance rather than typed by hand.",
    steps: [
      {
        from: "Admin",
        flow: "New Project Lead",
        does: "They fill the new lead form: client, engagement name, the consultant assigned. 9.1 Add New Project Lead creates the record.",
      },
      {
        from: "9.1 Add New Project Lead",
        flow: "Project Details",
        does: "Written to D7. The lead now exists but is not yet usable.",
      },
      {
        from: "9.1 Add New Project Lead",
        flow: "Saved Project Lead",
        does: "Handed straight to 9.2, because a lead with no contract is not an engagement.",
      },
      {
        from: "Admin",
        flow: "Attached Project Document",
        does: "They attach the signed contract. 9.2 Attach Project Contract reads it and takes the number of sessions out of it.",
      },
      {
        from: "9.2 Attach Project Contract",
        flow: "Document Details",
        does: "Written to D7 alongside the lead, so the contract and the engagement cannot be separated.",
      },
      {
        from: "9.2 Attach Project Contract",
        flow: "Shared Project Document",
        does: "A copy goes to the accountant, who bills against it in 14.1. Note the direction: the admin attaches, the accountant receives. The old sheet had this backwards.",
      },
      {
        from: "Admin",
        flow: "Meeting Plan Details",
        does: "They lay out the sessions the contract paid for, with dates. 9.3 Set Meeting Plan records how many were contracted, which is the denominator everything below uses.",
      },
      {
        from: "9.3 Set Meeting Plan",
        flow: "Meeting Plan Records",
        does: "Written to D7.",
      },
      {
        from: "Admin",
        flow: "Attendance Record",
        does: "After each session they mark who came. 9.4 Record Meeting Attendance stores it per meeting, not as a running total.",
      },
      {
        from: "9.4 Record Meeting Attendance",
        flow: "Attendance Details",
        does: "Written to D7 against that meeting.",
      },
      {
        from: "Admin",
        flow: "Session Minutes",
        does: "They write up what the session covered. 9.5 Record Session Minutes stores it against that meeting, next to the attendance it belongs with.",
      },
      {
        from: "9.5 Record Session Minutes",
        flow: "Session Minutes Records",
        does: "Written to D7, where the customer reads them alongside the schedule.",
      },
      {
        from: "9.4 Record Meeting Attendance",
        flow: "Recorded Attendance",
        does: "Handed to 9.7, which is the only reason progress ever changes.",
      },
      {
        from: "9.5 Record Session Minutes",
        flow: "Recorded Minutes",
        does: "Handed to 9.6 Summarize Session Minutes when the admin asks for it. The step is optional — minutes stand on their own.",
      },
      {
        from: "9.6 Summarize Session Minutes",
        flow: "Session Minutes Records",
        does: "The assistant writes an executive summary of what the session covered and suggests what the next one should address. Both are stored against the same meeting, on the same flow the minutes went out on, which is why level 1 does not change for it.",
      },
      {
        from: "9.7 Update Project Progress",
        flow: "Updated Project Status",
        does: "Sessions attended over sessions contracted. Written to D7 as a derived figure, so nobody can type a percentage that the attendance does not support.",
      },
      {
        from: "9.6 Update Project Progress",
        flow: "Project Progress",
        does: "The customer sees the same number the admin sees, because there is only one.",
      },
      {
        from: "Customer",
        flow: "Selected Project",
        does: "The client side starts here. 9.8 View Project List shows only the engagements that are theirs.",
      },
      {
        from: "D7 Project Records",
        flow: "Stored Project Records",
        does: "Read by 9.8 and again by 9.9 — the same rows the admin writes, read by someone with less authority over them. That is why View Project Lead stopped being a process of its own.",
      },
      {
        from: "9.9 View Project Document",
        flow: "Document List",
        does: "The customer can open the contract and anything else attached to their engagement.",
      },
      {
        from: "D8 Invoice Records",
        flow: "Invoice Details",
        does: "9.10 View Invoice reaches into the ledger for the invoices raised against this engagement.",
      },
      {
        from: "9.10 View Invoice",
        flow: "Issued Invoice",
        does: "The customer reads their invoice here, inside the engagement it belongs to, rather than in a billing screen of its own.",
      },
    ],
    ends: "The admin has an engagement with a contract, a plan and real attendance behind it; the customer sees a progress figure that is arithmetic rather than an opinion.",
  },

  "10.0": {
    opens: "An admin is managing who can sign in.",
    steps: [
      {
        from: "D1 User Records",
        flow: "User Records",
        does: "10.1 View User Account reads every account and its role.",
      },
      {
        from: "10.1 View User Account",
        flow: "User Account List",
        does: "The admin sees who exists, what role they hold, and whether they are still active.",
      },
      {
        from: "Admin",
        flow: "New Account Details",
        does: "They add a colleague. 10.2 Add User Account takes the name, email and role.",
      },
      {
        from: "10.2 Add User Account",
        flow: "New User Account",
        does: "Written to D1. That person can now get through 1.2.",
      },
      {
        from: "Admin",
        flow: "Account Update",
        does: "They change a role or correct a detail. 10.3 Edit User Account applies it.",
      },
      {
        from: "Admin",
        flow: "Deactivation Request",
        does: "Somebody leaves. 10.4 Deactivate User Account turns the account off.",
      },
      {
        from: "10.4 Deactivate User Account",
        flow: "Updated User Records",
        does: "The row is flagged inactive, not deleted — every meeting they ran and invoice they raised still points at it.",
      },
    ],
    ends: "The list of who can sign in matches the list of who should, and nothing that happened in the past lost its author.",
  },

  "11.0": {
    opens:
      "An admin is running the public side of the site and checking who responded to it.",
    steps: [
      {
        from: "Admin",
        flow: "New Content Details",
        does: "They write an article, an event or a course. 11.1 Publish Content makes it visible to 2.1.",
      },
      {
        from: "11.1 Publish Content",
        flow: "Content Details",
        does: "Written to D2 as published.",
      },
      {
        from: "Admin",
        flow: "Selected Content",
        does: "They pick something already published. 11.2 Edit Content changes it in place; 11.3 Delete Content takes it down.",
      },
      {
        from: "11.2 Edit Content",
        flow: "Updated Content Details",
        does: "Written to D2, replacing what 2.1 will serve next.",
      },
      {
        from: "D2 Content Records",
        flow: "Subscriber/Feedback Details",
        does: "11.4 View Subscriber and Feedback reads what 2.3 and 3.0 wrote.",
      },
      {
        from: "11.4 View Subscriber and Feedback",
        flow: "Subscriber/Feedback List",
        does: "The admin sees who subscribed and what they said, against the content it was about.",
      },
      {
        from: "D4 Enrollment and Event Records",
        flow: "Registrant Details",
        does: "11.5 View Event Registrant reads from D4 — the same store 5.3 wrote to. Reading this from the content store instead would be the easiest inconsistency on the paper to find.",
      },
      {
        from: "11.5 View Event Registrant",
        flow: "Registrant List",
        does: "Handed to 11.6, because the list is what decides who the link goes to.",
      },
      {
        from: "Admin",
        flow: "Meeting Link Details",
        does: "They put in the link for the session. 11.6 Send Meeting Link by Email sends it to everyone on that registrant list.",
      },
      {
        from: "11.6 Send Meeting Link by Email",
        flow: "Meeting Link",
        does: "Reaches each registrant in their inbox. Email is named in the process rather than drawn as a box on the boundary — it is how the message travels, and the party that receives it is the Customer, who is already an entity.",
      },
      {
        from: "D4 Enrollment and Event Records",
        flow: "Enrollee Details",
        does: "11.7 View Enrollee reads what 6.6 wrote, for the same reason.",
      },
    ],
    ends: "The public site says what the admin meant it to say, and the admin can see who answered without leaving the console.",
  },

  "12.0": {
    opens:
      "An inquiry the assistant could not answer is waiting. There is no email service on this sheet — the reply lands in the thread the customer already has.",
    steps: [
      {
        from: "D3 Inquiry Records",
        flow: "Inquiry Details",
        does: "12.1 View Inquiry reads what 4.4 wrote, transcript included.",
      },
      {
        from: "12.1 View Inquiry",
        flow: "Inquiry List",
        does: "The admin sees the open inquiries and what the assistant already tried, so they do not repeat it.",
      },
      {
        from: "Admin",
        flow: "Addressed Inquiry",
        does: "They write the answer. 12.2 Save Response attaches it to the inquiry rather than sending it anywhere.",
      },
      {
        from: "12.2 Save Response",
        flow: "Inquiry Response",
        does: "Written to D3 against the inquiry it answers.",
      },
      {
        from: "12.2 Save Response",
        flow: "Addressed Inquiry",
        does: "Handed to 12.3 Send Email Response, which is the step that actually reaches the customer.",
      },
      {
        from: "12.3 Send Email Response",
        flow: "Inquiry Response",
        does: "Goes out to the customer's registered email address. Sending is a process here rather than an entity on the boundary — email is a channel the system uses, not a party it exchanges data with, which is what the panel objected to.",
      },
      {
        from: "12.3 Send Email Response",
        flow: "Inquiry Response",
        does: "Written back to D3 as answered, so it leaves the open list. The close rides on the send because an inquiry is finished when the answer goes out, not at some later moment nobody performs.",
      },
    ],
    ends: "The customer has a human answer in their inbox, the admin's queue is one shorter, and neither needed an Email Service box sitting outside the system.",
  },

  "13.0": {
    opens: "An admin is deciding on booking requests and protecting the calendar.",
    steps: [
      {
        from: "D6 Appointment Records",
        flow: "Appointment Details",
        does: "13.1 View Booking Requests reads the pending slots 8.3 wrote.",
      },
      {
        from: "13.1 View Booking Requests",
        flow: "Appointment List",
        does: "The admin sees who asked for what and when.",
      },
      {
        from: "Admin",
        flow: "Approval Decision",
        does: "They approve or reject one. 13.2 Reject or Approve Appointment applies the decision.",
      },
      {
        from: "13.2 Reject or Approve Appointment",
        flow: "Updated Appointment Details",
        does: "Written to D6, where 8.4 View Appointment Status will read it.",
      },
      {
        from: "13.2 Reject or Approve Appointment",
        flow: "Booking Decision",
        does: "Emailed to the customer either way, carrying the reason when the booking is turned down. It does not replace 8.4 — that is still where the schedule is read. This tells them to go and look.",
      },
      {
        from: "13.2 Reject or Approve Appointment",
        flow: "Approved Appointment",
        does: "Handed to 13.3. Only an approval gets this far — there is no link to send for a booking that was turned down.",
      },
      {
        from: "Admin",
        flow: "Meeting Link Details",
        does: "They paste in the link for the consultation. 13.3 Send Meeting Link by Email sends it to the customer who booked.",
      },
      {
        from: "13.3 Send Meeting Link by Email",
        flow: "Meeting Link",
        does: "Reaches the customer in their inbox. Email is named in the process rather than drawn as a box on the boundary — it is how the message travels, and the party that receives it is the Customer, who is already an entity.",
      },
      {
        from: "Admin",
        flow: "Blocked Slot",
        does: "They block out a holiday or an internal meeting. 13.4 Block Schedule takes the time off the calendar.",
      },
      {
        from: "13.4 Block Schedule",
        flow: "Updated Appointment Details",
        does: "Written to D6, which is why 8.1 stops offering it the moment it is blocked.",
      },
    ],
    ends: "Every pending request has an answer in the customer's inbox and in 8.4, an approved one has its link as well, and the calendar cannot offer a time the company does not have.",
  },

  "14.0": {
    opens:
      "The accountant is billing an engagement and watching the money come in. Verification is gone from this sheet: they read what arrived rather than approving it.",
    steps: [
      {
        from: "Accountant",
        flow: "Encoded Invoice",
        does: "They enter line items against the contract 9.2 shared with them. 14.1 Encode Invoice builds the draft.",
      },
      {
        from: "14.1 Encode Invoice",
        flow: "Invoice Details",
        does: "Written to D8 as a draft. A draft is not yet owed by anyone.",
      },
      {
        from: "14.1 Encode Invoice",
        flow: "Draft Invoice",
        does: "Handed to 14.2, because an instalment plan needs something to instal.",
      },
      {
        from: "Accountant",
        flow: "Installment Schedule",
        does: "They split it into instalments with due dates. 14.2 Set Payment Plan records the schedule.",
      },
      {
        from: "14.2 Set Payment Plan",
        flow: "Installment Details",
        does: "Handed to 14.3.",
      },
      {
        from: "14.3 Issue Invoice",
        flow: "Invoice Details",
        does: "Written to D8 as issued. From this moment it is owed, and 9.8 will show it to the customer inside their engagement.",
      },
      {
        from: "D5 Payment Records",
        flow: "Submitted Payment",
        does: "14.4 View Payment List reads what 7.3 recorded. This is the whole of the change the panel asked for: a read, not an approval.",
      },
      {
        from: "14.4 View Payment List",
        flow: "Payment List",
        does: "The accountant sees every payment with its reference. There is no button here that makes a payment real.",
      },
      {
        from: "14.4 View Payment List",
        flow: "Recorded Payment",
        does: "Handed to 14.5 Update Invoice Balance.",
      },
      {
        from: "14.5 Update Invoice Balance",
        flow: "Updated Invoice Balance",
        does: "Written to D8. The invoice now shows what is left to pay rather than what it was raised for.",
      },
    ],
    ends: "The engagement is billed, the customer can see the invoice where their project lives, and the balance follows the payments without anyone approving them.",
  },

  "15.0": {
    opens:
      "The accountant is asked what the year did. The ledger export already gives them every row; this gives them the statement.",
    steps: [
      {
        from: "Accountant",
        flow: "Report Period",
        does: "They name a year, or a month inside it. 15.1 Select Report Period turns that into two dates.",
      },
      {
        from: "15.1 Select Report Period",
        flow: "Selected Date Range",
        does: "Handed to 15.2 as the window everything below is filtered by.",
      },
      {
        from: "D5 Payment Records",
        flow: "Payment Records",
        does: "15.2 Compile Sales Data reads every payment in the window. Status is already on the row, set at 7.3, so there is no verification to wait for.",
      },
      {
        from: "D8 Invoice Records",
        flow: "Invoice Details",
        does: "Read so the report can say what was billed as well as what was collected. The two are not the same number and the difference is the point.",
      },
      {
        from: "D4 Enrollment and Event Records",
        flow: "Enrollment Details",
        does: "Read so each line can name what was sold. Without this the report is a column of amounts with no subject, and the first question in the defence is what the money in March was for.",
      },
      {
        from: "15.2 Compile Sales Data",
        flow: "Compiled Sales Totals",
        does: "Handed to 15.3 as monthly totals plus the transactions behind them.",
      },
      {
        from: "15.3 Generate Sales Report",
        flow: "Sales Report",
        does: "Returned to the accountant as a file. Nothing is written back to a store, and that is what makes this a transformation of the ledger rather than a view of it.",
      },
    ],
    ends: "The accountant has a statement whose totals and whose transaction list are derived from the same pass, so the two cannot disagree.",
  },
};
