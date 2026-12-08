# Code signing policy

> **Status:** Urutau has applied to the [SignPath Foundation](https://signpath.org) open source code
> signing program. Until the application is approved, Windows installers are published unsigned.
> Once approved, Windows releases will carry this notice:
>
> Free code signing provided by [SignPath.io](https://about.signpath.io), certificate by
> [SignPath Foundation](https://signpath.org).

## What is signed

- Only binaries built from this repository: the Windows application executable and its installers
  (`Urutau_<version>_x64-setup.exe` and `Urutau_<version>_x64_en-US.msi`).
- Every signed binary is built by the [Release workflow](.github/workflows/release.yml) on
  GitHub-hosted runners, from a `vX.Y.Z` tag on the `main` branch of
  [jdcarvalho/urutau-ledger-defi](https://github.com/jdcarvalho/urutau-ledger-defi). The workflow
  refuses to run when the tag does not match the version in `Cargo.toml`.
- Third-party components are open source and are never signed separately with this certificate.
- macOS and Linux packages are not covered by this policy.

## Team roles

| Role | Members |
| --- | --- |
| Committers and reviewers | [jdcarvalho](https://github.com/jdcarvalho) (maintainer) |
| Approvers | [jdcarvalho](https://github.com/jdcarvalho) (maintainer) |

- **Committers** may change the source code without additional review.
- **Reviewers** review every change from anyone else (pull requests), including CI configuration,
  build scripts and dependency updates, before it is merged.
- **Approvers** manually approve each signing request, after checking that it comes from the
  Release workflow for the expected tag.
- All team members use multi-factor authentication on GitHub and on SignPath.

## Privacy policy

Urutau keeps all user data (wallets, transactions, balances, notes, Aave accounts and settings) in a
local database on the user's computer. The project operates no servers and the app has no
telemetry, analytics or crash reporting.

The app connects to other networked systems only for the features below, and sends only what each
feature needs:

| Feature | Service | What is sent | When |
| --- | --- | --- | --- |
| Quotes and charts | [CoinGecko](https://www.coingecko.com) by default, or [CoinMarketCap](https://coinmarketcap.com) if chosen in Preferences, with [Binance](https://www.binance.com) as a fallback | Coin identifiers (never amounts); the user's own API key, if configured | When the user refreshes quotes, on the automatic refresh interval if the user enables it, and when adding a coin or opening a chart |
| Coin catalog | CoinGecko | Nothing about the user: it downloads the public list of coins | On first start, then at most every 7 days |
| Coin and token logos | CoinGecko, CoinMarketCap and Aave image servers | A request for the logo image | When a logo is shown |
| Aave V3 positions | Aave API (`api.v3.aave.com`) and the network's RPC node ([PublicNode](https://www.publicnode.com) by default, or an RPC URL chosen by the user) | The public address (or ENS name) of the Aave account the user added | When the user syncs an Aave account, and on the automatic refresh if enabled |
| New version check | GitHub API (`api.github.com`) | The app version, in the User-Agent | When the app opens and every few hours; can be turned off in Preferences › About |

As with any internet request, these services also see the user's IP address. Their own privacy
policies apply: see the websites of [CoinGecko](https://www.coingecko.com),
[CoinMarketCap](https://coinmarketcap.com), [Binance](https://www.binance.com),
[Aave](https://aave.com), [PublicNode](https://www.publicnode.com) and the
[GitHub General Privacy Statement](https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement).

The app never asks for private keys or seed phrases, never connects to a wallet and never signs or
sends blockchain transactions. Links to block explorers (Etherscan and others) open in the browser
only when the user clicks them.

## Reporting

To report a problem with a signed binary, or a binary signed with this certificate that did not
come from this project, open an [issue](https://github.com/jdcarvalho/urutau-ledger-defi/issues).
