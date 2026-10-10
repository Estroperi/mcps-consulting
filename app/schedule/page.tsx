"use client";

import * as React from "react";
import { PageHero } from "@/components/layout/PageHero";
import { Calendar } from "@/components/schedule/Calendar";
import { TimeSlots } from "@/components/schedule/TimeSlots";
import { BookingForm, type RebookDetails } from "@/components/schedule/BookingForm";

const MAX_PICKS = 3;
/** One time alone leaves the team nothing to choose from (client, 10 October 2026). */
const MIN_PICKS = 2;

export default function SchedulePage() {
  const [date, setDate] = React.useState<Date | null>(null);
  const [times, setTimes] = React.useState<string[]>([]);
  const [taken, setTaken] = React.useState<string[]>([]);
  const [blocked, setBlocked] = React.useState<string[]>([]);
  const [fullDay, setFullDay] = React.useState(false);
  /** Times on the chosen day that have already gone, by Manila's clock. */
  const [past, setPast] = React.useState<string[]>([]);
  const [closedDays, setClosedDays] = React.useState<Set<string>>(new Set());
  const [loadingSlots, setLoadingSlots] = React.useState(false);
  const [version, setVersion] = React.useState(0); // bumps to refetch after a booking
  const [rebook, setRebook] = React.useState<RebookDetails | null>(null);

  // "Book again" on a rejected request lands here as /schedule?rebook=<id>:
  // its details come back filled in and only a new slot is left to pick.
  // Read off the address bar in an effect — useSearchParams would make the
  // whole page wait on a Suspense boundary for one optional value.
  React.useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("rebook");
    if (!id) return;
    let cancelled = false;
    fetch(`/api/schedule/rebook?id=${encodeURIComponent(id)}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (!cancelled && j?.ok) setRebook(j.rebook as RebookDetails);
      })
      .catch(() => {
        /* the form still works, just empty */
      });
    return () => {
      cancelled = true;
    };
  }, []);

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
      setPast([]);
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
          setPast(j.past ?? []);
        } else {
          setTaken([]);
          setBlocked([]);
          setFullDay(false);
          setPast([]);
        }
      })
      .catch(() => {
        if (cancelled) return;
        setTaken([]);
        setBlocked([]);
        setFullDay(false);
        setPast([]);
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
        eyebrow="Appointment"
        title={
          <>
            Pick a time. We'll <span className="italic font-light gradient-text">listen</span> first.
          </>
        }
        description="Every appointment is a 30-minute online meeting with Coach Tina. Tell us what you're solving for, pick a date and two or three times that work for you, and we'll confirm one in your inbox."
      />

      <section className="container-x pb-24 pt-10 md:pt-12">
        {/* The calendar on the left; the times for the picked day above
            "Your details" on the right, both kept compact so the column
            reads about as tall as the calendar (client, 10 October 2026). */}
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <Calendar
              selected={date}
              onSelect={handleSelectDate}
              isDisabled={isUnavailable}
            />
          </div>

          {/* As tall as the calendar on a wide screen: the details scroll
              inside their card rather than run the column past it. */}
          <div className="lg:relative lg:col-span-5">
          <div className="flex flex-col gap-4 lg:absolute lg:inset-0">
            <TimeSlots
              date={date}
              selected={times}
              onToggle={toggleTime}
              taken={taken}
              blocked={blocked}
              fullDay={fullDay}
              past={past}
              loading={loadingSlots}
              max={MAX_PICKS}
              min={MIN_PICKS}
              compact
            />
            <div className="card min-h-0 p-5 sm:p-6 lg:flex-1 lg:overflow-y-auto">
              <h2 className="font-display text-xl text-ink-900">Your details</h2>
              <div className="mt-4">
                <BookingForm
                  date={date}
                  times={times}
                  minTimes={MIN_PICKS}
                  onReset={reset}
                  onConflict={() => {
                    setTimes([]);
                    refreshSlots();
                  }}
                  onSuccess={() => {
                    refreshSlots();
                    // Booked again — the old request has done its job.
                    setRebook(null);
                    window.history.replaceState(null, "", "/schedule");
                  }}
                  rebook={rebook}
                />
              </div>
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
