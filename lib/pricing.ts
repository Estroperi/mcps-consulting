/**
 * Session catalog for the scheduling flow — shared by the schedule UI
 * and the booking API so the price is always computed server-side
 * (never trusted from the client).
 */

export type SessionType = "discovery" | "coaching" | "consult" | "speaking";

export interface SessionOption {
  type: SessionType;
  label: string;
  blurb: string;
  /** PHP. 0 = free / quoted separately. */
  price: number;
}

export const SESSION_OPTIONS: SessionOption[] = [
  {
    type: "discovery",
    label: "Discovery call",
    blurb: "30 min · get to know each other",
    price: 0,
  },
  {
    type: "coaching",
    label: "1:1 coaching",
    blurb: "60 min with Coach Tina",
    price: 2500,
  },
  {
    type: "consult",
    label: "HR/OD consult",
    blurb: "90 min working session",
    price: 3500,
  },
];

export function sessionOption(type: SessionType): SessionOption {
  return (
    SESSION_OPTIONS.find((s) => s.type === type) ?? {
      type,
      label: "Session",
      blurb: "",
      price: 0,
    }
  );
}
