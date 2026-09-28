/**
 * The deployment diagram: where the system runs.
 *
 * Drawn to the subject's own slides, symbol for symbol, because that is
 * what it is marked against — and the first version was sent back for
 * using symbols the slides never taught («external service», clouds, an
 * envelope, a bank card) and for "artifacts" that were emails and API
 * replies rather than files. Everything on the sheet is now one of these,
 * each defined the way the lecture defines it:
 *
 *   Node                   a physical or virtual computing resource where
 *                          software is deployed — a 3D box, «device»
 *   Execution environment  a software platform that hosts and executes
 *                          applications — a rectangle inside its node
 *   Artifact               a physical software file or deployable
 *                          component — a document with its corner folded
 *   Component              a modular part of the system that encapsulates
 *                          behaviour and data — a box with the component
 *                          icon, as in the slides' Credit Card example
 *   Deployment             the settings the application runs under —
 *   specification          <<Deployment Specification>> Authentication,
 *                          exactly as the Credit Card example draws it
 *   Communication path     a network connection between nodes — a line,
 *                          labelled with its protocol
 *   Actor                  a person, with a dotted arrow to the device
 *                          they use, as in the slides' Credit Card User
 *
 * The spine is the slides' Sample Deployment Architecture, left to right:
 *   Client Device → HTTPS / Internet → Application Server
 *                 → Database Connection (TCP/IP) → Database Server
 * with the three outside services the processes call drawn as plain
 * nodes underneath, the way the slides draw "Payment Portal (Paypal)".
 *
 * Every node, path and service here is one the sequence diagrams use: the
 * lifelines : Web System, : Database, : Email Service, : AI Service and
 * : Payment Gateway are these nodes, and the application server's
 * components are the thirteen major processes. File storage is not a node —
 * documents are kept in the database, and no process sends anything to a
 * separate store.
 */

/** A file deployed on a node: «artifact», with a folded corner. */
export type DArtifact = {
  name: string;
  /** The file itself, as it exists on disk: "(.js)", "(MySQL)". */
  detail?: string;
};

/** A module of the application: a box with the component icon. */
export type DComponent = {
  name: string;
  /** The major process it carries out, for the pages that explain it. */
  mp?: string;
  /** That process as the paper names it, so the two documents agree. */
  process?: string;
};

/**
 * <<Deployment Specification>>: the settings the application is deployed
 * and run under. The slides' Credit Card example has one, Authentication,
 * drawn as a plain box with its stereotype over its name.
 */
export type DSpec = { name: string; does: string };

/** <<executionEnvironment>> — the platform the artifacts run inside. */
export type DEnv = {
  name: string;
  artifacts: DArtifact[];
  components?: DComponent[];
  specs?: DSpec[];
};

/** Only the three pictures the slides themselves put inside a node. */
export type DIcon = "laptop" | "server" | "database";

export type DNode = {
  id: string;
  name: string;
  /**
   * «device» for a machine the system is deployed on. A service run by
   * another company has no stereotype: the slides draw one as a plain
   * node with its name, "Payment Portal (Paypal)".
   */
  stereotype?: "device";
  /** On the spine, left to right, or in the row of outside services. */
  place: "spine" | "below";
  envs?: DEnv[];
  /** Files deployed straight onto the node, with no platform between. */
  artifacts?: DArtifact[];
  icon?: DIcon;
};

/** A person, drawn beside the device they use. */
export type DActor = { id: string; name: string; uses: string };

export type DLink = {
  from: string;
  to: string;
  /** What travels along it, in plain words. Left off where the protocol says it. */
  label?: string;
  /** The protocol. */
  protocol: string;
  /** The picture on the path, as on the slides: the internet, or a database. */
  icon?: "globe" | "db";
};

