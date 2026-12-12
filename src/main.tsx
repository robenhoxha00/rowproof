import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import yesterday from "../fixtures/yesterday.csv?raw";
import today from "../fixtures/today.csv?raw";
import type { Source, Reply } from "./worker";
import type { Delimiter, Report } from "./compare";
import { Results } from "./Results";
import "./style.css";
import { Notices } from "./Notices";

function Preview({ report }: { report: Report }) {
  return (
    <details>
      <summary>
        Preview · {report.rows.length} rows ·{" "}
        {report.delimiter === "\t"
          ? "Tab"
          : report.delimiter === ","
            ? "Comma"
            : "Semicolon"}
      </summary>
      <div
        tabIndex={0}
        role="region"
        aria-label={report.name + " preview"}
        className="scroll"
      >
        <table>
          <thead>
            <tr>
              {report.headers.map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {report.rows.map((r) => (
              <tr key={r.record}>
                {r.values.map((v, i) => (
                  <td key={i}>{v}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

const empty: Reply = { previews: [], shared: [] };
function App() {
  const [sources, setSources] = useState<(Source | null)[]>([null, null]);
  const [reply, setReply] = useState(empty);
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const current = useRef<Worker | null>(null);
  const status = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (reply.result && window.matchMedia("(max-width: 700px)").matches) {
      status.current?.focus({ preventScroll: true });
      status.current?.scrollIntoView({ block: "start" });
    }
  }, [reply.result]);
  function run(next: (Source | null)[], column = "") {
    current.current?.terminate();
    current.current = null;
    setSources(next);
    setReply(empty);
    setKey(column);
    setBusy(next.some(Boolean));
    if (!next.some(Boolean)) return;
    const worker = new Worker(new URL("./worker.ts", import.meta.url), {
      type: "module",
    });
    current.current = worker;
    function finish(value: Reply) {
      if (current.current !== worker) return;
      setReply(value);
      setBusy(false);
      worker.terminate();
      current.current = null;
    }
    worker.onmessage = (event) => finish(event.data);
    worker.onerror = () =>
      finish({
        ...empty,
        error: "Could not process these reports. Try smaller files.",
      });
    worker.postMessage({ sources: next, key: column });
  }
  function sample() {
    run(
      [yesterday, today].map((text, i) => ({
        file: new File([text], i ? "today.csv" : "yesterday.csv"),
        sample: true,
      })),
      "id",
    );
  }
  return (
    <>
      <header>
        <div className="wrap bar">
          <strong className="brand">
            <span aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </span>{" "}
            Rowproof
          </strong>
          <button className="quiet" onClick={() => run([null, null])}>
            {busy ? "Cancel and reset" : "Reset"}
          </button>
        </div>
      </header>
      <main className="wrap">
        <div className="bar">
          <h1>Compare two CSV files by ID</h1>
          <button
            className={reply.result ? "quiet" : "primary"}
            onClick={sample}
          >
            Try sample reports
          </button>
        </div>
        <p>
          Compare files on this device. Refresh to clear them. The sample uses
          synthetic data.
        </p>
        <section className="panel">
          <div className="inputs">
            {["Yesterday", "Today"].map((label, i) => {
              const source = sources[i];
              const replace = (value: Source) => run(sources.with(i, value));
              return (
                <div key={label}>
                  <b>{label}</b>
                  <label className="upload">
                    <input
                      type="file"
                      aria-label={label}
                      accept=".csv,.tsv,.txt"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) replace({ file });
                        e.target.value = "";
                      }}
                    />
                    <span>
                      {source
                        ? (source.sample ? "Synthetic · " : "") +
                          source.file.name
                        : "Choose CSV file"}
                    </span>
                    {source && <small>Change file</small>}
                  </label>
                  {source && (
                    <>
                      <select
                        aria-label={label + " delimiter"}
                        value={source.delimiter ?? ""}
                        onChange={(e) =>
                          replace({
                            ...source,
                            delimiter:
                              (e.target.value as Delimiter) || undefined,
                          })
                        }
                      >
                        <option value="">Auto delimiter</option>
                        <option value=",">Comma</option>
                        <option value=";">Semicolon</option>
                        <option value={"\t"}>Tab</option>
                      </select>
                      {reply.previews[i] && (
                        <Preview report={reply.previews[i]} />
                      )}
                    </>
                  )}
                </div>
              );
            })}
            <div>
              <label>
                Shared key
                <select
                  value={key}
                  disabled={!reply.shared.length}
                  onChange={(e) => {
                    setKey(e.target.value);
                    setReply({ ...reply, result: undefined, error: undefined });
                  }}
                >
                  <option value="">Select a column</option>
                  {reply.shared.map((h) => (
                    <option value={h} key={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </label>
              <button
                className="primary"
                disabled={!key || busy}
                onClick={() => run(sources, key)}
              >
                Compare files
              </button>
            </div>
          </div>
          {!sources.some(Boolean) && (
            <p>UTF-8 CSV · Up to 5 MiB, 25,000 rows and 100 columns per file</p>
          )}
        </section>
        <div role="status" ref={status} tabIndex={-1}>
          {busy
            ? "Reading reports…"
            : reply.result
              ? reply.result.warnings.length +
                (reply.result.warnings.length === 1
                  ? " ID warning · "
                  : " ID warnings · ") +
                reply.result.totals.modified +
                (reply.result.totals.modified === 1
                  ? " modified record"
                  : " modified records")
              : reply.shared.length
                ? "Choose a shared key to compare."
                : ""}
        </div>
        {reply.error && <p role="alert">{reply.error}</p>}
        {reply.result && <Results result={reply.result} />}
        <footer>
          <Notices />
        </footer>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
