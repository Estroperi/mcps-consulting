/**
 * Session catalog for the scheduling flow.
 *
 * Nothing here carries a price any more. Booking a session takes no
 * money at all: a request is a request, it waits for the team to
 * approve it, and the commercial side is settled the way consulting
 * work actually is — a contract, then an invoice with a payment plan.
 *
 * Collecting a fee at booking time meant a customer could pay for a
 * slot nobody had agreed to yet. The two are now cleanly separated:
 * scheduling decides *when*, invoicing decides *how much*.
 */

export type SessionType = "discovery" | "coaching" | "consult" | "speaking";

export interface SessionOption {
  type: SessionType;
  label: string;
  blurb: string;
}

export const SESSION_OPTIONS: SessionOption[] = [
  {
    type: "discovery",
    label: "Discovery call",
    blurb: "30 min · get to know each other",
  },
  {
    type: "coaching",
    label: "1:1 coaching",
    blurb: "60 min with Coach Tina",
  },
  {
    type: "consult",
    label: "HR/OD consult",
    blurb: "90 min working session",
  },
];

export function sessionOption(type: SessionType): SessionOption {
  return (
    SESSION_OPTIONS.find((s) => s.type === type) ?? {
      type,
      label: "Session",
      blurb: "",
    }
  );
}
