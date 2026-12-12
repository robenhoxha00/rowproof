import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import yesterday from "../fixtures/yesterday.csv?raw";
import today from "../fixtures/today.csv?raw";
import type { Source, Reply } from "./worker";
import type { Delimiter, Report } from "./compare";
import { Results } from "./Results";
import "./style.css";
import { Notices } from "./Notices";

import {
  ArrowLeftRight,
  ArrowRight,
  FileDiff,
  Layers,
  LockKeyhole,
  RotateCcw,
  CircleHelp,
  Table2,
  TriangleAlert,
  Play,
  KeyRound,
} from "lucide-react";
import { FileDropzone } from "./FileDropzone";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { Card } from "./ui/card";
import { Alert, AlertDescription } from "./ui/alert";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "./ui/dialog";
import {
  Table,
  TableHead,
  TableHeader,
  TableBody,
  TableRow,
  TableCell,
} from "./ui/table";
function Preview({ report }: { report: Report }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="sm" variant="ghost">
          <Table2 />
          Preview
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-3xl">
        <DialogTitle>{report.name}</DialogTitle>
        <DialogDescription>
          First {report.rows.length} rows ·{" "}
          {report.delimiter === "\t"
            ? "Tab"
            : report.delimiter === ","
              ? "Comma"
              : "Semicolon"}{" "}
          separator
        </DialogDescription>
        <Table aria-label={report.name + " preview"}>
          <TableHeader>
            <TableRow>
              {report.headers.map((h) => (
                <TableHead key={h}>{h}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {report.rows.map((r) => (
              <TableRow key={r.record}>
                {r.values.map((v, i) => (
                  <TableCell className="whitespace-pre" key={i}>
                    {v}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </DialogContent>
    </Dialog>
  );
}
const empty: Reply = { previews: [], shared: [] };
function App() {
  const [editing, setEditing] = useState(true);
  const [sources, setSources] = useState<(Source | null)[]>([null, null]);
  // Both dropzones can finish before React commits the first selection.
  const latestSources = useRef(sources);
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
    setEditing(true);
    latestSources.current = next;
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
      setEditing(!value.result);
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

  const result = reply.result;
  return (
    <>
      <header>
        <nav>
          <strong>
            <Layers strokeWidth={2.6} />
            Rowproof
          </strong>
          <span className="local">
            <LockKeyhole size={14} /> Local processing
          </span>
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="ghost">
                <CircleHelp />
                How it works
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogTitle>Compare by a unique ID</DialogTitle>
              <DialogDescription>
                Choose a CSV for each day. Preview the columns and pick a
                separator if they look wrong. Select a shared column with a
                unique value in every row.
              </DialogDescription>
              <p>
                IDs are case-sensitive. Rowproof keeps 00123 and 123 separate
                and flags them for review. The exported JSON contains both
                reports, including unchanged records.
              </p>
              <p>Files stay in memory. Reset or refresh to clear them.</p>
            </DialogContent>
          </Dialog>
          <Button variant="outline" onClick={() => run([null, null])}>
            <RotateCcw />
            {busy ? "Cancel and reset" : "Reset"}
          </Button>
        </nav>
      </header>
      <main className={result ? "workspace" : "start"}>
        {!result ? (
          <div className="intro">
            <div>
              <h1>
                Compare two CSV files <span>by ID</span>
              </h1>
              <p>
                Spot added, removed and edited rows, even when the order
                changes.
              </p>
              <div className="demo">
                <Button onClick={sample}>
                  <Play fill="currentColor" />
                  Try sample reports
                </Button>
                <small>Synthetic data</small>
              </div>
            </div>
            <div aria-hidden="true" className="diagram">
              {[0, 1, 2].map((level) => (
                <div key={level}>
                  {Array.from({ length: 20 }, (_, i) => (
                    <i key={i} />
                  ))}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="heading">
            <h1>Comparison results</h1>
            {sources.some((s) => s?.sample) && (
              <Badge variant="secondary">Synthetic sample</Badge>
            )}
          </div>
        )}
        {result && !editing && (
          <div className="sourcebar">
            <FileDiff />
            <span>{sources[0]?.file.name}</span>
            <ArrowRight />
            <span>{sources[1]?.file.name}</span>
            <span>
              Key <code>{key}</code>
            </span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setEditing(true)}
            >
              Edit files
            </Button>
          </div>
        )}
        {editing && (
          <Card className="setup">
            <div className="pair">
              {["Yesterday", "Today"].map((label, i) => {
                const source = sources[i];
                const replace = (v: Source) =>
                  run(latestSources.current.with(i, v));
                return (
                  <div key={label}>
                    <h2>
                      {label}
                      <span>{i ? "After" : "Before"}</span>
                    </h2>
                    <FileDropzone
                      key={source?.file.name ?? "empty"}
                      label={label}
                      file={source?.file}
                      choose={(file) => replace({ file })}
                    />
                    {source && (
                      <div className="filetools">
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
                          <option value="">Auto separator</option>
                          <option value=",">Comma</option>
                          <option value=";">Semicolon</option>
                          <option value={"\t"}>Tab</option>
                        </select>
                        {reply.previews[i] && (
                          <Preview report={reply.previews[i]} />
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
              <Button
                variant="outline"
                size="icon"
                className="swap"
                aria-label="Swap files"
                title="Swap files"
                disabled={!sources.some(Boolean) || busy}
                onClick={() => run([...sources].reverse())}
              >
                <ArrowLeftRight />
              </Button>
            </div>
            <div className="controls">
              <label>
                <span>
                  <KeyRound size={16} /> Shared key
                </span>
                <select
                  value={key}
                  disabled={!reply.shared.length}
                  onChange={(e) => {
                    setKey(e.target.value);
                    setReply({ ...reply, result: undefined, error: undefined });
                  }}
                >
                  <option value="">
                    {reply.shared.length
                      ? "Select a column"
                      : "Add both files first"}
                  </option>
                  {reply.shared.map((h) => (
                    <option value={h} key={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </label>
              <Button
                size="lg"
                disabled={!key || busy}
                onClick={() => run(sources, key)}
              >
                Compare files <ArrowRight />
              </Button>
            </div>
          </Card>
        )}
        <div
          role="status"
          tabIndex={-1}
          ref={status}
          className={result ? "sr-only" : "feedback"}
        >
          {busy
            ? "Reading reports…"
            : result
              ? result.warnings.length +
                " ID warnings, " +
                result.totals.modified +
                " modified"
              : reply.shared.length
                ? "Choose the shared column that identifies each record."
                : ""}
        </div>
        {reply.error && (
          <Alert variant="destructive">
            <TriangleAlert />
            <AlertDescription>{reply.error}</AlertDescription>
          </Alert>
        )}
        {result ? (
          <Results result={result} />
        ) : (
          <>
            <p className="limits">
              UTF-8 CSV · 5 MiB, 25,000 rows and 100 columns per file
            </p>
          </>
        )}
        <footer>
          <LockKeyhole size={14} /> <Notices /> Refresh to clear.
        </footer>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
