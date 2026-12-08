import * as path from "path";
import { parseObsidianVersions } from "wdio-obsidian-service";
import { env } from "process";

// wdio-obsidian-service downloads sandboxed Obsidian builds here.
const cacheDir = path.resolve(".obsidian-cache");

// Apple's xattr must win over a Python one on the PATH (see obsidian-voice).
if (process.platform === "darwin") env.PATH = `/usr/bin:${env.PATH ?? ""}`;

// App and installer versions must match so no Insiders login is needed.
const versions = await parseObsidianVersions(env.OBSIDIAN_VERSIONS ?? "latest/latest", {
  cacheDir,
});

export const config: WebdriverIO.Config = {
  runner: "local",
  framework: "mocha",
  specs: ["./test/specs/**/*.e2e.ts"],
  exclude: ["./test/specs/user-guide.e2e.ts"],
  maxInstances: 1,
  capabilities: versions.map<WebdriverIO.Capabilities>(([appVersion, installerVersion]) => ({
    browserName: "obsidian",
    "wdio:obsidianOptions": {
      appVersion,
      installerVersion,
      plugins: ["."],
      vault: "test/vaults/sample",
    },
    "goog:chromeOptions": { args: ["--window-size=1280,860"] },
  })),
  services: ["obsidian"],
  reporters: ["obsidian"],
  mochaOpts: { ui: "bdd", timeout: 120 * 1000 },
  waitforInterval: 250,
  waitforTimeout: 8 * 1000,
  logLevel: "warn",
  cacheDir,
  injectGlobals: true,
};
