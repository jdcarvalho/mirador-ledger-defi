// Download page: lists every published GitHub release, grouped by operating system.
// Data comes straight from the public GitHub API, so a new release shows up without redeploying.
"use strict";

const REPO = "jdcarvalho/mirador-ledger-defi";
const API = `https://api.github.com/repos/${REPO}/releases?per_page=100`;
const RELEASES_URL = `https://github.com/${REPO}/releases`;
const CACHE_KEY = "mirador-releases";
const CACHE_MS = 10 * 60 * 1000;

// Static texts: Portuguese comes from the HTML itself (read once, before any change), English here.
const STATIC = { pt: {}, en: {
  source: "Source code",
  title: "Your crypto portfolio, on your computer",
  lead:
    "Average cost, Aave V3 positions with own capital, leverage and spending kept apart, a Bitcoin mission " +
    "and a cash target. No account, no server, no telemetry.",
  loading: "Fetching the latest version…",
  all: "All versions",
  osAll: "All",
  firstRun: "First launch",
  macNote:
    "If macOS blocks the app, open System Settings › Privacy & Security and click “Open Anyway”. Requires " +
    "macOS 12 or later; the same file works on Intel and Apple Silicon.",
  winNote:
    "If SmartScreen warns you, click “More info” and then “Run anyway”. Prefer the .exe installer; the .msi " +
    "is meant for managed installs.",
  linuxNote:
    "The AppImage runs on any distribution: make it executable (chmod +x) and open it. The .deb installs on " +
    "Debian, Ubuntu and derivatives.",
  license: "Free software under the AGPL-3.0-or-later license.",
  onGithub: "Releases on GitHub",
} };
for (const el of document.querySelectorAll("[data-i18n]")) STATIC.pt[el.dataset.i18n] = el.textContent.trim();

const META = {
  pt: {
    title: "Mirador Ledger & DeFi — Download",
    description:
      "Baixe o Mirador Ledger & DeFi para macOS, Windows e Linux. Portfólio de criptomoedas local, sem conta e sem servidor.",
    filters: "Sistema",
    lang: "Idioma",
  },
  en: {
    title: "Mirador Ledger & DeFi — Download",
    description:
      "Download Mirador Ledger & DeFi for macOS, Windows and Linux. A local crypto portfolio: no account, no server.",
    filters: "System",
    lang: "Language",
  },
};

const DYN = {
  pt: {
    download: "Baixar para",
    latestOf: (v, d) => `Versão ${v} · ${d}`,
    latest: "mais recente",
    prerelease: "pré-lançamento",
    otherOs: "Outros sistemas:",
    allOs: "Escolha o sistema:",
    notes: "Novidades desta versão",
    noFiles: "Sem arquivos para este sistema nesta versão.",
    none: "Nenhuma versão publicada ainda. Volte em breve.",
    error: "Não foi possível carregar a lista agora. Veja as versões direto no GitHub:",
    installer: "Instalador",
  },
  en: {
    download: "Download for",
    latestOf: (v, d) => `Version ${v} · ${d}`,
    latest: "latest",
    prerelease: "pre-release",
    otherOs: "Other systems:",
    allOs: "Choose your system:",
    notes: "What's new in this version (in Portuguese)",
    noFiles: "No files for this system in this version.",
    none: "No version published yet. Check back soon.",
    error: "Could not load the list right now. See the versions on GitHub:",
    installer: "installer",
  },
};

const LANG_KEY = "mirador-lang";
// Order: ?lang= in the link, the visitor's last choice, then the browser language.
function initialLang() {
  const q = new URLSearchParams(location.search).get("lang");
  if (q === "pt" || q === "en") return q;
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === "pt" || saved === "en") return saved;
  } catch {
    /* storage disabled */
  }
  return (navigator.language || "en").toLowerCase().startsWith("pt") ? "pt" : "en";
}

let lang = initialLang();
let T = DYN[lang];

function applyStatic() {
  document.documentElement.lang = lang === "pt" ? "pt-BR" : "en";
  document.title = META[lang].title;
  document.querySelector('meta[name="description"]').setAttribute("content", META[lang].description);
  document.querySelector(".filters").setAttribute("aria-label", META[lang].filters);
  document.querySelector(".lang-switch").setAttribute("aria-label", META[lang].lang);
  for (const el of document.querySelectorAll("[data-i18n]")) {
    const s = STATIC[lang][el.dataset.i18n];
    if (s) el.textContent = s;
  }
  for (const b of document.querySelectorAll(".lang-switch button")) {
    b.setAttribute("aria-pressed", String(b.dataset.lang === lang));
  }
}

const OS_NAME = { mac: "macOS", windows: "Windows", linux: "Linux" };
const OS_ORDER = ["mac", "windows", "linux"];

