"use client";

import { startTransition, useEffect, useState } from "react";
import { loadReportAction } from "@/app/actions";
import { useToast } from "@/components/toast";
import { dayKey, plural, productLabel, reportDates } from "@/lib/format";
import type { StockReport } from "@/lib/queries";
import { PAGE } from "@/lib/types";

const signed = (units: number) => (units > 0 ? `+${units}` : `${units}`);

/**
 * What the net change holds beyond out, in and damaged: products added with an
 * opening quantity, and corrections. Shown whenever there is any, or the
 * figures on screen would not add up to the net beside them.
 */
const otherUnits = (sums: { out: number; in: number; damaged: number; net: number }) =>
  sums.net - sums.in + sums.out + sums.damaged;

export default function ReportView({ initial }: { initial: StockReport }) {
  const toast = useToast();
  const today = dayKey(new Date().toISOString());
  const [period, setPeriod] = useState(initial.period);
  const [day, setDay] = useState(initial.date);
  const [report, setReport] = useState(initial);
  const [shown, setShown] = useState(PAGE);

  // True from the moment something else is picked, not just while it loads.
  const outdated = period !== report.period || day !== report.date;

  useEffect(() => {
    // A year being typed passes through 0002, 0020 and 0202 on its way to 2026.
    if (!outdated || day < "2000") return;
    // Set once another period or day is picked, so a slower answer to this one
    // cannot land on top of it.
    let stale = false;
    const timer = setTimeout(() => {
      startTransition(async () => {
        const result = await loadReportAction(period, day);
        if (stale) return;
        if (result.ok) {
          setReport(result.report);
          setShown(PAGE);
        } else {
          toast({ message: result.error, tone: "error" });
          // Back to what is on screen, so picking the same thing again retries.
          setPeriod(report.period);
          setDay(report.date);
        }
      });
    }, 250);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [period, day, outdated, report, toast]);

  // Everything below reads its dates from the report rather than the controls,
  // so the figures are never labelled with dates they do not cover.
  const { audit, products } = report;
  const other = otherUnits(audit);
  const more = Math.max(0, products.length - shown);

  return (
    <>
      {/* Chips scroll sideways on a phone rather than wrapping the row in two. */}
      <div className="-mx-4 mb-2 -mt-1 flex gap-2 overflow-x-auto px-4 py-1 md:mx-0 md:overflow-visible md:px-0">
        {(
          [
            ["Daily", "daily"],
            ["Weekly", "weekly"],
            ["Monthly", "monthly"],
          ] as const
        ).map(([label, value]) => (
          <button
            key={value}
            type="button"
            onClick={() => setPeriod(value)}
            aria-pressed={period === value}
            className={`h-10 shrink-0 rounded-xl px-3 text-[14px] font-medium transition ${
              period === value
                ? "bg-brand-soft text-brand"
                : "border border-line bg-surface text-muted hover:border-brand hover:text-brand"
            }`}
          >
            {label}
          </button>
        ))}

        <label className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-[14px] font-medium focus-within:border-brand">
          For
          <input
            type="date"
            value={day}
            max={today}
            onChange={(event) => {
              // Blank, or a year typed past four digits, is no day to report on.
              if (event.target.value.length === 10) setDay(event.target.value);
            }}
            aria-label="For date"
            className="bg-transparent shadow-none outline-none md:text-[14px]"
          />
        </label>
      </div>

      <div aria-busy={outdated} className={`transition ${outdated ? "opacity-60" : ""}`}>
        <div className="card mb-3 p-5">
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <h2 className="text-[13px] font-semibold uppercase tracking-wide text-muted">Summary</h2>
            <p className="text-[14px] text-muted">{reportDates(report.period, report.date)}</p>
          </div>
          <dl className="space-y-1.5 text-[15px]">
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Out on delivery notes</dt>
              <dd className="tabular-nums">{audit.out}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">In — credits &amp; receiving</dt>
              <dd className="tabular-nums">{audit.in}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Damaged</dt>
              <dd className="tabular-nums text-danger">{audit.damaged}</dd>
            </div>
            {other !== 0 && (
              <div className="flex justify-between gap-2">
                <dt className="text-muted">Other — added &amp; adjusted</dt>
                <dd className="tabular-nums">{signed(other)}</dd>
              </div>
            )}
            <div className="flex justify-between gap-2 border-t border-line pt-1.5">
              <dt className="font-medium">Net change</dt>
              <dd className="font-medium tabular-nums">{signed(audit.net)}</dd>
            </div>
          </dl>
          <p className="mt-2 text-[13px] text-muted">
            {plural(audit.deliveryNotes, "delivery note")} · {plural(audit.creditNotes, "credit note")}{" "}
            raised in range
          </p>
        </div>

        <a
          href={`/api/reports?period=${report.period}&date=${report.date}`}
          className="tap mb-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-brand
                     text-[17px] font-semibold text-white transition hover:opacity-90"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 4v11m0 0-4-4m4 4 4-4" />
            <path d="M5 19h14" />
          </svg>
          Download Excel
        </a>

        {products.length === 0 ? (
          <div className="card px-6 py-12 text-center">
            <p className="text-[17px] font-semibold">No stock changes</p>
            <p className="mx-auto mt-2 max-w-[19rem] text-[15px] leading-snug text-muted">
              Nothing moved on these dates. Try another day, or a longer period.
            </p>
          </div>
        ) : (
          <section>
            <div className="mb-2 flex items-baseline justify-between gap-2 px-1">
              <h2 className="text-[13px] font-semibold uppercase tracking-wide text-muted">
                By product
              </h2>
              <p className="text-[14px] text-muted">{plural(products.length, "product")}</p>
            </div>

            <ul className="space-y-2">
              {products.slice(0, shown).map((row) => {
                const rest = otherUnits(row);

                return (
                  <li key={row.id} className="card flex items-center gap-3 px-4 py-3">
                    <span className="min-w-0 flex-1">
                      {row.brand && (
                        <span className="block truncate text-[12px] font-semibold uppercase tracking-wider text-muted">
                          {row.brand}
                        </span>
                      )}
                      <span className="block break-words font-medium">
                        {productLabel(row.name, row.flavor)}
                      </span>
                      <span className="mt-0.5 block text-[14px] tabular-nums text-muted">
                        {/* Wraps between figures on a phone, never between a label and its number. */}
                        Out&nbsp;{row.out} · In&nbsp;{row.in} · Damaged&nbsp;{row.damaged}
                        {rest !== 0 && <> · Other&nbsp;{signed(rest)}</>}
                      </span>
                    </span>

                    <span
                      className={`shrink-0 text-[17px] font-semibold tabular-nums ${
                        row.net > 0 ? "text-brand" : "text-ink"
                      }`}
                    >
                      <span className="sr-only">Net change </span>
                      {signed(row.net)}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {more > 0 && (
          <button
            type="button"
            onClick={() => setShown((n) => n + PAGE)}
            className="tap mt-3 w-full rounded-2xl border border-line bg-surface font-semibold
                       transition hover:border-brand hover:text-brand"
          >
            Show {Math.min(PAGE, more)} more
          </button>
        )}
      </div>
    </>
  );
}
