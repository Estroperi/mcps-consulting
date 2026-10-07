import { z } from "zod";
import { PASSWORD_MIN } from "@/lib/accounts";
import { isCountry } from "@/lib/countries";

/**
 * What the admin's Add account and Edit account forms send — one shape for
 * both, checked the same way on the server. The roles an admin can give
 * are the three the system has; "employee" accounts made before stay as
 * they are unless the admin picks another.
 */
export const ROLE_CHOICES = ["client", "accountant", "admin"] as const;

const details = {
  first_name: z.string().trim().min(1, "Enter the first name.").max(120),
  last_name: z.string().trim().min(1, "Enter the last name.").max(120),
  email: z.string().trim().email("Enter a valid email address."),
  role: z.enum(["client", "accountant", "admin", "employee"], {
    errorMap: () => ({ message: "Choose a role." }),
  }),
  country: z
    .string()
    .trim()
    .max(80)
    .optional()
    .nullable()
    .refine((c) => !c || isCountry(c), "Choose a country or region from the list."),
  organization: z.string().trim().max(160).optional().nullable(),
};

export const NewAccountBody = z.object({
  ...details,
  password: z.string().min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters for the temporary password.`).max(200),
});

export const EditAccountBody = z.object({
  ...details,
  /** Blank keeps the password the person has. */
  password: z
    .string()
    .max(200)
    .optional()
    .refine((p) => !p || p.length >= PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters for the new password.`),
});