// Installer files only; updater bundles (.tar.gz, .sig) and latest.json are left out.
function classify(name) {
  const n = name.toLowerCase();
  if (n.endsWith(".sig") || n.endsWith(".json") || n.endsWith(".tar.gz") || n.endsWith(".zip")) return null;
  if (n.endsWith(".dmg"))
    return { os: "mac", rank: 0, label: lang === "pt" ? `${T.installer} .dmg` : `.dmg ${T.installer}`, hint: "Intel + Apple Silicon" };
  if (n.endsWith("-setup.exe") || n.endsWith(".exe"))
    return { os: "windows", rank: 0, label: lang === "pt" ? `${T.installer} .exe` : `.exe ${T.installer}`, hint: "x64" };
  if (n.endsWith(".msi")) return { os: "windows", rank: 1, label: ".msi", hint: "x64" };
  if (n.endsWith(".appimage")) return { os: "linux", rank: 0, label: "AppImage", hint: "x64" };
  if (n.endsWith(".deb")) return { os: "linux", rank: 1, label: ".deb", hint: "Debian/Ubuntu" };
  if (n.endsWith(".rpm")) return { os: "linux", rank: 2, label: ".rpm", hint: "Fedora/openSUSE" };
  return null;
}

function detectOs() {
  const p = (navigator.userAgentData?.platform || navigator.platform || navigator.userAgent || "").toLowerCase();
  const ua = navigator.userAgent.toLowerCase();
  if (/iphone|ipad|android/.test(ua)) return null;
  if (p.includes("mac")) return "mac";
  if (p.includes("win")) return "windows";
  if (p.includes("linux")) return "linux";
  return null;
}

const fmtDate = (iso) =>
  new Date(iso).toLocaleDateString(lang === "pt" ? "pt-BR" : "en-US", { day: "numeric", month: "short", year: "numeric" });
const fmtSize = (b) => `${(b / 1048576).toLocaleString(lang === "pt" ? "pt-BR" : "en-US", { maximumFractionDigits: 1 })} MB`;

function el(tag, attrs = {}, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") e.className = v;
    else e.setAttribute(k, v);
  }
  for (const c of children) if (c != null) e.append(c);
  return e;
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

