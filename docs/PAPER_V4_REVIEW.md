# MSYADD SAY 244 (4) — review handoff

Working notes for the analysis-model review. Everything below was verified
against `MSYADD SAY 244 (4).docx` and the figures inside it. Findings marked
**VERIFIED** were read off the actual figure; everything under *Not yet
inspected* must be checked before it is claimed as an error.

Decisions already agreed with Wesly:

- **Level 2 scope** — review all twelve in writing; redraw only the sheets that
  have real errors, marking every change in green over the existing format.
- **ERD** — boxes carry entity name + PK + FKs only so all eighteen fit one
  screen; every attribute and its data type goes in a data dictionary table
  underneath.
- **Diagram style** — black on white, Arial, no verb labels on lines, no
  `D1`–`D8` tags in the ERD, no "new entity" highlighting, minimal crossings,
  whole diagram visible without zooming, pasteable into the Word document
  (US Letter, 1in margins, 6.5in text column, Arial).

---

## 1 · What changed from the first version

| Area | v1 | v4 |
|---|---|---|
| Use cases | 19 | **17** |
| Level 1 processes | 18 | **17** |
| Data stores | 8 | **7** — Course Records folded into `D3 Content Records` |
| Level 2 sheets | 11 | **12** — Manage Project Lead added (Fig 4.15) |
| Figure numbers | two "Figure 4.12" | fixed, 4.4–4.16 |

Renames and merges:

- `Browse Website` → **`View Services`** (also `3.0` in level 1)
- `Search Course` — **deleted**
- `View Newsletter and Event Content` → **`View Newsletter Event and Course Content`** (`6.0`)
- `Manage Course Content` — **merged** into `Manage Newsletter, Event, and Course Content` (`13.0`)
- `Process Payment` → **`View Payment`** (`16.0`)
- `Register Event` and `Enroll Course` swapped order (now `7.0` and `8.0`)

---

## 2 · Verified findings

### Use case model — Figure 4.2 · **VERIFIED**

1. **`Register ──<<includes>>──▶ Login` is wrong.** `include` means the base use
   case *always* executes the included one. Registering never logs you in.
2. **Stereotypes are misspelled throughout.** UML is `<<include>>` and
   `<<extend>>`, singular. The diagram uses `<<includes>>` / `<<extends>>`.
3. **`Block Schedule` is drawn as `<<include>>` of `Manage Appointment`.** Use
   case 4.15 says the admin blocks dates "when necessary" — optional behaviour
   is `<<extend>>`, not `<<include>>`. Same argument for `Set Payment Plan`
   under `Manage Invoice` (instalments are optional).
4. **`Receive Meeting Link via Gmail` is not a system use case.** It is
   behaviour of the external mail service and of the actor, not of the system,
   and it is attached to `Enter Registration Details` which does not cause it.

### Use case descriptions · **VERIFIED**

5. **`View Payment` still contains `Process Payment`.** Name says view;
   postconditions say the transaction "is successfully recorded" and the
   invoice status "is updated"; the flow says "**Records** the payment
   transactions and **update** the payment status". Read-only name, write
   behaviour — and it leaves nobody performing verification.
6. **Caption not updated** — Table 4.8 still reads "View Newsletter and Event
   Content" after the rename.
7. **Related Use Case cells are run together** — `View EventManage Newsletter
   and Event Content` (4.9) and `View Newsletter, Event, Course ContentManage
   Course Content` (4.10). The second still points at the **deleted**
   `Manage Course Content`.
8. **Use case 6 promises courses and never delivers them.** Scenario and brief
   description mention course content; the flow of activities lists only
   newsletters, blogs and events.

### Level 0 context diagram · **VERIFIED** (from the supplied image)

9. **Does not balance with level 1.** `NEW PROJECT LEAD` flows from both Admin
   and Accountant at level 1 but is absent at level 0.
10. **Flow renamed across levels.** Level 0 says `UPDATED INVOICE` where level 1
    says `INVOICE ENCODE`; at level 1 `UPDATED INVOICE` is the flow into `D7`,
    not the flow from the accountant.
11. **`SUBSCRIPTION/FEEDBACK LIST` (L0) vs `SUBSCRIBER/FEEDBACK LIST` (L1).**
12. **Typo `ACOUNT CONFIRMATION`**, twice — Customer side and Admin side.
13. **No Email Service external entity**, although use cases 4.3, 4.15 and 4.17
    name it as an actor and send mail through it.

### Level 1 — Figure 4.4 · **VERIFIED**

14. **`VERIFIED PAYMENT` arrives from nowhere.** `16.0 VIEW PAYMENT` receives
    it, but after the `Process Payment` rename no process produces it.
