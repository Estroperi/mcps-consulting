import { composeReply } from "../lib/clairea/engine";
const qs = process.argv.slice(2).length ? process.argv.slice(2) : [
"hi","hello po","good morning","what does mcps do","what services do you offer","how do i book a call","how do i book an appointment","paano mag book",
"can i book without an account","why do i need to pick 3 times","why is the date greyed out","how do i cancel my booking","can i reschedule","where is my meeting link",
"my booking was rejected","how long before my booking is approved","how do i sign up","how do i create an account","i forgot my password","how do i reset my password",
"i cant log in","why do i have to accept the terms every time","how do i change my password","how do i delete my account","how do i update my company",
"what is the learning hub","how do i get courses","how much is a course","what is a session code","where do i get the session code","how do i get my certificate",
"how do i download my e-cert","how do i mark a lesson done","how do i pay my invoice","can i pay with gcash","can i pay online","where is my receipt","what is an official receipt",
"magkano","how much does coaching cost","when is the next webinar","are the webinars free","how do i register for an event","where can i see my events",
"how do i subscribe to the newsletter","how do i unsubscribe","who is coach tina","what are her credentials","who are your clients","where are you located",
"what is your email","what is your phone number","do you speak tagalog","is my data safe","privacy","are you a bot","are you ai","what can you do",
"thank you","salamat po","bye","i want to talk to a person","can i talk to coach tina","culture transformation","leadership training for my team",
"do you do team building","keynote speaker for our event","how long is a coaching engagement","what happens after i book","how does a project work",
"what is project and billing","where do i see my invoices","overdue invoice","what is an instalment","how do i contact you","office hours","asdfgh","is the site secure",
"what is clairea","tell me a joke","paano mag register","pano mag login","nakalimutan ko password ko","di ako makapag login","regsiter","how to loign","i didnt get the confirmation email","my account is blocked","how do i log out","whats your name","how old are you","haha","are you there","youre so helpful","youre useless","what time is it","what day is it","im stressed","yes","no","good night","can i pay cash","where are my courses","how do i open a live course","what can i do here","hi, how do i sign up?","hello po paano mag book","do you offer internships","job openings","refund","how do i give feedback","testimonials","portfolio"];
const who = process.env.WHO === "customer" ? { user: { role: "client", name: "Marcia Reyes" } } : { user: null };
for (const q of qs) { const r = composeReply(q, who); console.log(`${r.source.padEnd(9)} ${r.confidence.padEnd(6)} ${r.escalate ? "ESC " : "    "}${q}  =>  ${r.text.slice(0, 120).replace(/\n/g," ")}`); }