export const DEPLOYMENT: {
  nodes: DNode[];
  links: DLink[];
  actors: DActor[];
  steps: string[];
  roles: { part: string; does: string }[];
} = {
  nodes: [
    {
      id: "client",
      name: "Client Device",
      stereotype: "device",
      place: "spine",
      icon: "laptop",
      envs: [
        {
          name: "Web Browser / OS",
          artifacts: [{ name: "MCPS Consulting Web Pages", detail: "(.html / .css / .js)" }],
        },
      ],
    },
    {
      id: "app",
      name: "Application Server",
      stereotype: "device",
      place: "spine",
      icon: "server",
      envs: [
        {
          name: "Web Server / Node.js Runtime (Next.js)",
          artifacts: [{ name: "MCPS Consulting Web Application", detail: "(.js)" }],
          /* One component per major process, in the same order, named
             for the process as the paper names it (IT244_SAY_1120 —
             Manage Project Progress, Manage Services Content, Generate
             Sales Report). */
          components: [
            { name: "Registration", mp: "MP-01", process: "Register" },
            { name: "Login", mp: "MP-02", process: "Login" },
            { name: "Services Content", mp: "MP-03", process: "View Services Content" },
            { name: "AI Assistance and Inquiry", mp: "MP-04", process: "Utilize AI Assistance and Send Inquiry" },
            { name: "Event Registration", mp: "MP-05", process: "Register Event" },
            { name: "Course Enrollment", mp: "MP-06", process: "Enroll Course" },
            { name: "Payment", mp: "MP-07", process: "Send Payment" },
            { name: "Appointment Booking", mp: "MP-08", process: "Book an Appointment" },
            { name: "Project Progress Management", mp: "MP-09", process: "Manage Project Progress" },
            { name: "Services Content Management", mp: "MP-10", process: "Manage Services Content" },
            { name: "User Account Management", mp: "MP-11", process: "Manage User Account" },
            { name: "Invoice Management", mp: "MP-12", process: "Manage Invoice and Payment" },
            { name: "Sales Report Generation", mp: "MP-13", process: "Generate Sales Report" },
          ],
          /* The one rule every request passes first: who is signing in,
             and which console their role opens. */
          specs: [
            {
              name: "Authentication",
              does: "Checks who is signing in and what their role allows: a customer reaches the customer dashboard, the admin the admin console, and the accountant the finance console. Every request passes it before any component runs.",
            },
          ],
        },
      ],
    },
    {
      id: "db",
      name: "Database Server",
      stereotype: "device",
      place: "spine",
      icon: "database",
      envs: [
        {
          name: "Database Management System",
          artifacts: [{ name: "mcps_consulting", detail: "(MySQL / MariaDB)" }],
        },
      ],
    },
    // Left to right under the application server. The payment gateway is
    // nearest the client device, because that is the only thing it talks
    // to: the customer pays in GCash or Maya and brings the reference back.
    { id: "pay", name: "Payment Gateway (GCash / Maya)", place: "below" },
    { id: "mail", name: "Email Service (SMTP Server)", place: "below" },
    { id: "ai", name: "AI Service (Claude API)", place: "below" },
  ],

  actors: [
    { id: "customer", name: "Customer", uses: "client" },
    { id: "admin", name: "Admin", uses: "client" },
    { id: "accountant", name: "Accountant", uses: "client" },
  ],

  links: [
    { from: "client", to: "app", protocol: "HTTPS / Internet", icon: "globe" },
    { from: "app", to: "db", label: "Database Connection", protocol: "TCP/IP", icon: "db" },
    /* The customer pays GCash or Maya directly and is given a reference
       number, which they submit to the system — the paper's Enroll Course
       sequence, and what the code does. The application server has no
       connection to the payment gateway, so none is drawn. */
    { from: "client", to: "pay", label: "Customer pays", protocol: "HTTPS" },
    { from: "app", to: "mail", label: "Sends email", protocol: "SMTP" },
    { from: "app", to: "ai", label: "Prompt and reply", protocol: "HTTPS / REST API" },
  ],

  /* "How the System Works", as the slides lay it out: numbered, in the
     order the diagram reads, one sentence each. */
  steps: [
    "The customer, the admin or the accountant accesses the MCPS Consulting web system through a device, in a web browser.",
    "The request travels over the internet, secured with HTTPS, to the application server, where the web application runs.",
    "The server processes the user's request. Authentication first checks who the user is and what their role allows; then the component for that task does the work.",
    "The application server communicates with the database server over the database connection (TCP/IP).",
    "The database retrieves or stores the system's information: accounts, appointments, projects, courses, events, invoices and payments.",
    "When a task needs an outside service, the application server uses it: the email service for confirmations and meeting links, and the AI service for Clairéa's answers and session summaries. Payments are made by the customer through the payment gateway (GCash or Maya), and the reference number it gives them is submitted to the system and recorded.",
    "The result is returned to the user's device.",
  ],

  /* The slides' "Example: Online Enrollment System" page: each part of
     the diagram, and what it does. */
  roles: [
    {
      part: "Client Device",
      does: "Opens the MCPS Consulting web pages in a browser and sends the user's requests. The customer, the admin and the accountant each use one.",
    },
    {
      part: "Application Server",
      does: "Hosts the MCPS Consulting web application and processes every request in its components — one per major process — after Authentication has checked the user.",
    },
    {
      part: "Authentication",
      does: "The deployment specification on the application server: it checks who is signing in and what their role allows before any component runs, so each person reaches only their own console.",
    },
    {
      part: "Database Server",
      does: "Stores the system's records in the mcps_consulting database: accounts, bookings, projects, invoices, payments, courses, events and posts.",
    },
    {
      part: "Payment Gateway",
      does: "Takes the customer's GCash or Maya payment and gives them a reference number, which they submit to the system to record the payment. The system itself never connects to it.",
    },
    {
      part: "Email Service",
      does: "Delivers the mail the system sends: account confirmations, verification codes, meeting links and booking decisions.",
    },
    {
      part: "AI Service",
      does: "Answers the questions customers ask Clairéa, and summarises the admin's session minutes.",
    },
    {
      part: "Network",
      does: "The internet, over HTTPS, connects each device to the application server, and the customer's device to the payment gateway. A TCP/IP database connection links the application server to the database server.",
    },
  ],
};

