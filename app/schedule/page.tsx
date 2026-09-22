"use client";

import * as React from "react";
import { PageHero } from "@/components/layout/PageHero";
import { Calendar } from "@/components/schedule/Calendar";
import { TimeSlots } from "@/components/schedule/TimeSlots";
import { BookingForm } from "@/components/schedule/BookingForm";
import { Reveal } from "@/components/ui/Reveal";
import { IconClock, IconShield, IconHeart } from "@/components/icons/Icon";

const MAX_PICKS = 3;

const reassurance = [
  { Icon: IconClock, text: "Weekdays · 8:00 AM – 5:00 PM PHT" },
  { Icon: IconShield, text: "Confidential conversation" },
  { Icon: IconHeart, text: "Real human, not a sales rep" },
];

export default function SchedulePage() {
  const [date, setDate] = React.useState<Date | null>(null);
  const [times, setTimes] = React.useState<string[]>([]);
  const [taken, setTaken] = React.useState<string[]>([]);
  const [blocked, setBlocked] = React.useState<string[]>([]);
  const [fullDay, setFullDay] = React.useState(false);
  const [closedDays, setClosedDays] = React.useState<Set<string>>(new Set());
  const [loadingSlots, setLoadingSlots] = React.useState(false);
  const [version, setVersion] = React.useState(0); // bumps to refetch after a booking

  // Dates the team has closed entirely — greyed out on the month grid so
  // nobody clicks into a day with nothing available on it.
  React.useEffect(() => {
    let cancelled = false;
    fetch("/api/schedule/blocked-days", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (!cancelled && j?.ok) setClosedDays(new Set<string>(j.days ?? []));
      })
      .catch(() => {
        /* the per-day check below is the real guard */
      });
    return () => {
      cancelled = true;
    };
  }, [version]);

  // Saturdays & Sundays unavailable (mirrors how Coach Tina actually
  // works), plus anything the team has explicitly closed.
  const isWeekend = (d: Date) => d.getDay() === 0 || d.getDay() === 6;
  const isUnavailable = (d: Date) => isWeekend(d) || closedDays.has(toYMD(d));

  // Fetch what's unavailable whenever the date changes.
  React.useEffect(() => {
    if (!date) {
      setTaken([]);
      setBlocked([]);
      setFullDay(false);
      return;
    }
    let cancelled = false;
    setLoadingSlots(true);
    const ymd = toYMD(date);
    fetch(`/api/schedule/availability?date=${ymd}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (cancelled) return;
        if (j?.ok) {
          setTaken(j.taken ?? []);
          setBlocked(j.blocked ?? []);
          setFullDay(Boolean(j.fullDay));
        } else {
          setTaken([]);
          setBlocked([]);
          setFullDay(false);
        }
      })
      .catch(() => {
        if (cancelled) return;
        setTaken([]);
        setBlocked([]);
        setFullDay(false);
      })
      .finally(() => !cancelled && setLoadingSlots(false));
    return () => {
      cancelled = true;
    };
  }, [date, version]);

  function handleSelectDate(d: Date) {
    setDate(d);
    setTimes([]);
  }

  function toggleTime(slot: string) {
    setTimes((prev) => {
      if (prev.includes(slot)) return prev.filter((t) => t !== slot);
      if (prev.length >= MAX_PICKS) return prev;
      return [...prev, slot];
    });
  }

  function reset() {
    setDate(null);
    setTimes([]);
  }

  function refreshSlots() {
    setVersion((v) => v + 1);
  }

  return (
    <>
      <PageHero
        eyebrow="Schedule"
        title={
          <>
            Pick a time. We'll <span className="italic font-light gradient-text">listen</span> first.
          </>
        }
        description="Tell us what you're solving for and we'll point you to the right next step. Pick a date, choose up to three times that work for you, and we'll confirm one in your inbox."
      />

      {/* pt: the reassurance line used to sit flush on the hero's bottom
          edge, which read as clipped. A little air lets it belong to the
          booking area instead of hanging off the banner. */}
      <section className="container-x pb-24 pt-8 md:pt-10">
        <Reveal>
          <ul className="mb-10 flex flex-wrap items-center gap-x-8 gap-y-3 text-sm text-ink-400">
            {reassurance.map(({ Icon, text }) => (
              <li key={text} className="inline-flex items-center gap-2">
                <Icon className="h-4 w-4 text-maroon-800" />
                {text}
              </li>
            ))}
          </ul>
        </Reveal>

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <Calendar
              selected={date}
              onSelect={handleSelectDate}
              isDisabled={isUnavailable}
            />
            <TimeSlots
              date={date}
              selected={times}
              onToggle={toggleTime}
              taken={taken}
              blocked={blocked}
              fullDay={fullDay}
              loading={loadingSlots}
              max={MAX_PICKS}
            />
          </div>

          <div className="lg:col-span-5">
            <div className="card sticky top-28 p-7">
              <h2 className="font-display text-2xl text-ink-900">Your details</h2>
              <p className="mt-1 text-sm text-ink-400">
                We'll send a confirmation and meeting link to your inbox.
              </p>
              <div className="mt-6">
                <BookingForm
                  date={date}
                  times={times}
                  onReset={reset}
                  onConflict={() => {
                    setTimes([]);
                    refreshSlots();
                  }}
                  onSuccess={refreshSlots}
                />
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

function toYMD(d: Date): string {
  const y = d.getFullYear();
  const m = (d.getMonth() + 1).toString().padStart(2, "0");
  const day = d.getDate().toString().padStart(2, "0");
  return `${y}-${m}-${day}`;
}
