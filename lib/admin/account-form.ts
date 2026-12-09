import { z } from "zod";
import { PASSWORD_MIN, passwordProblem } from "@/lib/accounts";
import { isCountry } from "@/lib/countries";

/**
 * What the admin's Add account and Edit account forms send, checked the
 * same way on the server.
 *
 * Since the client's list of 10 October 2026 the admin only adds staff,
 * and staff means an accountant: customers register themselves, and there
 * is no role to choose. Every field is required, the company included.
 * Editing changes the name, the email and the company — never the role —
 * and is for staff only; customers are a list to read.
 */
const names = {
  first_name: z.string().trim().min(1, "Enter the first name.").max(120),
  last_name: z.string().trim().min(1, "Enter the last name.").max(120),
  email: z.string().trim().email("Enter a valid email address."),
  organization: z.string().trim().min(1, "Enter the company name.").max(160),
};

export const NewAccountBody = z.object({
  ...names,
  /** Accepted for older pages; anything but accountant is refused. */
  role: z.literal("accountant", { errorMap: () => ({ message: "New accounts are accountants." }) }).default("accountant"),
  country: z
    .string()
    .trim()
    .min(1, "Choose a country or region.")
    .max(80)
    .refine((c) => isCountry(c), "Choose a country or region from the list."),
  password: z.string().min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters for the temporary password.`).max(200).refine((p) => !passwordProblem(p), "Use an uppercase letter, a lowercase letter, a number and a symbol in the password."),
});

export const EditAccountBody = z.object(names);
