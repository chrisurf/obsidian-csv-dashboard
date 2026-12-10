import { hasInlineMarkdown } from "../src/schema/format";

describe("Unit: Markdown in text fields", () => {
  test.each([
    "[[Welcome]]",
    "See [[Mia's Kitchen/Dashboard|the dashboard]] first",
    "[[Brands#Contacts]]",
    "![[logo.png]]",
    "[Recipe](https://example.com/recipe)",
    "Details on https://example.com",
    "**Important** call",
    "_soon_",
    "*maybe*",
    "==check==",
    "`code`",
    "Tagged #follow-up",
  ])("renders %s", (v) => expect(hasInlineMarkdown(v)).toBe(true));

  test.each([
    "Name",
    "Garden Road 131",
    "Price: 3 * 4 = 12",
    "snake_case_name",
    "Room #4",
    "[draft]",
    "a [b] c",
    "email@example.com",
    "",
  ])("leaves %s as plain text", (v) => expect(hasInlineMarkdown(v)).toBe(false));
});
