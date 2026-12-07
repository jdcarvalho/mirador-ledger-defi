// E2E via tauri-driver (https://v2.tauri.app/develop/tests/webdriver/).
// Prerequisites: `cargo install tauri-driver`, a release build (`npm run tauri build -- --no-bundle`),
// and on Linux `WebKitWebDriver` (webkit2gtk-driver); on Windows `msedgedriver` matching WebView2.
// Each run uses an isolated data dir (PORTFOLIO_DATA_DIR, honored by the backend) so tests start empty.
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const exe = process.platform === "win32" ? "portfolio-crypto.exe" : "portfolio-crypto";
const application = resolve(__dirname, "..", "..", "target", "release", exe);
const dataDir = mkdtempSync(join(tmpdir(), "portfolio-e2e-"));
export const fixturesDir = resolve(__dirname, "fixtures");

let driver: ChildProcess | undefined;

export const config: WebdriverIO.Config = {
  runner: "local",
  hostname: "127.0.0.1",
  port: 4444,
  specs: ["./specs/**/*.e2e.ts"],
  maxInstances: 1,
  capabilities: [
    {
      maxInstances: 1,
      // @ts-expect-error tauri-driver specific capability
      "tauri:options": { application },
    },
  ],
  logLevel: "warn",
  framework: "mocha",
  reporters: ["spec"],
  mochaOpts: { ui: "bdd", timeout: 60_000 },
  beforeSession: () => {
    const bin = join(process.env.HOME ?? process.env.USERPROFILE ?? "", ".cargo", "bin", "tauri-driver");
    // The app inherits this environment from tauri-driver.
    driver = spawn(bin, [], {
      stdio: [null, process.stdout, process.stderr],
      env: { ...process.env, PORTFOLIO_DATA_DIR: dataDir },
    });
  },
  afterSession: () => {
    driver?.kill();
  },
};
