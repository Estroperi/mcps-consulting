"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { Payment } from "@/lib/db/store";
import { TransactionActions } from "@/components/finance/TransactionActions";

/**
 * A single card in the reconciliation queue.
 *
 * Once a decision lands, the card collapses out of the list instead of
 * sitting there restyled — the queue is a to-do list, and finished work
 * should leave it. The server refresh that follows is then invisible,
 * because the row is already gone.
 *
 * Card *content* is server-rendered and passed through as children, so
 * this island stays tiny: it owns the exit animation and nothing else.
 */
export function ReconcileRow({
  payment,
  children,
}: {
  payment: Payment;
  children: React.ReactNode;
}) {
  const [cleared, setCleared] = React.useState(false);

  return (
    <AnimatePresence initial={false}>
      {cleared ? null : (
        <motion.article
          layout
          exit={{ opacity: 0, height: 0, marginBottom: 0, scale: 0.97 }}
          transition={{ duration: 0.28, ease: "easeInOut" }}
          className="overflow-hidden rounded-3xl border border-cocoa-700/10 bg-bone-50 p-5 shadow-soft transition-shadow hover:shadow-warm-glow md:p-6"
        >
          {children}
          <div className="mt-5 border-t border-cocoa-700/8 pt-4">
            <TransactionActions
              payment={payment}
              variant="row"
              onDone={() => setCleared(true)}
            />
          </div>
        </motion.article>
      )}
    </AnimatePresence>
  );
}
