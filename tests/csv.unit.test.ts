import { detectDelimiter, parseCsv, serializeCsv } from "../src/csv/csv";

describe("Unit: csv", () => {
  it("parses quoted cells with delimiters, quotes and line breaks", () => {
    const text = 'Name,Note\n"Doe, Jane","She said ""hi""\nand left"\nBob,plain\n';
    const { rows, format } = parseCsv(text);
    expect(rows).toEqual([
      ["Name", "Note"],
      ["Doe, Jane", 'She said "hi"\nand left'],
      ["Bob", "plain"],
    ]);
    expect(format).toEqual({ delimiter: ",", newline: "\n", bom: false, trailingNewline: true });
  });

  it("detects semicolons and tabs", () => {
    expect(detectDelimiter("a;b;c\n1;2,5;3\n")).toBe(";");
    expect(detectDelimiter("a\tb\n1\t2\n")).toBe("\t");
    expect(detectDelimiter("a,b\n1,2\n")).toBe(",");
  });

  it("round-trips the format: BOM, CRLF, no trailing newline", () => {
    const text = '\ufeffa;b\r\n1;"x;y"';
    const parsed = parseCsv(text);
    expect(parsed.format).toEqual({
      delimiter: ";",
      newline: "\r\n",
      bom: true,
      trailingNewline: false,
    });
    expect(serializeCsv(parsed.rows, parsed.format)).toBe(text);
  });

  it("keeps empty cells and empty last cells", () => {
    expect(parseCsv("a,b,c\n1,,\n").rows).toEqual([
      ["a", "b", "c"],
      ["1", "", ""],
    ]);
  });
});
