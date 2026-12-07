#!/usr/bin/env node
// Generates crates/defi/data/address-book.json from @bgd-labs/aave-address-book.
//
// Usage (install the package outside the repo):
//   mkdir -p /tmp/ab && cd /tmp/ab && npm i @bgd-labs/aave-address-book
//   NODE_PATH=/tmp/ab/node_modules node crates/defi/scripts/gen-address-book.mjs
//
// Contract addresses are never hardcoded in Rust: the crate embeds this JSON.
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(join(process.env.NODE_PATH ?? process.cwd(), "noop.js"));
const ab = require("@bgd-labs/aave-address-book");
const entry = require.resolve("@bgd-labs/aave-address-book");
const pkg = JSON.parse(readFileSync(join(dirname(entry), "..", "package.json"), "utf8"));

const MARKETS = {
  ethereum: "AaveV3Ethereum",
  arbitrum: "AaveV3Arbitrum",
  base: "AaveV3Base",
  polygon: "AaveV3Polygon",
  optimism: "AaveV3Optimism",
  avalanche: "AaveV3Avalanche",
  gnosis: "AaveV3Gnosis",
  scroll: "AaveV3Scroll",
  bsc: "AaveV3BNB",
  linea: "AaveV3Linea",
  zksync: "AaveV3ZkSync",
};

const out = { _source: `@bgd-labs/aave-address-book@${pkg.version}`, markets: {} };
for (const [slug, name] of Object.entries(MARKETS)) {
  const m = ab[name];
  if (!m) throw new Error(`market ${name} not found in address book`);
  out.markets[slug] = {
    market: name,
    chainId: m.CHAIN_ID,
    pool: m.POOL,
    poolAddressesProvider: m.POOL_ADDRESSES_PROVIDER,
    uiPoolDataProvider: m.UI_POOL_DATA_PROVIDER,
  };
}
const target = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "address-book.json");
writeFileSync(target, JSON.stringify(out, null, 2) + "\n");
console.log(`wrote ${target} (${Object.keys(out.markets).length} markets, ${out._source})`);
