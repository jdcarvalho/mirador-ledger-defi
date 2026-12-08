#!/usr/bin/env node
// Prints the GitHub release text for a tag: the version's CHANGELOG section plus install notes.
//   node scripts/release-notes.mjs v1.2.3
// Fails when the tag does not match the version in Cargo.toml or the CHANGELOG has no section for
// it, so a release is never published from the wrong ref or without notes.
import { readFileSync } from "node:fs";

const tag = process.argv[2] ?? "";
const version = tag.replace(/^v/, "");
if (!/^\d+\.\d+\.\d+$/.test(version)) {
  console.error(`invalid tag: "${tag}" (expected vX.Y.Z; run the workflow from the tag)`);
  process.exit(1);
}

const cargo = readFileSync("Cargo.toml", "utf8").match(
  /\[workspace\.package\][^[]*?version = "([^"]+)"/,
);
if (cargo?.[1] !== version) {
  console.error(`tag ${tag} does not match the Cargo.toml version (${cargo?.[1]})`);
  process.exit(1);
}

const log = readFileSync("CHANGELOG.md", "utf8");
const start = log.indexOf(`## [${version}]`);
if (start < 0) {
  console.error(`CHANGELOG.md has no ## [${version}] section`);
  process.exit(1);
}
const rest = log.slice(start);
const next = rest.indexOf("\n## [", 1);
const section = (next < 0 ? rest : rest.slice(0, next))
  .split("\n")
  .slice(1) // drop the "## [x.y.z] — date" heading: the release already has a title
  .join("\n")
  .trim();

const signedMac = Boolean(process.env.MAC_SIGNED);
const signedWin = Boolean(process.env.WIN_SIGNED);

const install = [
  "### Downloads",
  "",
  "| System | File |",
  "| --- | --- |",
  "| macOS 12+ (Intel and Apple Silicon) | `Urutau_" + version + "_universal.dmg` |",
  "| Windows 10/11 | `Urutau_" + version + "_x64-setup.exe` (or the `.msi`) |",
  "| Linux | `Urutau_" + version + "_amd64.AppImage` or `.deb` (Debian/Ubuntu) |",
  "",
  "Download page with every version: https://urutau.xyz/",
];
if (!signedMac) {
  install.push(
    "",
    "**macOS:** this build is not notarized by Apple. On first launch, if macOS blocks it, open " +
      "System Settings › Privacy & Security and click **Open Anyway**.",
  );
}
if (!signedWin) {
  install.push(
    "",
    "**Windows:** the installer is not signed. If SmartScreen warns you, click " +
      "**More info › Run anyway**.",
  );
}

install.push(
  "",
  "Code signing policy: https://github.com/jdcarvalho/urutau-ledger-defi/blob/main/CODE_SIGNING_POLICY.md",
);

process.stdout.write(`${section}\n\n${install.join("\n")}\n`);
