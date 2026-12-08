import { readFileSync } from "fs";
import { join } from "path";
import { Database } from "../src/data/database";
import {
  aggregate,
  filterRows,
  findField,
  formatResult,
  goalNumber,
  groupBy,
  parseValueExpr,
  topRecords,
  WidgetError,
} from "../src/dashboard/aggregate";
import { parseDashboard, splitRow, stripFrontmatter, WidgetBlock } from "../src/dashboard/parse";
import { buildDashboardMarkdown, guessIcon } from "../src/dashboard/template";

const ctx = { locale: "en-US", currency: "EUR", dateDisplay: "YYYY-MM-DD" };
const DIR = join(__dirname, "fixtures/crm");
const load = (name: string) =>
  Database.parse(readFileSync(join(DIR, name), "utf8"), { currency: "EUR", siblings: [] });

const customers = load("Customers.csv");
const orders = load("Orders.csv");
const products = load("Products.csv");
const support = load("Support.csv");
const today = { year: 2024, month: 12, day: 1, hour: 0, minute: 0, second: 0 };

describe("Unit: dashboard parser", () => {
  const NOTE = [
    "---",
    "csv-dashboard: true",
    "tags: [crm]",
    "---",
    "# Sample CRM",
    "",
    "Some intro text.",
    "",
    "| Database | File | Open as | Icon |",
    "| --- | --- | --- | --- |",
    "| Customers | [[Customers.csv]] | card | users |",
    "| Products | [[Products.csv\\|Catalogue]] | Table | `package` |",
    "| Tickets | [[Support]] | form | |",
    "",
    "## Overview",
    "",
    "> [!metric] Customers",
    "> - source: [[Customers.csv]]",
    "> - value: count",
    "> - where: Status = Customer",
    "",
    "> [!chart]- Tickets by status",
    "> - source: [[Support.csv]]",
    "> - type: donut",
    "> - group: Status",
    "> [!note] Just a note",
    "> with some text",
    "",
    "> [!gauge] Not a widget",
    "> - source: [[Orders.csv]]",
    "",
    "```",
    "> [!metric] In a code block",
    "> - source: [[Orders.csv]]",
    "```",
    "Closing words.",
  ].join("\n");

  it("removes the frontmatter", () => {
    expect(stripFrontmatter(NOTE).startsWith("# Sample CRM")).toBe(true);
    expect(stripFrontmatter("no frontmatter")).toBe("no frontmatter");
    expect(stripFrontmatter("---\n---\nbody")).toBe("body");
  });

  it("splits table rows, keeping escaped pipes", () => {
    expect(splitRow("| a | [[b\\|c]] | d |")).toEqual(["a", "[[b|c]]", "d"]);
  });

  const blocks = parseDashboard(stripFrontmatter(NOTE));

  it("finds the blocks in order", () => {
    expect(blocks.map((b) => b.kind)).toEqual([
      "markdown",
      "databases",
      "markdown",
      "widget",
      "widget",
      "markdown",
      "widget",
      "markdown",
    ]);
    expect(blocks[0]).toEqual({ kind: "markdown", text: "# Sample CRM\n\nSome intro text." });
  });

  it("reads the databases table", () => {
    expect(blocks[1]).toEqual({
      kind: "databases",
      rows: [
        { name: "Customers", target: "Customers.csv", openAs: "card", icon: "users" },
        { name: "Products", target: "Products.csv", openAs: "table", icon: "package" },
        { name: "Tickets", target: "Support", openAs: "form" },
      ],
    });
  });

  it("reads widgets with their settings", () => {
    expect(blocks[3]).toEqual({
      kind: "widget",
      type: "metric",
      title: "Customers",
      props: { source: "[[Customers.csv]]", value: "count", where: "Status = Customer" },
    });
    const chart = blocks[4] as WidgetBlock;
    expect(chart.type).toBe("chart");
    expect(chart.title).toBe("Tickets by status");
    expect(chart.props.group).toBe("Status");
  });

  it("keeps ordinary callouts and code blocks as Markdown", () => {
    expect((blocks[5] as { text: string }).text).toContain("[!note] Just a note");
    expect((blocks[7] as { text: string }).text).toContain("[!metric] In a code block");
    expect((blocks[7] as { text: string }).text).toContain("Closing words.");
  });

  it("turns callouts with settings but an unknown type into an error widget", () => {
    const w = blocks[6] as WidgetBlock;
    expect(w.type).toBe("gauge");
    expect(w.error).toMatch(/Unknown widget type/);
  });

  it("leaves tables without CSV links alone", () => {
    const b = parseDashboard("| A | B |\n|---|---|\n| 1 | 2 |\n");
    expect(b).toEqual([{ kind: "markdown", text: "| A | B |\n|---|---|\n| 1 | 2 |" }]);
  });

  it("is lenient with tables without known headers", () => {
    const b = parseDashboard(
      "| What | Where |\n|---|---|\n| x | [[Orders.csv]] |\n| [[Data/Products.csv]] | |\n",
    );
    expect(b).toEqual([
      {
        kind: "databases",
        rows: [
          { name: "Orders", target: "Orders.csv" },
          { name: "Products", target: "Data/Products.csv" },
        ],
      },
    ]);
  });

  it("uses the link alias or file name when there is no name column", () => {
    const b = parseDashboard("| Source | View |\n|---|---|\n| [[Orders.csv\\|Sales]] | cards |\n");
    expect(b[0]).toEqual({
      kind: "databases",
      rows: [{ name: "Sales", target: "Orders.csv", openAs: "card" }],
    });
  });

  it("accepts settings without list markers", () => {
    const b = parseDashboard("> [!progress] Done\n> value: count\n> Goal: 10\n");
    expect(b[0]).toMatchObject({
      kind: "widget",
      type: "progress",
      props: { value: "count", goal: "10" },
    });
  });
});

