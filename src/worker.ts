import {
  parseReport,
  compareReports,
  MAX_BYTES,
  type Delimiter,
  type Report,
  type Result,
} from "./compare";
export type Source = { file: File; delimiter?: Delimiter; sample?: boolean };
export type Reply = {
  previews: (Report | null)[];
  shared: string[];
  result?: Result;
  error?: string;
};
self.onmessage = async ({
  data,
}: {
  data: { sources: (Source | null)[]; key: string };
}) => {
  const reply: Reply = { previews: [], shared: [] };
  try {
    const reports = await Promise.all(
      data.sources.map(async (source) => {
        if (!source) return null;
        const { file, delimiter } = source;
        if (file.size > MAX_BYTES) throw Error(file.name + " exceeds 5 MiB");
        return parseReport(
          new Uint8Array(await file.arrayBuffer()),
          file.name,
          delimiter,
        );
      }),
    );
    reply.previews = reports.map(
      (report) => report && { ...report, rows: report.rows.slice(0, 5) },
    );
    const [left, right] = reports;
    if (left && right) {
      reply.shared = left.headers.filter((h) => right.headers.includes(h));
      if (!reply.shared.length)
        throw Error("No shared headers. Check spelling, case and delimiters.");
      if (data.key) reply.result = compareReports(left, right, data.key);
    }
  } catch (error) {
    reply.error =
      error instanceof Error ? error.message : "Unable to read file";
  }
  self.postMessage(reply);
};
