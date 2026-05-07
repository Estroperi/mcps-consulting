"use client";

import * as React from "react";
import { motion } from "framer-motion";
import {
  IconSparkle,
  IconArrowRight,
  IconUsers,
  IconBriefcase,
  IconHeart,
} from "@/components/icons/Icon";
import { cn } from "@/lib/utils";

export type TestAccount = {
  email: string;
  password: string;
  label: string;
  role: "admin" | "employee" | "client";
  blurb: string;
};

export const TEST_ACCOUNTS: TestAccount[] = [
  {
    email: "admin@mcps.test",
    password: "admin123",
    label: "Coach Tina (Admin)",
    role: "admin",
    blurb:
      "Full access — admin dashboard, manage bookings, post events, see all data.",
  },
  {
    email: "employee@mcps.test",
    password: "employee123",
    label: "Wesly (Associate)",
    role: "employee",
    blurb:
      "Internal team access. Same admin tools but flagged as employee in the audit log.",
  },
  {
    email: "client@mcps.test",
    password: "client123",
    label: "Client (Marcia, Aboitiz)",
    role: "client",
    blurb:
      "End-user view: browse, enroll in courses, book sessions, see own bookings.",
  },
];

const roleStyle: Record<TestAccount["role"], string> = {
  admin: "bg-maroon-100 text-maroon-800",
  employee: "bg-gold-500/20 text-cocoa-900",
  client: "bg-bone-100 text-cocoa-700",
};

const roleIcon: Record<TestAccount["role"], React.ComponentType<React.SVGProps<SVGSVGElement>>> = {
  admin: IconBriefcase,
  employee: IconUsers,
  client: IconHeart,
};

interface Props {
  onPick: (account: TestAccount) => void;
}

export function TestAccountsPanel({ onPick }: Props) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.1 }}
      className="rounded-3xl border border-dashed border-maroon-700/30 bg-bone-50/60 p-5 md:p-6"
    >
      <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-maroon-800">
        <IconSparkle className="h-3.5 w-3.5 text-gold-500" />
        Demo mode · test these accounts
      </p>
      <p className="mt-2 text-xs text-ink-400">
        No Supabase yet — you&rsquo;re running on the file-backed demo store.
        Tap any account below to auto-fill the form.
      </p>

      <ul className="mt-4 space-y-2">
        {TEST_ACCOUNTS.map((a) => {
          const Icon = roleIcon[a.role];
          return (
            <li key={a.email}>
              <button
                type="button"
                onClick={() => onPick(a)}
                className="group flex w-full items-start gap-3 rounded-2xl border border-cocoa-700/8 bg-white p-3 text-left transition hover:border-maroon-700/40 hover:shadow-soft"
              >
                <span
                  className={cn(
                    "mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl",
                    roleStyle[a.role],
                  )}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-ink-900">
                      {a.label}
                    </span>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[0.55rem] font-bold uppercase tracking-[0.18em]",
                        roleStyle[a.role],
                      )}
                    >
                      {a.role}
                    </span>
                  </span>
                  <span className="block text-xs text-ink-400">{a.blurb}</span>
                  <span className="mt-1.5 block font-mono text-[0.7rem] text-ink-700">
                    {a.email} · {a.password}
                  </span>
                </span>
                <IconArrowRight className="h-4 w-4 shrink-0 self-center text-ink-400 transition-transform group-hover:translate-x-0.5 group-hover:text-maroon-800" />
              </button>
            </li>
          );
        })}
      </ul>
    </motion.div>
  );
}