/**
 * "UML Symbols Used". The first four are the slide's own legend, in its
 * order and word for word; the rest are the Credit Card example's symbols
 * that the slide's legend does not list, worded the same way.
 */
export const DEPLOYMENT_LEGEND: { title: string; text: string }[] = [
  {
    title: "Node (Device/Server)",
    text: "Represents a physical or virtual computing resource where software is deployed.",
  },
  {
    title: "Artifact",
    text: "Represents a physical software file or deployable component.",
  },
  {
    title: "Communication Path",
    text: "Represents a network connection between nodes (e.g., Internet, LAN, Wi-Fi, HTTPS).",
  },
  {
    title: "Execution Environment",
    text: "Represents a software platform that hosts and executes applications (e.g., OS, web server, JVM).",
  },
  {
    title: "Component",
    text: "Represents a modular part of the system that encapsulates behavior and data.",
  },
  {
    title: "Deployment Specification",
    text: "Represents the settings an application is deployed and runs under (e.g., authentication).",
  },
  {
    title: "Actor",
    text: "Represents a person who uses the system. The dotted arrow points to the device they use.",
  },
];

/** What the drawing has to satisfy before it is worth drawing. */
export function checkDeployment(): string[] {
  const problems: string[] = [];
  const { nodes, links, actors } = DEPLOYMENT;
  const ids = new Set(nodes.map((n) => n.id));

  for (const l of links) {
    if (!ids.has(l.from)) problems.push(`path from "${l.from}", which is not a node`);
    if (!ids.has(l.to)) problems.push(`path to "${l.to}", which is not a node`);
  }
  for (const a of actors) {
    if (!ids.has(a.uses)) problems.push(`${a.name} uses "${a.uses}", which is not a node`);
  }

  // A device the system is deployed on, with nothing deployed on it, says
  // a machine exists and not what it is for — the only reason to draw it.
  for (const n of nodes.filter((q) => q.stereotype === "device")) {
    const count =
      (n.artifacts?.length ?? 0) + (n.envs ?? []).reduce((a, e) => a + e.artifacts.length, 0);
    if (count === 0) problems.push(`${n.name} has no artifact deployed on it`);
  }

  // A node nothing can reach is a node the reader cannot place.
  for (const n of nodes) {
    if (!links.some((l) => l.from === n.id || l.to === n.id)) {
      problems.push(`${n.name} is on no communication path`);
    }
  }

  // Every symbol on the sheet has to be in the legend beside it — that is
  // the whole reason the legend is there.
  const used = new Set(["Node (Device/Server)", "Communication Path"]);
  if (nodes.some((n) => n.envs?.length)) used.add("Execution Environment");
  if (nodes.some((n) => n.artifacts?.length || n.envs?.some((e) => e.artifacts.length))) used.add("Artifact");
  if (nodes.some((n) => n.envs?.some((e) => e.components?.length))) used.add("Component");
  if (nodes.some((n) => n.envs?.some((e) => e.specs?.length))) used.add("Deployment Specification");
  if (actors.length) used.add("Actor");
  for (const u of used) {
    if (!DEPLOYMENT_LEGEND.some((l) => l.title === u)) problems.push(`"${u}" is drawn but not in the legend`);
  }
  for (const l of DEPLOYMENT_LEGEND) {
    if (!used.has(l.title)) problems.push(`the legend explains "${l.title}", which is not drawn`);
  }
  return problems;
}
