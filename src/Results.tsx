import { useMemo, useState, useRef, type ReactNode } from "react";
import type { Result, Difference } from "./compare";

function Evidence({ row, result }: { row: Difference; result: Result }) {
  return (
    <div className="evidence">
      {(["before", "after"] as const).map((side) => {
        const original = row[side];
        if (!original) return null;
        const day = side === "before" ? "yesterday" : "today";
        return (
          <div key={side}>
            <b>
              {side === "before" ? "Before · Yesterday" : "After · Today"} ·
              record {original.record}
            </b>
            <dl>
              {result.headers[day].map((h, i) => (
                <div key={h}>
                  <dt>{h}</dt>
                  <dd>{JSON.stringify(original.values[i])}</dd>
                </div>
              ))}
            </dl>
          </div>
        );
      })}
    </div>
  );
}

function Disclosure({
  summary,
  children,
  className,
}: {
  summary: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <details
      className={className}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>{summary}</summary>
      {open && children}
    </details>
  );
}

function download(result: Result) {
  const blob = new Blob([JSON.stringify(result)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "rowproof.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
export function Results({ result }: { result: Result }) {
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [warning, setWarning] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const { warnings, totals, records, schema } = result;
  const group = warnings[warning];
  const flagged = useMemo(() => {
    if (!group) return [];
    const ids = new Set([...group.yesterday, ...group.today]);
    return records.filter((row) => ids.has(row.id));
  }, [group, records]);
  const visible = useMemo(
    () =>
      filter === "all" && !search
        ? records
        : records.filter(
            (r) =>
              (filter === "all" || r.status === filter) &&
              r.id.includes(search),
          ),
    [records, filter, search],
  );
  return (
    <>
      {group && (
        <section className="warning">
          <div className="bar">
            <h2>Possible lost zeros {group.ambiguous ? "· Ambiguous" : ""}</h2>
            {warnings.length > 1 && (
              <label>
                Group{" "}
                <select
                  value={warning}
                  onChange={(e) => setWarning(Number(e.target.value))}
                >
                  {warnings.map((w, i) => (
                    <option key={w.normalizedId} value={i}>
                      {i + 1} of {warnings.length}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <p>
            Yesterday <code>{group.yesterday.join(", ")}</code> ↔ Today{" "}
            <code>{group.today.join(", ")}</code>
          </p>
          Check the original IDs. Rowproof counts each missing ID as removed and
          each new ID as added.
          <Disclosure key={warning} summary="Inspect original rows">
            {flagged.map((r) => (
              <Evidence key={r.id} row={r} result={result} />
            ))}
          </Disclosure>
        </section>
      )}
      <section className="panel">
        <div className="bar">
          <h2>Record changes</h2>
          <button onClick={() => dialog.current?.showModal()}>
            Export JSON
          </button>
        </div>
        <p>
          Yesterday {totals.yesterday} rows · Today {totals.today} rows
        </p>
        {!schema.compared.length && (
          <p>Only membership can be checked. No other columns are shared.</p>
        )}
        {!!schema.added.length && (
          <p>New columns · {schema.added.join(", ")}</p>
        )}
        {!!schema.removed.length && (
          <p>Removed columns · {schema.removed.join(", ")}</p>
        )}
        <div className="filters">
          {(["all", "added", "removed", "modified", "unchanged"] as const).map(
            (s) => (
              <button
                key={s}
                aria-pressed={filter === s}
                onClick={() => {
                  setFilter(s);
                  setPage(0);
                }}
              >
                {s} {s === "all" ? records.length : totals[s]}
              </button>
            ),
          )}
          <input
            aria-label="Search by ID"
            placeholder="Search by ID"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
          />
        </div>
        {!visible.length && <p role="status">No matching records</p>}
        {visible.slice(page * 20, page * 20 + 20).map((row) => (
          <Disclosure
            className="record"
            key={row.id}
            summary={
              <>
                <code>{row.id}</code>{" "}
                <span className={row.status}>{row.status}</span>{" "}
                {row.changes.map((c) => c.column).join(", ")}
              </>
            }
          >
            {row.changes.map((c) => (
              <p key={c.column}>
                <b>{c.column}</b> · Before{" "}
                <code>{JSON.stringify(c.before)}</code> → After{" "}
                <code>{JSON.stringify(c.after)}</code>
              </p>
            ))}
            <Evidence row={row} result={result} />
          </Disclosure>
        ))}
        {visible.length > 20 && (
          <div className="bar">
            <button disabled={!page} onClick={() => setPage(page - 1)}>
              Previous
            </button>
            Page {page + 1} of {Math.ceil(visible.length / 20)}
            <button
              disabled={(page + 1) * 20 >= visible.length}
              onClick={() => setPage(page + 1)}
            >
              Next
            </button>
          </div>
        )}
      </section>
      <dialog ref={dialog} aria-labelledby="export">
        <h2 id="export">Export comparison report</h2>
        <p>
          rowproof.json contains source values from both files, including
          unchanged rows.
        </p>
        <p>
          {records.length} records · {warnings.length} warning group
          {warnings.length === 1 ? "" : "s"} · Key <code>{result.key}</code>
        </p>
        <form method="dialog" className="bar">
          <button>Cancel</button>
          <button className="primary" onClick={() => download(result)}>
            Download JSON
          </button>
        </form>
      </dialog>
    </>
  );
}