// Small Markdown subset used by the CHANGELOG: ### headings, "- " lists with wrapped lines, **bold**,
// `code` and http(s) links. Input is escaped first; the install section is dropped (the page shows it).
function renderNotes(md) {
  const body = md.split(/^### Downloads\s*$/m)[0].trim();
  const inline = (s) =>
    escapeHtml(s)
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" rel="noopener">$1</a>');
  const out = [];
  let list = null;
  let para = null;
  const flush = () => {
    if (list) out.push(`<ul>${list.map((i) => `<li>${inline(i)}</li>`).join("")}</ul>`);
    if (para) out.push(`<p>${inline(para)}</p>`);
    list = para = null;
  };
  for (const raw of body.split("\n")) {
    const line = raw.trimEnd();
    if (/^#{2,4}\s/.test(line)) {
      flush();
      out.push(`<h4>${inline(line.replace(/^#+\s*/, ""))}</h4>`);
    } else if (/^\s*[-*]\s/.test(line)) {
      if (para) flush();
      list ??= [];
      list.push(line.replace(/^\s*[-*]\s/, ""));
    } else if (!line.trim()) {
      flush();
    } else if (list && /^\s+/.test(raw)) {
      list[list.length - 1] += ` ${line.trim()}`;
    } else {
      if (list) flush();
      para = para ? `${para} ${line.trim()}` : line.trim();
    }
  }
  flush();
  return out.join("");
}

function filesByOs(release) {
  const map = { mac: [], windows: [], linux: [] };
  for (const a of release.assets || []) {
    const k = classify(a.name);
    if (k) map[k.os].push({ ...k, name: a.name, url: a.browser_download_url, size: a.size });
  }
  for (const os of OS_ORDER) map[os].sort((x, y) => x.rank - y.rank);
  return map;
}

function versionOf(r) {
  return (r.tag_name || r.name || "").replace(/^v/, "");
}

function renderPrimary(releases) {
  const box = document.getElementById("primary");
  box.replaceChildren();
  const latest = releases.find((r) => !r.prerelease) || releases[0];
  const files = filesByOs(latest);
  const mine = detectOs();
  box.append(el("p", { class: "ver muted" }, T.latestOf(versionOf(latest), fmtDate(latest.published_at))));

  const row = el("div", { class: "cta-row" });
  // main: the big button for the detected system; withOs: name the system when none was detected.
  const button = (f, { main = false, withOs = false } = {}) => {
    const title = main ? `${T.download} ${OS_NAME[f.os]}` : withOs ? `${OS_NAME[f.os]} — ${f.label}` : f.label;
    const sub = `${main ? `${f.label} · ` : ""}${f.hint} · ${fmtSize(f.size)}`;
    return el("a", { class: main ? "btn main" : "btn", href: f.url }, title, el("small", {}, sub));
  };

  if (mine && files[mine].length) {
    files[mine].forEach((f, i) => row.append(button(f, { main: i === 0 })));
    box.append(row);
    const others = OS_ORDER.filter((o) => o !== mine && files[o].length);
    if (others.length) {
      const p = el("p", { class: "other-os muted" }, `${T.otherOs} `);
      others.forEach((o, i) => {
        if (i) p.append(" · ");
        p.append(el("a", { href: files[o][0].url }, `${OS_NAME[o]} (${files[o][0].label})`));
      });
      box.append(p);
    }
  } else {
    box.append(el("p", { class: "muted", style: "margin:0 0 10px" }, T.allOs));
    for (const o of OS_ORDER) if (files[o].length) row.append(button(files[o][0], { withOs: true }));
    box.append(row);
  }
}

let current = "all";
let data = [];

function renderList() {
  const root = document.getElementById("releases");
  root.replaceChildren();
  const latestStable = data.find((r) => !r.prerelease);
  for (const r of data) {
    const files = filesByOs(r);
    const oses = current === "all" ? OS_ORDER : [current];
    const head = el(
      "div",
      { class: "release-head" },
      el("h3", {}, `Mirador ${versionOf(r)}`),
      el("span", { class: "muted" }, fmtDate(r.published_at)),
      r === latestStable ? el("span", { class: "tag latest" }, T.latest) : null,
      r.prerelease ? el("span", { class: "tag" }, T.prerelease) : null,
    );
    const ul = el("ul", { class: "assets" });
    for (const os of oses) {
      for (const f of files[os]) {
        ul.append(
          el(
            "li",
            {},
            el("span", { class: "os" }, OS_NAME[os]),
            el("a", { href: f.url }, f.name),
            el("span", { class: "size muted" }, fmtSize(f.size)),
          ),
        );
      }
    }
    if (!ul.children.length) ul.append(el("li", { class: "muted" }, T.noFiles));

    const card = el("article", { class: "release" }, head, ul);
    if (r.body && renderNotes(r.body)) {
      const md = el("div", { class: "md" });
      md.innerHTML = renderNotes(r.body);
      const det = el("details", {}, el("summary", {}, T.notes), md);
      if (r === data[0]) det.open = true;
      card.append(det);
    }
    root.append(card);
  }
}

// What the page shows now, so a language switch can render it again.
let view = "loading";

function showMessage(text, withLink) {
  const msg = el("p", { class: "empty muted" }, text);
  if (withLink) msg.append(" ", el("a", { href: RELEASES_URL }, RELEASES_URL.replace("https://", "")));
  document.getElementById("primary").replaceChildren(msg);
  document.getElementById("releases").replaceChildren();
}

function render() {
  if (view === "data") {
    renderPrimary(data);
    renderList();
  } else if (view === "none") showMessage(T.none, true);
  else if (view === "error") showMessage(T.error, true);
}

function setLang(next) {
  if (next === lang) return;
  lang = next;
  T = DYN[lang];
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    /* storage disabled */
  }
  const url = new URL(location.href);
  url.searchParams.set("lang", lang);
  history.replaceState(null, "", url);
  applyStatic();
  render();
}

async function load() {
  try {
    const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || "null");
    if (cached && Date.now() - cached.at < CACHE_MS) return cached.list;
  } catch {
    /* ignore a broken cache */
  }
  const res = await fetch(API, { headers: { Accept: "application/vnd.github+json" } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const list = (await res.json())
    .filter((r) => !r.draft && (r.assets || []).some((a) => classify(a.name)))
    .map((r) => ({
      tag_name: r.tag_name,
      name: r.name,
      prerelease: r.prerelease,
      published_at: r.published_at,
      body: r.body || "",
      assets: r.assets.map((a) => ({ name: a.name, size: a.size, browser_download_url: a.browser_download_url })),
    }));
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), list }));
  } catch {
    /* storage full or disabled */
  }
  return list;
}

for (const b of document.querySelectorAll(".filters button")) {
  b.addEventListener("click", () => {
    current = b.dataset.os;
    for (const x of document.querySelectorAll(".filters button")) x.setAttribute("aria-pressed", String(x === b));
    renderList();
  });
}

for (const b of document.querySelectorAll(".lang-switch button")) {
  b.addEventListener("click", () => setLang(b.dataset.lang));
}

applyStatic();
load()
  .then((list) => {
    data = list;
    view = data.length ? "data" : "none";
    render();
  })
  .catch(() => {
    view = "error";
    render();
  });
