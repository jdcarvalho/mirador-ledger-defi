#!/usr/bin/env node
// Prints the GitHub release text for a tag: the version's CHANGELOG section plus install notes.
//   node scripts/release-notes.mjs v1.2.3
// Fails when the tag does not match the version in Cargo.toml or the CHANGELOG has no section for
// it, so a release is never published from the wrong ref or without notes.
import { readFileSync } from "node:fs";

const tag = process.argv[2] ?? "";
const version = tag.replace(/^v/, "");
if (!/^\d+\.\d+\.\d+$/.test(version)) {
  console.error(`tag inválida: "${tag}" (esperado vX.Y.Z; rode o workflow a partir da tag)`);
  process.exit(1);
}

const cargo = readFileSync("Cargo.toml", "utf8").match(
  /\[workspace\.package\][^[]*?version = "([^"]+)"/,
);
if (cargo?.[1] !== version) {
  console.error(`a tag ${tag} não bate com a versão do Cargo.toml (${cargo?.[1]})`);
  process.exit(1);
}

const log = readFileSync("CHANGELOG.md", "utf8");
const start = log.indexOf(`## [${version}]`);
if (start < 0) {
  console.error(`CHANGELOG.md não tem a seção ## [${version}]`);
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
  "| Sistema | Arquivo |",
  "| --- | --- |",
  "| macOS 12+ (Intel e Apple Silicon) | `Mirador_" + version + "_universal.dmg` |",
  "| Windows 10/11 | `Mirador_" + version + "_x64-setup.exe` (ou o `.msi`) |",
  "| Linux | `Mirador_" + version + "_amd64.AppImage` ou `.deb` (Debian/Ubuntu) |",
  "",
  "Página de download com todas as versões: https://jdcarvalho.github.io/mirador-ledger-defi/",
];
if (!signedMac) {
  install.push(
    "",
    "**macOS:** este build não é notarizado pela Apple. Na primeira abertura, se o macOS bloquear, " +
      "vá em Ajustes do Sistema › Privacidade e Segurança e clique em **Abrir Mesmo Assim**.",
  );
}
if (!signedWin) {
  install.push(
    "",
    "**Windows:** o instalador não é assinado. Se o SmartScreen avisar, clique em " +
      "**Mais informações › Executar assim mesmo**.",
  );
}

process.stdout.write(`${section}\n\n${install.join("\n")}\n`);