describe("Unit: dashboard aggregation", () => {
  it("matches fields case-insensitively by key and label", () => {
    expect(findField(customers, "annual REVENUE")).toBe("Annual revenue");
    customers.field("Industry")!.label = "Branche";
    expect(findField(customers, "branche")).toBe("Industry");
    expect(findField(customers, "nope")).toBeNull();
  });

  it("parses value expressions", () => {
    expect(parseValueExpr("count")).toEqual({ op: "count", field: undefined, where: undefined });
    expect(parseValueExpr(" SUM( Amount ) ")).toEqual({
      op: "sum",
      field: "Amount",
      where: undefined,
    });
    expect(parseValueExpr("count where Status = Open")).toEqual({
      op: "count",
      where: "Status = Open",
    });
    expect(parseValueExpr(undefined).op).toBe("count");
    expect(() => parseValueExpr("median(Amount)")).toThrow(WidgetError);
    expect(() => parseValueExpr("sum")).toThrow(/needs a field/);
  });

  it("counts records, with and without a filter", () => {
    expect(aggregate(customers, "count")).toMatchObject({
      value: 10,
      matched: 10,
      total: 10,
      filtered: false,
    });
    const r = aggregate(customers, "count", "Status = customer");
    expect(r.value).toBe(customers.column("Status").filter((s) => s === "Customer").length);
    expect(r.filtered).toBe(true);
  });

  it("sums currency fields and keeps the field for formatting", () => {
    const r = aggregate(orders, "sum(Amount)");
    const expected = orders.column("Amount").reduce((s, v) => s + Number(v), 0);
    expect(r.value).toBeCloseTo(expected);
    expect(r.field?.type).toBe("currency");
    expect(formatResult(r, ctx)).toBe(
      new Intl.NumberFormat("en-US", { style: "currency", currency: "EUR" }).format(expected),
    );
  });

  it("computes avg, min, max and unique", () => {
    expect(aggregate(products, "avg(Price)").value).toBeCloseTo(
      (19 + 79 + 499 + 1200 + 2500 + 349) / 6,
    );
    expect(aggregate(products, "min(Price)").value).toBe(19);
    expect(aggregate(products, "max(price)", "Active = yes").value).toBe(2500);
    expect(aggregate(products, "unique(Category)").value).toBe(3);
    expect(aggregate(support, "unique(Closed)").value).toBe(4);
  });

  it("returns the record value for min/max of dates", () => {
    const r = aggregate(orders, "max(Order date)");
    expect(r.raw).toBe("2024-12-01");
    expect(formatResult(r, ctx)).toBe("2024-12-01");
  });

  it("reports unknown fields", () => {
    expect(() => aggregate(orders, "sum(Total)")).toThrow("Unknown field “Total”");
    expect(() => aggregate(orders, "count", "Colour = red")).toThrow(/Unknown field/);
    expect(() => aggregate(orders, "count", "Amount ~ 3")).toThrow(/Cannot read the filter/);
  });

  it("filters with every operator", () => {
    const n = (where: string) => filterRows(support, where, { today }).length;
    expect(n("Status = Open")).toBe(4);
    expect(n("Status != Closed")).toBe(6);
    expect(n("Status = Open and Priority = High")).toBe(2);
    expect(n("Subject contains plan")).toBe(1);
    expect(n("Subject not contains plan")).toBe(9);
    expect(n("Closed is empty")).toBe(6);
    expect(n("Closed is not empty")).toBe(4);
    expect(n("Opened >= 2024-11-01")).toBe(5);
    expect(n("Opened < 2024-09-01")).toBe(2);
    expect(n("Opened >= today")).toBe(2);
    expect(n("Opened >= today - 30")).toBe(5);
    expect(n("Opened <= 2024-10-11 and Opened >= '2024-10-04'")).toBe(2);
  });

  it("compares numbers and booleans by the field type", () => {
    expect(filterRows(orders, "Amount > 999").length).toBe(4);
    expect(filterRows(orders, "Amount >= 1200").length).toBe(4);
    expect(filterRows(orders, "Amount <= 79").length).toBe(3);
    expect(filterRows(orders, "Paid = no").length).toBe(3);
    expect(filterRows(orders, "Paid = true").length).toBe(9);
    expect(filterRows(products, "In stock = 0").length).toBe(1);
  });

  it("splits multiple choices for filters and groups", () => {
    const db = Database.parse("id,Name,Tags\n1,A,red; blue\n2,B,blue\n3,C,\n");
    db.field("Tags")!.type = "multiselect";
    expect(filterRows(db, "Tags = blue").length).toBe(2);
    const g = groupBy(db, { group: "Tags" }, ctx);
    expect(g.groups.map((x) => [x.label, x.value])).toEqual([
      ["blue", 2],
      ["red", 1],
      ["None", 1],
    ]);
  });

  it("groups for charts, sorted and limited", () => {
    const g = groupBy(support, { group: "status" }, ctx);
    expect(g.groups.map((x) => [x.label, x.value])).toEqual([
      ["Closed", 4],
      ["Open", 4],
      ["In progress", 2],
    ]);
    expect(g.total).toBe(10);
    const limited = groupBy(support, { group: "Status", limit: 2 }, ctx);
    expect(limited.groups).toHaveLength(2);
    expect(limited.hidden).toBe(1);
  });

  it("sums per group", () => {
    const g = groupBy(orders, { group: "Paid", value: "sum(Amount)" }, ctx);
    expect(g.groups.map((x) => [x.label, x.value])).toEqual([
      ["Yes", 499 + 237 + 2500 + 38 + 395 + 2400 + 998 + 499 + 76],
      ["No", 1200 + 1200 + 79],
    ]);
    expect(g.valueField?.type).toBe("currency");
    expect(() => groupBy(orders, { group: "" }, ctx)).toThrow(/group/);
  });

  it("lists the top records", () => {
    const l = topRecords(orders, { sort: "Order date desc", limit: 3 });
    expect(l.rows.map((r) => orders.idOf(r))).toEqual(["1012", "1011", "1010"]);
    expect(l.columns).toEqual([]); // the date is the title
    const asc = topRecords(products, { sort: "price", show: "Category, price" });
    expect(asc.rows.map((r) => products.get(r, "Product"))[0]).toBe("Starter plan");
    expect(asc.rows).toHaveLength(5);
    expect(asc.columns).toEqual(["Category", "Price"]);
    const closed = topRecords(support, { sort: "Closed desc", limit: 10 });
    // Empty dates go last.
    expect(closed.rows.slice(0, 4).map((r) => support.idOf(r))).toEqual(["9", "5", "2", "1"]);
    expect(() => topRecords(orders, { show: "Nope" })).toThrow(/Unknown field/);
  });

  it("reads numeric goals", () => {
    expect(goalNumber("100")).toBe(100);
    expect(goalNumber("12.5")).toBe(12.5);
    expect(goalNumber("count")).toBeNull();
    expect(goalNumber(undefined)).toBeNull();
  });
});

