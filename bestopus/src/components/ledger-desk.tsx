"use client";

import { type FormEvent, useState } from "react";
import {
  addMonths,
  findMember,
  findPlan,
  formatDay,
  formatReceipt,
  formatRupees,
  GYM_NAME,
  type LedgerEntry,
  type MemberId,
  members,
  methods,
  type Method,
  type PlanId,
  plans,
} from "@/lib/demo-gym";

const ROWS = 5;

/** Opening rows of the demo ledger, same as the demo gym in the app. */
const OPENING: Array<[MemberId, PlanId, Method, daysAgo: number]> = [
  ["rahul", "monthly", "Cash", 2],
  ["priya", "annual", "Card", 2],
  ["sameer", "quarterly", "UPI", 1],
  ["divya", "half-yearly", "Bank transfer", 1],
  ["neha", "quarterly", "UPI", 0],
];

const isoDay = (daysAgo = 0) =>
  new Date(Date.now() - daysAgo * 864e5).toISOString().slice(0, 10);

function makeEntry(
  receiptNo: number,
  memberId: MemberId,
  planId: PlanId,
  method: Method,
  daysAgo = 0,
): LedgerEntry {
  const plan = findPlan(planId)!;
  const paidOn = isoDay(daysAgo);
  return {
    receiptNo,
    member: findMember(memberId)?.name ?? memberId,
    plan: plan.name,
    method,
    amount: plan.price,
    paidOn,
    validUntil: addMonths(paidOn, plan.months),
  };
}

const OPENING_ENTRIES = OPENING.map(([memberId, planId, method, daysAgo], i) =>
  makeEntry(201 + i, memberId, planId, method, daysAgo),
);

export function LedgerDesk() {
  const [entries, setEntries] = useState<LedgerEntry[]>(OPENING_ENTRIES);
  const [memberId, setMemberId] = useState<string>(members[0].id);
  const [planId, setPlanId] = useState<string>(plans[0].id);
  const [method, setMethod] = useState<string>(methods[0]);
  const [status, setStatus] = useState<"idle" | "saved">("idle");

  const plan = findPlan(planId) ?? plans[0];
  const latest = entries.at(-1);
  const nextReceipt = latest ? latest.receiptNo + 1 : 201;

  const record = (event: FormEvent) => {
    event.preventDefault();
    const entry = makeEntry(
      nextReceipt,
      memberId as MemberId,
      planId as PlanId,
      method as Method,
    );
    setEntries((rows) => [...rows, entry].slice(-ROWS));
    setStatus("saved");
  };

  return (
    <section id="ledger" className="ledger">
      <div className="split">
        <h2>Write the next line.</h2>
        <p>
          This page is live. Record a payment and it takes the next receipt
          number, just as it would at your own front desk.
        </p>
      </div>

      <div className="ledger-desk">
        <form id="payment" className="book" onSubmit={record}>
          <table>
            <caption>Latest payments in the demo ledger</caption>
            <thead>
              <tr>
                <th scope="col">Receipt</th>
                <th scope="col">Member</th>
                <th scope="col">Plan</th>
                <th scope="col">Paid by</th>
                <th scope="col">Valid to</th>
                <th scope="col">Amount</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr
                  key={entry.receiptNo}
                  data-new={status === "saved" && entry === latest}
                >
                  <td className="cell-receipt">
                    {formatReceipt(entry.receiptNo)}
                  </td>
                  <td className="cell-member">{entry.member}</td>
                  <td className="cell-plan">{entry.plan}</td>
                  <td className="cell-method">{entry.method}</td>
                  <td className="cell-valid">{formatDay(entry.validUntil)}</td>
                  <td className="cell-amount">{formatRupees(entry.amount)}</td>
                </tr>
              ))}
              <tr className="book-entry">
                <td className="cell-receipt">Next</td>
                <td className="cell-member">
                  <select
                    aria-label="Member"
                    value={memberId}
                    onChange={(event) => setMemberId(event.target.value)}
                  >
                    {members.map((member) => (
                      <option key={member.id} value={member.id}>
                        {member.name}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="cell-plan">
                  <select
                    aria-label="Plan"
                    value={planId}
                    onChange={(event) => setPlanId(event.target.value)}
                  >
                    {plans.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.name}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="cell-method">
                  <select
                    aria-label="Paid by"
                    value={method}
                    onChange={(event) => setMethod(event.target.value)}
                  >
                    {methods.map((option) => (
                      <option key={option}>{option}</option>
                    ))}
                  </select>
                </td>
                <td className="cell-valid">
                  +{plan.months} {plan.months === 1 ? "month" : "months"}
                </td>
                <td className="cell-amount">{formatRupees(plan.price)}</td>
              </tr>
            </tbody>
          </table>

          <div className="book-foot">
            <p role="status">
              {status === "saved" &&
                latest &&
                `${formatReceipt(latest.receiptNo)} recorded. ${latest.member} is paid up to ${formatDay(latest.validUntil)}.`}
            </p>
            <button className="button button-ink" type="submit">
              Record payment
            </button>
          </div>
        </form>

        <div className="printer" aria-hidden="true">
          <div className="printer-paper">
            {latest && (
              <div
                key={latest.receiptNo}
                className="receipt"
                data-fresh={status === "saved"}
              >
                <span className="receipt-mark">GL</span>
                <strong>{GYM_NAME}</strong>
                <b>{formatReceipt(latest.receiptNo)}</b>
                <dl>
                  <dt>Member</dt>
                  <dd>{latest.member}</dd>
                  <dt>Plan</dt>
                  <dd>{latest.plan}</dd>
                  <dt>Paid by</dt>
                  <dd>{latest.method}</dd>
                  <dt>Valid to</dt>
                  <dd>{formatDay(latest.validUntil)}</dd>
                </dl>
                <div className="receipt-total">
                  <span>Paid</span>
                  <span>{formatRupees(latest.amount)}</span>
                </div>
              </div>
            )}
          </div>
          <div className="printer-body" />
        </div>
      </div>
    </section>
  );
}
