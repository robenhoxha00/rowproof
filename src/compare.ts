import Papa from "papaparse";

export const MAX_BYTES = 5 * 1024 ** 2;
export type Delimiter = "," | ";" | "\t";
type Row = { record: number; values: string[] };
export type Report = {
  name: string;
  headers: string[];
  rows: Row[];
  delimiter: Delimiter;
};

// Inspect the header only. A malformed data row must never change the delimiter.
function detect(text: string): Delimiter {
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') quoted = !quoted;
    if (quoted) continue;
    if (c === "," || c === ";" || c === "\t") return c;
    if (c === "\n" || c === "\r") break;
  }
  return ",";
}

export function parseReport(
  bytes: Uint8Array,
  name: string,
  separator?: Delimiter,
): Report {
  if (bytes.length > MAX_BYTES) throw Error(name + " exceeds 5 MiB");
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw Error(name + " requires valid UTF-8");
  }
  const delimiter = separator ?? detect(text.replace(/^[\r\n]+/, ""));
  const rows: Row[] = [];
  let headers: string[] = [];
  let record = 1;
  let cursor = 0;
  const fail = (message: string): never => {
    throw Error(name + " · record " + record + " · " + message);
  };
  // Papa accepts bare quotes in unquoted fields. Enforce the stricter CSV dialect.
  let quoted = false;
  let fieldStart = true;
  let closed = false;
  let width = 1;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') i++;
        else {
          quoted = false;
          closed = true;
        }
      }
      continue;
    }
    if (c === delimiter || c === "\r" || c === "\n") {
      if (c === delimiter) {
        if (++width > 100) fail("Limit is 100 columns");
      } else {
        if (c === "\r" && text[i + 1] === "\n") i++;
        record++;
        width = 1;
      }
      fieldStart = true;
      closed = false;
    } else {
      if (closed || (c === '"' && !fieldStart)) fail("Malformed quotes");
      quoted = c === '"';
      fieldStart = false;
    }
  }
  if (quoted) fail("Unclosed quote");
  record = 1;
  Papa.parse<string[]>(text, {
    delimiter,
    dynamicTyping: false,
    skipEmptyLines: false,
    step({ data, errors, meta }) {
      const raw = text
        .slice(cursor, meta.cursor)
        .replace(/(?:\r\n|\r|\n)$/, "");
      cursor = meta.cursor;
      if (errors.length) fail(errors[0].message);
      if (raw) {
        if (!headers.length) {
          if (data.some((h) => !h.trim())) fail("Empty header");
          if (new Set(data).size !== data.length) fail("Duplicate header");
          headers = data;
        } else {
          if (data.length !== headers.length)
            fail("Expected " + headers.length + " columns");
          if (rows.length >= 25000) fail("Limit is 25,000 data rows");
          rows.push({ record, values: data });
        }
      }
      record++;
    },
  });
  if (!headers.length) fail("Missing header");
  return { name, delimiter, headers, rows };
}

function index(report: Report, key: string) {
  const column = report.headers.indexOf(key);
  if (column < 0) throw Error(report.name + " · missing key column " + key);
  const result = new Map<string, Row>();
  for (const row of report.rows) {
    const id = row.values[column];
    if (!id.trim())
      throw Error(report.name + " · record " + row.record + " · blank key");
    const previous = result.get(id);
    if (previous)
      throw Error(
        report.name +
          " · records " +
          previous.record +
          " and " +
          row.record +
          " · duplicate key " +
          id,
      );
    result.set(id, row);
  }
  return result;
}
export type Status = "added" | "removed" | "modified" | "unchanged";
export type Difference = {
  id: string;
  status: Status;
  before?: Row;
  after?: Row;
  changes: { column: string; before: string; after: string }[];
};
export function compareReports(left: Report, right: Report, key: string) {
  const yesterday = index(left, key);
  const today = index(right, key);
  const schema = {
    added: right.headers.filter((h) => !left.headers.includes(h)),
    removed: left.headers.filter((h) => !right.headers.includes(h)),
    compared: left.headers.filter(
      (h) => h !== key && right.headers.includes(h),
    ),
  };
  const fields = schema.compared.map((column) => ({
    column,
    a: left.headers.indexOf(column),
    b: right.headers.indexOf(column),
  }));
  const totals = {
    yesterday: yesterday.size,
    today: today.size,
    added: 0,
    removed: 0,
    modified: 0,
    unchanged: 0,
  };
  const records: Difference[] = [];
  const groups = new Map<string, { yesterday: string[]; today: string[] }>();
  for (const id of new Set([...yesterday.keys(), ...today.keys()])) {
    const before = yesterday.get(id);
    const after = today.get(id);
    const changes: Difference["changes"] = [];
    if (before && after) {
      for (const { column, a, b } of fields) {
        if (before.values[a] !== after.values[b])
          changes.push({
            column,
            before: before.values[a],
            after: after.values[b],
          });
      }
    } else if (/^[0-9]+$/.test(id)) {
      const digits = id.replace(/^0+(?=\d)/, "");
      const group = groups.get(digits) ?? { yesterday: [], today: [] };
      if (before) group.yesterday.push(id);
      else group.today.push(id);
      groups.set(digits, group);
    }
    const status = !before
      ? "added"
      : !after
        ? "removed"
        : changes.length
          ? "modified"
          : "unchanged";
    totals[status]++;
    records.push({ id, before, after, status, changes });
  }
  const warnings = Array.from(groups)
    .filter(([, g]) => g.yesterday.length && g.today.length)
    .map(([normalizedId, g]) => ({
      normalizedId,
      ...g,
      ambiguous: g.yesterday.length + g.today.length > 2,
    }));
  return {
    schemaVersion: 1,
    key,
    totals,
    schema,
    headers: { yesterday: left.headers, today: right.headers },
    records,
    warnings,
  };
}
export type Result = ReturnType<typeof compareReports>;
