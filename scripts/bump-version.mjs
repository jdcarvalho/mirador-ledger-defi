#!/usr/bin/env node
// Bumps the app version everywhere it lives and prepares the CHANGELOG.
//   npm run version:bump -- patch|minor|major|X.Y.Z
// Source of truth: [workspace.package] version in Cargo.toml (Tauri reads it for the app).
import { readFileSync, writeFileSync } from "node:fs";
import { execSync } from "node:child_process";

const arg = process.argv[2];
if (!arg) {
  console.error("uso: npm run version:bump -- patch|minor|major|X.Y.Z");
  process.exit(1);
}
const cargo = readFileSync("Cargo.toml", "utf8");
const m = cargo.match(/\[workspace\.package\][^[]*?version = "(\d+)\.(\d+)\.(\d+)"/);
if (!m) throw new Error("versão não encontrada em Cargo.toml");
let [maj, min, pat] = m.slice(1).map(Number);
const current = `${maj}.${min}.${pat}`;
let next;
if (/^\d+\.\d+\.\d+$/.test(arg)) next = arg;
else if (arg === "major") next = `${maj + 1}.0.0`;
else if (arg === "minor") next = `${maj}.${min + 1}.0`;
else if (arg === "patch") next = `${maj}.${min}.${pat + 1}`;
else throw new Error(`argumento inválido: ${arg}`);

writeFileSync("Cargo.toml", cargo.replace(m[0], m[0].replace(`version = "${current}"`, `version = "${next}"`)));
for (const f of ["package.json", "ui/package.json"]) {
  const j = JSON.parse(readFileSync(f, "utf8"));
  j.version = next;
  writeFileSync(f, JSON.stringify(j, null, 2) + "\n");
}
// Refresh Cargo.lock entries of the workspace crates.
try {
  execSync("cargo update --workspace --offline", { stdio: "inherit" });
} catch {
  console.warn("aviso: não consegui rodar o cargo; o Cargo.lock será atualizado no próximo build");
}

const date = new Date().toISOString().slice(0, 10);
const log = readFileSync("CHANGELOG.md", "utf8");
if (!log.includes(`## [${next}]`)) {
  writeFileSync(
    "CHANGELOG.md",
    log.replace("## [Não lançado]", `## [Não lançado]\n\n## [${next}] — ${date}`),
  );
}
console.log(`${current} → ${next}`);
console.log(`Próximos passos: revise o CHANGELOG.md, depois\n  git commit -am "release: v${next}" && git tag v${next} && git push --follow-tags`);
