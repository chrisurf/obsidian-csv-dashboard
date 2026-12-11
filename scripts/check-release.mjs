// Checks the files Obsidian's community directory reads before a release:
// manifest.json, versions.json, package.json, README.md and LICENSE.
// The rules follow docs.obsidian.md (Reference → Manifest, Submit your
// plugin) and the validate-manifest rule of eslint-plugin-obsidianmd, which
// the automated review uses. Run with `npm run check:release`.
import { existsSync, readFileSync } from "fs";

const errors = [];
const fail = (msg) => errors.push(msg);
const read = (file) => JSON.parse(readFileSync(file, "utf8"));

const manifest = read("manifest.json");
const pkg = read("package.json");
const versions = read("versions.json");
const FORBIDDEN = /obsidian|plugin/i;
const SEMVER = /^\d+\.\d+\.\d+$/;

const required = {
  id: "string",
  name: "string",
  version: "string",
  minAppVersion: "string",
  description: "string",
  author: "string",
  isDesktopOnly: "boolean",
};
const optional = { authorUrl: "string", fundingUrl: "string|object", helpUrl: "string" };
for (const [key, type] of Object.entries(required)) {
  if (typeof manifest[key] !== type) fail(`manifest.json: "${key}" must be a ${type}`);
}
for (const key of Object.keys(manifest)) {
  if (!(key in required) && !(key in optional)) fail(`manifest.json: unknown key "${key}"`);
}

const { id, name, description, version, minAppVersion, fundingUrl } = manifest;
if (!/^[a-z]+(-[a-z]+)*$/.test(id ?? "")) fail(`id "${id}": only lowercase letters and hyphens`);
if (/obsidian/i.test(id ?? "") || /plugin$/i.test(id ?? ""))
  fail(`id "${id}": must not contain "obsidian" or end with "plugin"`);

if (!/^[A-Za-z0-9 ()+-]+$/.test(name ?? ""))
  fail(`name "${name}": Basic Latin only, no punctuation except - + ( )`);
if (FORBIDDEN.test(name ?? "") || /obsi-|-sidian/i.test(name ?? ""))
  fail(`name "${name}": must not contain "Obsidian" or "Plugin"`);

const d = description ?? "";
if (d.length < 10 || d.length > 250) fail(`description: 10 to 250 characters (has ${d.length})`);
if (!/^[A-Z]/.test(d)) fail("description: must start with a capital letter");
if (!d.endsWith(".")) fail("description: must end with a period");
if (!/^[A-Za-z0-9\s.,!?'"-]+$/.test(d))
  fail("description: letters, digits and . , ! ? ' \" - only (no emoji, colons or dashes)");
if (FORBIDDEN.test(d)) fail('description: must not contain "Obsidian" or "plugin"');

if (!SEMVER.test(version ?? "")) fail(`version "${version}": must be x.y.z`);
if (!SEMVER.test(minAppVersion ?? "")) fail(`minAppVersion "${minAppVersion}": must be x.y.z`);
if (pkg.version !== version)
  fail(`package.json version ${pkg.version} differs from manifest.json ${version}`);
// Before the release workflow bumps the version (pull requests: --before-bump),
// the manifest still names the last release, which keeps the minAppVersion it
// shipped with; the bump then maps the new version. After the bump they match.
const beforeBump = process.argv.includes("--before-bump");
if (versions[version] === undefined) fail(`versions.json: "${version}" is missing`);
else if (versions[version] !== minAppVersion && !beforeBump)
  fail(`versions.json: "${version}" must map to minAppVersion "${minAppVersion}"`);
// minAppVersion never goes down: users of a newer release would get an
// update their Obsidian may not run.
const newer = (a, b) => {
  const [x, y] = [a, b].map((v) => v.split(".").map(Number));
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
};
for (const [v, min] of Object.entries(versions)) {
  if (SEMVER.test(min) && SEMVER.test(minAppVersion ?? "") && newer(min, minAppVersion))
    fail(`minAppVersion ${minAppVersion} is lower than ${min}, which ${v} already required`);
}

if (fundingUrl !== undefined) {
  const urls = typeof fundingUrl === "string" ? [fundingUrl] : Object.values(fundingUrl);
  if (urls.length === 0 || urls.some((u) => typeof u !== "string" || !/^https:\/\//.test(u)))
    fail("fundingUrl: one or more https URLs");
}

for (const file of ["README.md", "LICENSE"]) {
  if (!existsSync(file)) fail(`${file} is missing`);
}
if (existsSync("LICENSE") && /Dynalist Inc\./.test(readFileSync("LICENSE", "utf8")))
  fail("LICENSE: replace the sample plugin's copyright holder");

if (errors.length) {
  console.error("Release check failed:\n- " + errors.join("\n- "));
  process.exit(1);
}
console.log(`Release check passed: ${id} ${version} (Obsidian ${minAppVersion}+).`);