15. **`2.0 LOGIN` writes to `D1`.** The arrowhead is on the store. Login must
    *read* stored credentials to check them, not write them.
16. **`10.0 SEND INQUIRY` returns nothing to the customer**, though use case
    4.13's postcondition is a submission confirmation.
17. **The admin's reply never reaches the customer.** `14.0 MANAGE INQUIRY`
    outputs only to Admin; use case 4.18 says the customer receives the reply.
18. **`3.0 VIEW SERVICES` reads no data store**, so the public content it
    displays has no source in the model.

### Noun / verb rules · **VERIFIED**

19. **`INVOICE ENCODE` is verb-last.** Data flows must be noun phrases —
    `ENCODED INVOICE` or `INVOICE DETAILS`.
20. **`2.0 LOGIN` is a noun.** A process must be a verb phrase — `LOG IN`.
21. Everything else passes: external entities are nouns (Customer, Visitor,
    Admin, Accountant), all seven data stores are noun phrases, and the other
    sixteen processes are verb + object.

### Level 2 · Figure 4.10 Enroll Course · **VERIFIED**

22. **The enrolment is never saved.** The parent writes `ENROLLEE DETAILS` to
    `D3`; no sub-process in the child writes to any store. `D3` is read only.
    Because nothing is stored, use case 4.10's "user is already enrolled"
    exception cannot be evaluated either.
23. **Customer flows do not balance.** The parent shows one flow
    (`COURSE ACCESS`); the child shows three — `CONTENT LIST` out,
    `AVAILABLE COURSES` in, `COURSE ACCESS` out.
24. **`AVAILABLE COURSES` flows the wrong way.** It runs from Customer into
    `8.2`; the customer supplies a course *selection*, not the list of
    available courses.
25. **`8.6 SEND PAYMENT` duplicates level 1 `9.0 SEND PAYMENT`.** The same
    function is numbered in two places. Enrolment should hand off to `9.0`.

### Level 2 · Figure 4.13 Manage Newsletter, Event and Course Content · **VERIFIED**

26. **`13.3` is used twice** — `VIEW EVENT REGISTRANT` and `EDIT CONTENT`.
27. **`13.1` and `13.2` do not exist.** Child numbering must run from `x.1`.
28. **No course content sub-process at all**, despite "Course" in the name. The
    merge renamed the box without absorbing the behaviour, so
    `Manage Course Content` is now homeless.
29. **`13.6 NOTIFY SUBSCRIBER` outputs to `CUSTOMER`, but the parent `13.0`
    connects only to Admin and `D3`.** Unbalanced.
30. **`13.7 SEND MEETING LINK` writes the link to `D3` and never sends it.**
    Use case 4.17 step 9.1 sends it to registrants by email.
31. **`ENROLLEE LIST` has no child.** The parent reads `ENROLLEE DETAILS` from
    `D3` and gives `ENROLLEE LIST` to Admin; no sub-process does this.
32. **Flow renamed across levels** — `EVENT REGISTRANT LIST` (child) vs
    `REGISTRANT LIST` (parent).

---

## 3 · Not yet inspected — check before claiming anything

The conversation hit its image limit. These ten sheets were **not** opened, so
no claim has been made about them:

Fig 4.5 Register · 4.6 Login · 4.7 Utilize AI Assistance · 4.8 Book an
Appointment · 4.9 Register Event · 4.11 Send Payment · 4.12 Manage Appointment ·
4.14 Manage Inquiry · 4.15 Manage Project Lead · 4.16 Manage Invoice

Run the same four checks on each:

1. **Balancing** — every flow crossing the parent's boundary appears in the
   child, with the same name, and nothing extra crosses.
2. **Numbering** — sequential from `x.1`, no gaps, no duplicates.
3. **Naming** — processes are verb + object, flows are noun phrases, stores are
   noun phrases.
4. **Completeness** — every process has at least one input and one output; every
   postcondition in the matching use case has somewhere to be written.

---

## 4 · Where things are

- `public/erd.html` — the corrected 18-entity ERD and the 31-finding review of
  the hand-drawn ERD. Served at `/erd.html`, linked from `/dfd.html`.
- `public/dfd.html` — existing DFD and use case documentation.
- Published artifact: `https://claude.ai/code/artifact/a3644275-0d0c-4677-ac00-e5c880d46c41`
- The ERD drawing is generated, not hand-authored — a declarative Node script
  emits crow's-foot SVG from an entity/relationship model, which is what keeps
  the geometry correct. Rebuild it rather than editing SVG by hand.
- `MYSQL_ERD_SCHEMA.sql` is **not** to be touched; it stays as committed.
