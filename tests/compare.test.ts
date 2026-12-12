import { describe, expect, it } from "vitest";
import { compareReports, MAX_BYTES, parseReport } from "../src/compare";
import yesterday from "../fixtures/yesterday.csv?raw";
import today from "../fixtures/today.csv?raw";

const encode = (text: string) => new TextEncoder().encode(text);
const parse = (
  text: string,
  name = "report.csv",
  delimiter?: "," | ";" | "\t",
) => parseReport(encode(text), name, delimiter);
const compare = (left: string, right: string) =>
  compareReports(parse(left, "yesterday.csv"), parse(right, "today.csv"), "id");

describe("exact CSV report comparison", () => {
  it("preserves record references across leading empty lines", () => {
    expect(parse("\n\nid;value\n1;x").rows[0].record).toBe(4);
  });
  it("keeps exact names and values including whitespace and object-like keys", () => {
    const result = compare("id,__proto__\n a,x\nA,y", "id,__proto__\na,x\nA,Y");
    expect(result.totals).toMatchObject({ added: 1, removed: 1, modified: 1 });
    expect(result.records[1].changes[0].column).toBe("__proto__");
  });
  it("reconciles both sides and preserves the possible lost zeros as a warning", () => {
    const result = compare(yesterday, today);
    expect(result.totals).toEqual({
      yesterday: 4,
      today: 4,
      added: 2,
      removed: 2,
      modified: 1,
      unchanged: 1,
    });
    expect(
      result.records
        .filter((row) => row.status === "added")
        .map((row) => row.id),
    ).toEqual(["123", "E4"]);
    expect(
      result.records
        .filter((row) => row.status === "removed")
        .map((row) => row.id),
    ).toEqual(["00123", "D9"]);
    expect(result.records.find((row) => row.id === "B7")?.changes).toEqual([
      { column: "status", before: "Open", after: "Paid" },
    ]);
    expect(result.warnings).toEqual([
      {
        normalizedId: "123",
        yesterday: ["00123"],
        today: ["123"],
        ambiguous: false,
      },
    ]);
    const { added, removed, modified, unchanged } = result.totals;
    expect(removed + modified + unchanged).toBe(4);
    expect(added + modified + unchanged).toBe(4);
  });

  it("groups ambiguous and all-zero IDs and preserves adjacent large integers", () => {
    const result = compare(
      "id\n007\n07\n00\n9007199254740992",
      "id\n7\n0\n9007199254740993",
    );
    expect(result.warnings).toEqual([
      {
        normalizedId: "7",
        yesterday: ["007", "07"],
        today: ["7"],
        ambiguous: true,
      },
      { normalizedId: "0", yesterday: ["00"], today: ["0"], ambiguous: false },
    ]);
    expect(result.totals).toMatchObject({ added: 3, removed: 4, unchanged: 0 });
  });

  it("ignores row and column order and reports schema changes independently", () => {
    expect(compare("id,x\n1,a\n2,b", "x,id\nb,2\na,1").totals.unchanged).toBe(
      2,
    );
    expect(compare("id,x\n1,a", "id,y\n1,b").schema).toEqual({
      added: ["y"],
      removed: ["x"],
      compared: [],
    });
    expect(compare("id,x\n1,a", "id,x\n01,a").totals).toMatchObject({
      added: 1,
      removed: 1,
    });
  });

  it("preserves BOM, whitespace, leading zeros, commas, escaped quotes and embedded newlines", () => {
    const report = parse(
      '\uFEFFid;description\r\n\r\n001;" hello, ""Ana""\r\nagain "\r\n',
      "a.csv",
      ";",
    );
    expect(report.rows).toEqual([
      { record: 3, values: ["001", ' hello, "Ana"\r\nagain '] },
    ]);
    expect(parse("id\tvalue\n1\ta").delimiter).toBe("\t");
    expect(parse("id;value\n1;a").delimiter).toBe(";");
  });

  it.each([
    ["", /header/i],
    ["id, \n1,x", /empty header/i],
    ["id,id\n1,2", /duplicate header/i],
    ["id,x\n1", /record 2.*2 columns/i],
    ['id,x\n1,"open', /record 2.*quot/i],
    ['id,x\n1,op"en', /record 2.*quot/i],
    ['id,x\n1,"a" stray', /record 2.*quot/i],
    ['id,x\n""', /record 2.*2 columns/i],
  ])("rejects invalid CSV %j", (input, error) => {
    expect(() => parse(input)).toThrow(error);
  });

  it("rejects missing, blank and duplicate keys precisely", () => {
    expect(() => compare("ID\n1", "id\n1")).toThrow(/yesterday.csv.*key/i);
    expect(() => compare("id,x\n ,b", "id\n1")).toThrow(
      /yesterday.csv.*record 2.*blank/i,
    );
    expect(() => compare("id\n1\n1", "id\n1")).toThrow(
      /yesterday.csv.*records 2 and 3.*duplicate/i,
    );
  });

  it("enforces file, record and column limits and rejects invalid UTF-8", () => {
    expect(() => parseReport(new Uint8Array(MAX_BYTES + 1), "big.csv")).toThrow(
      /5 MiB/,
    );
    expect(() => parseReport(new Uint8Array([0xc3, 0x28]), "bad.csv")).toThrow(
      /UTF-8/,
    );
    expect(() => parse("id\n" + "1\n".repeat(25001))).toThrow(/25,000/);
    expect(() =>
      parse(Array.from({ length: 101 }, (_, i) => "c" + i).join(",")),
    ).toThrow(/100 columns/);
  });
});
