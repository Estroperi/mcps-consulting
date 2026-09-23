/**
 * The deployment diagram: where the system runs.
 *
 * Drawn to the shape the subject's own slides set out, because that is
 * what it will be marked against:
 *
 *   Node                   a physical or virtual computing resource
 *                          where software is deployed — drawn as a 3D box
 *   Execution environment  the software platform hosting the application,
 *                          nested inside its node
 *   Artifact               the physical software file deployed on it,
 *                          drawn with a folded corner
 *   Communication path     a line between two nodes, labelled with what
 *                          travels along it and over which protocol
 *
 * The spine the requirement names, left to right:
 *   Client Device → Internet → Web Application Server → Database Server
 * with the external services the processes talk to hanging off the
 * application server, because that is the only thing that calls them.
 *
 * One diagram for the whole system, not one per process. Nothing here is
 * derived from the DFDs — a deployment diagram answers a different
 * question — but it has to stay consistent with them, and checks() below
 * fails the build if a node is unreachable, an artifact is homeless, or
 * a path names a node that isn't on the sheet.
 */

/** A file deployed on a node: «artifact», with a folded corner. */
export type DArtifact = {
  name: string;
  /** The file itself, as it exists on disk: ".js", "(MySQL)". */
  detail?: string;
};

/** «executionEnvironment» — the platform the artifacts run inside. */
export type DEnv = {
  name: string;
  artifacts: DArtifact[];
};

export type DIcon = "laptop" | "server" | "database" | "cloud" | "mail" | "card";

export type DNode = {
  id: string;
  name: string;
  /** «device», «executionEnvironment», «external service». */
  stereotype: string;
  col: number;
  row: number;
  /** Platforms inside the node, each with the files deployed on it. */
  envs?: DEnv[];
  /** Files deployed straight onto the node, with no platform between. */
  artifacts?: DArtifact[];
  icon?: DIcon;
};

export type DLink = {
  from: string;
  to: string;
  /** What travels along it, in plain words. */
  label: string;
  /** The protocol, written as a «stereotype» under the label. */
  protocol: string;
  /** The little drawing on the path: the internet, or a database. */
  icon?: "globe" | "db";
};

export const DEPLOYMENT: {
  nodes: DNode[];
  links: DLink[];
  steps: string[];
} = {
  nodes: [
    {
      id: "client",
      name: "Client Device",
      stereotype: "device",
      col: 0,
      row: 1,
      icon: "laptop",
      envs: [
        {
          name: "Web Browser / OS",
          artifacts: [
            { name: "MCPS Consulting Web Client", detail: "(.html / .css / .js)" },
          ],
        },
      ],
    },
    {
      id: "app",
      name: "Web Application Server",
      stereotype: "device",
      col: 1,
      row: 1,
      icon: "server",
      envs: [
        {
          name: "Node.js Runtime (Next.js)",
          artifacts: [
            { name: "MCPS Consulting Web Application", detail: "(.js server bundle)" },
            { name: "Session and Role Authentication", detail: "(middleware)" },
          ],
        },
      ],
    },
    {
      id: "db",
      name: "Database Server",
      stereotype: "device",
      col: 2,
      row: 1,
      icon: "database",
      envs: [
        {
          name: "Database Management System",
          artifacts: [{ name: "mcps_consulting", detail: "(MySQL / MariaDB)" }],
        },
      ],
    },
    {
      id: "files",
      name: "File Storage",
      stereotype: "device",
      col: 2,
      row: 0,
      icon: "cloud",
      artifacts: [
        { name: "Contracts and project documents", detail: "(.pdf / .docx)" },
        { name: "Course media and payment proofs", detail: "(.mp4 / .jpg)" },
      ],
    },
    {
      id: "mail",
      name: "Email Service",
      stereotype: "external service",
      col: 0,
      row: 0,
      icon: "mail",
      artifacts: [
        { name: "Account and password reset mail", detail: "(SMTP relay)" },
        { name: "Meeting link and booking decision", detail: "(SMTP relay)" },
      ],
    },
    {
      id: "pay",
      name: "Payment Gateway",
      stereotype: "external service",
      col: 0,
      row: 2,
      icon: "card",
      artifacts: [{ name: "GCash / Maya payment confirmation", detail: "(REST API)" }],
    },
    {
      id: "ai",
      name: "AI Service",
      stereotype: "external service",
      col: 2,
      row: 2,
      icon: "cloud",
      artifacts: [
        { name: "Clairéa assistant replies", detail: "(REST API)" },
        { name: "Session minutes summariser", detail: "(REST API)" },
      ],
    },
  ],

  links: [
    {
      from: "client",
      to: "app",
      label: "Request and response",
      protocol: "HTTPS / Internet",
      icon: "globe",
    },
    {
      from: "app",
      to: "db",
      label: "Database Connection",
      protocol: "TCP/IP",
      icon: "db",
    },
    { from: "app", to: "files", label: "Upload and download files", protocol: "HTTPS" },
    { from: "app", to: "mail", label: "Send email", protocol: "SMTP / API" },
    { from: "app", to: "pay", label: "Confirm payment", protocol: "HTTPS / REST" },
    { from: "app", to: "ai", label: "Prompt and reply", protocol: "HTTPS / REST" },
  ],

  /* The walkthrough the slides ask for beside the diagram: the same
     path, in sentences, so the drawing can be read out loud. */
  steps: [
    "The customer, admin or accountant opens the MCPS Consulting web client in a browser on their own device.",
    "The browser sends the request over the internet to the web application server, encrypted with HTTPS.",
    "The application server runs the web application on its Node.js runtime and checks the session cookie and role before anything else.",
    "The application server reads from and writes to the database server over a TCP/IP database connection — it is the only node that may.",
    "Where the work needs something outside the system, the application server calls it: file storage for a contract, the email service for a meeting link, the payment gateway for a GCash or Maya confirmation, the AI service for an assistant reply or a session summary.",
    "The database returns the records, the application server renders the page, and the result goes back down the same HTTPS path to the device that asked for it.",
  ],
};