describe("Unit: dashboard template", () => {
  it("writes a note that parses back into the same dashboard", () => {
    const md = buildDashboardMarkdown("Sample CRM", [
      { link: "Customers.csv", name: "Customers", openAs: "card", icon: "users", db: customers },
      { link: "Orders.csv", name: "Orders", openAs: "table", icon: "shopping-cart", db: orders },
      { link: "Support.csv", name: "Support", openAs: "form", icon: "life-buoy", db: support },
    ]);
    expect(md.startsWith("---\ncsv-dashboard: true\n---\n\n# Sample CRM\n")).toBe(true);
    const blocks = parseDashboard(stripFrontmatter(md));
    const dbs = blocks.find((b) => b.kind === "databases");
    expect(dbs).toEqual({
      kind: "databases",
      rows: [
        { name: "Customers", target: "Customers.csv", openAs: "card", icon: "users" },
        { name: "Orders", target: "Orders.csv", openAs: "table", icon: "shopping-cart" },
        { name: "Support", target: "Support.csv", openAs: "form", icon: "life-buoy" },
      ],
    });
    const widgets = blocks.filter((b): b is WidgetBlock => b.kind === "widget");
    expect(widgets.map((w) => w.type)).toEqual([
      "metric",
      "metric",
      "metric",
      "chart",
      "chart",
      "list",
    ]);
    expect(widgets[3].props).toEqual({
      source: "[[Customers.csv]]",
      type: "donut",
      group: "Status",
    });
    expect(widgets[5].props).toEqual({
      source: "[[Customers.csv]]",
      sort: "Customer since desc",
      limit: "5",
    });
  });

  it("guesses icons from names", () => {
    expect(guessIcon("Customers")).toBe("users");
    expect(guessIcon("Support tickets")).toBe("life-buoy");
    expect(guessIcon("Brands")).toBe("store");
    expect(guessIcon("Collaborations")).toBe("handshake");
    expect(guessIcon("Messages")).toBe("mail");
    expect(guessIcon("Misc")).toBe("table-2");
  });
});
