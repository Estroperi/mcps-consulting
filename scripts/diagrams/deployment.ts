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
};

/** «executionEnvironment» — the platform the artifacts run inside. */
export type DEnv = {
  name: string;
  artifacts: DArtifact[];
  components?: DComponent[];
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
          /* One component per major process, in the same order, plus the
             session and role check every request passes through first. */
          components: [
            { name: "Registration", mp: "MP-01" },
            { name: "Login", mp: "MP-02" },
            { name: "Services Content", mp: "MP-03" },
            { name: "AI Assistance and Inquiry", mp: "MP-04" },
            { name: "Event Registration", mp: "MP-05" },
            { name: "Course Enrollment", mp: "MP-06" },
            { name: "Payment", mp: "MP-07" },
            { name: "Appointment Booking", mp: "MP-08" },
            { name: "Project Lead Management", mp: "MP-09" },
            { name: "Content Management", mp: "MP-10" },
            { name: "User Account Management", mp: "MP-11" },
            { name: "Invoice Management", mp: "MP-12" },
            { name: "Report Generation", mp: "MP-13" },
            { name: "Session and Role Check" },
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
    // nearest the client device, because the customer pays there too.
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
    { from: "client", to: "pay", label: "Customer pays", protocol: "HTTPS" },
    { from: "app", to: "pay", label: "Payment confirmation", protocol: "HTTPS / REST API" },
    { from: "app", to: "mail", label: "Sends email", protocol: "SMTP" },
    { from: "app", to: "ai", label: "Prompt and reply", protocol: "HTTPS / REST API" },
  ],

  /* "How the System Works", as the slides lay it out: numbered, in the
     order the diagram reads, one sentence each. */
  steps: [
    "The customer, the admin or the accountant opens the MCPS Consulting web system in a browser on their device.",
    "The browser sends the request over the internet to the application server, encrypted with HTTPS.",
    "The web application runs on the application server. It checks the user's session and role first, then processes the request in the component for that task.",
    "The application server communicates with the database server over a TCP/IP database connection.",
    "The database retrieves or stores the records: accounts, bookings, projects, invoices, payments, courses, events and posts.",
    "When a task needs an outside service, the application server calls it: the email service for confirmations and meeting links, the AI service for Clairéa's replies and session summaries, and the payment gateway to confirm a GCash or Maya payment.",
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
      does: "Hosts the MCPS Consulting web application, checks every user's session and role, and processes their requests in its components — one per major process.",
    },
    {
      part: "Database Server",
      does: "Stores the system's records in the mcps_consulting database: accounts, bookings, projects, invoices, payments, courses, events and posts.",
    },
    {
      part: "Payment Gateway",
      does: "Takes the customer's GCash or Maya payment and confirms it to the system.",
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
      does: "The internet, over HTTPS, connects each device to the application server and the payment gateway. A TCP/IP database connection links the application server to the database server.",
    },
  ],
};

/** "UML Symbols Used", worded as the slides word them. */
export const DEPLOYMENT_LEGEND: { title: string; text: string }[] = [
  {
    title: "Node (Device / Server)",
    text: "Represents a physical or virtual computing resource where software is deployed.",
  },
  {
    title: "Execution Environment",
    text: "Represents a software platform that hosts and executes applications (e.g., OS, web server, runtime).",
  },
  {
    title: "Artifact",
    text: "Represents a physical software file or deployable component.",
  },
  {
    title: "Component",
    text: "A modular part of the system that encapsulates behavior and data.",
  },
  {
    title: "Communication Path",
    text: "Represents a network connection between nodes (e.g., Internet, LAN, HTTPS).",
  },
  {
    title: "Actor",
    text: "A person who uses the system. The dotted arrow points to the device they use.",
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
  const used = new Set(["Node (Device / Server)", "Communication Path"]);
  if (nodes.some((n) => n.envs?.length)) used.add("Execution Environment");
  if (nodes.some((n) => n.artifacts?.length || n.envs?.some((e) => e.artifacts.length))) used.add("Artifact");
  if (nodes.some((n) => n.envs?.some((e) => e.components?.length))) used.add("Component");
  if (actors.length) used.add("Actor");
  for (const u of used) {
    if (!DEPLOYMENT_LEGEND.some((l) => l.title === u)) problems.push(`"${u}" is drawn but not in the legend`);
  }
  for (const l of DEPLOYMENT_LEGEND) {
    if (!used.has(l.title)) problems.push(`the legend explains "${l.title}", which is not drawn`);
  }
  return problems;
}