/** The legend that sits beside the diagram, as the subject defines them. */
export const DEPLOYMENT_LEGEND: { title: string; text: string }[] = [
  {
    title: "Node (Device / Server)",
    text: "A physical or virtual computing resource where software is deployed.",
  },
  {
    title: "Execution Environment",
    text: "A software platform that hosts and executes applications — an OS, a web server, a runtime.",
  },
  {
    title: "Artifact",
    text: "A physical software file or deployable component, deployed on a node.",
  },
  {
    title: "Communication Path",
    text: "A network connection between nodes: Internet, LAN, HTTPS, TCP/IP.",
  },
];

/** What the drawing has to satisfy before it is worth drawing. */
export function checkDeployment(): string[] {
  const problems: string[] = [];
  const { nodes, links } = DEPLOYMENT;
  const ids = new Set(nodes.map((n) => n.id));

  for (const l of links) {
    if (!ids.has(l.from)) problems.push(`path from "${l.from}", which is not a node`);
    if (!ids.has(l.to)) problems.push(`path to "${l.to}", which is not a node`);
  }

  // A node with nothing deployed on it says a machine exists and not what
  // it is for, which is the only reason to draw it.
  for (const n of nodes) {
    const count = (n.artifacts?.length ?? 0) + (n.envs ?? []).reduce((a, e) => a + e.artifacts.length, 0);
    if (count === 0) problems.push(`${n.name} has no artifact deployed on it`);
  }

  // A node nothing can reach is a node the reader cannot place.
  for (const n of nodes) {
    if (!links.some((l) => l.from === n.id || l.to === n.id)) {
      problems.push(`${n.name} is on no communication path`);
    }
  }

  // Two nodes cannot sit in the same cell.
  const cells = new Map<string, string>();
  for (const n of nodes) {
    const k = `${n.col},${n.row}`;
    if (cells.has(k)) problems.push(`${n.name} and ${cells.get(k)} are both at ${k}`);
    cells.set(k, n.name);
  }

  // Everything the external services do must be something the system
  // actually asks them for, which is what the spine is for: only the
  // application server talks to them.
  for (const n of nodes) {
    if (n.stereotype !== "external service") continue;
    const callers = links.filter((l) => l.to === n.id).map((l) => l.from);
    if (callers.some((c) => c !== "app")) {
      problems.push(`${n.name} is called by something other than the application server`);
    }
  }
  return problems;
}
