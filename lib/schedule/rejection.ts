/**
 * Why a booking request is declined, for the admin to pick from (client,
 * 10 October 2026). The customer sees the sentence as written, so each one
 * reads as a complete, polite reason; "Others" opens a box for anything
 * the list doesn't cover.
 */

export const OTHER_REJECTION = "Others";

export const REJECTION_REASONS = [
  "Coach Tina is not available at the times you picked.",
  "Coach Tina is on leave or at an event on that date.",
  "That date falls on a holiday or office closure.",
  "The topic is outside the services we offer.",
  "The request needs more details — please describe what you'd like to discuss.",
  "We already have a meeting with your organization on this topic.",
  OTHER_REJECTION,
] as const;
