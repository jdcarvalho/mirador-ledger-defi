# Contribuindo com o Mirador

Que bom que você chegou aqui! O Mirador é software livre, e cada relato de bug, tradução, teste em
outro sistema ou linha de código ajuda quem cuida do próprio dinheiro sem entregar seus dados a
terceiros.

Este guia explica como o projeto é organizado, como rodar e testar localmente e como enviar a sua
contribuição.

## Formas de ajudar

- **Relatar um bug:** abra uma [issue](https://github.com/jdcarvalho/mirador-ledger-defi/issues)
  com o sistema operacional, a versão do app (Preferências › Sobre), o que você fez, o que esperava
  e o que aconteceu. **Nunca cole seu backup JSON, endereços ou saldos reais**: use valores de
  exemplo.
- **Sugerir uma ideia:** abra uma issue contando o problema que você quer resolver, antes da
  solução. Isso ajuda a achar o melhor caminho juntos.
- **Testar em outros sistemas:** o app é desenvolvido principalmente no macOS. Testes no Windows e
  em distribuições Linux são muito valiosos.
- **Traduzir:** as traduções ficam em `ui/src/locales/` (`pt-BR.ts` e `en.ts`). Um idioma novo é
  um arquivo novo com as mesmas chaves; o TypeScript avisa se faltar alguma.
- **Escrever código:** procure issues abertas ou proponha a sua. Para mudanças grandes, abra uma
  issue antes, para combinarmos a abordagem.

## Como o projeto é organizado

O app é feito com [Tauri 2](https://tauri.app): o núcleo em Rust e a interface em React com
TypeScript.

```
crates/core    domínio e cálculos puros: custo médio, P&L, caixa-alvo, capital próprio, alocação
crates/store   SQLite: migrações e repositórios
crates/quotes  cotações: CoinGecko, CoinMarketCap, reserva na Binance, cache e backoff
crates/defi    Aave V3: API GraphQL (AaveKit), reserva por RPC on-chain e ENS
crates/io      exportação e importação em JSON, JSON Schema e backups
src-tauri      app desktop: comandos, bandeja, menu, agendador, bloqueio e cofre de chaves
ui             interface: React, TypeScript, Vite, TanStack Table, ECharts e i18next
schema         JSON Schema do arquivo de backup (portfolio.schema.json)
site           página de download publicada no GitHub Pages
```

Alguns princípios que guiam o código:

- **Os dados ficam no computador do usuário.** Nada de telemetria, contas ou servidores próprios.
  Chamadas externas enviam o mínimo: IDs de moedas para cotações e o endereço público para a Aave.
- **Somente leitura na blockchain.** O app nunca pede chave privada, seed ou conexão de carteira.
- **Cálculos no Rust, com testes.** Valores monetários usam decimais exatos (nunca ponto
  flutuante), e a lógica de negócio fica em `crates/core`, sem dependência de interface.
- **Tipos compartilhados.** Os tipos TypeScript em `ui/src/bindings` são gerados a partir do Rust
  com `ts-rs` (`cargo test -p portfolio-core`); não edite esses arquivos à mão.

## Preparando o ambiente

Pré-requisitos: Rust estável, Node LTS e as
[dependências de sistema do Tauri](https://tauri.app/start/prerequisites/) para o seu sistema.

```bash
git clone https://github.com/jdcarvalho/mirador-ledger-defi.git
cd mirador-ledger-defi
npm install && npm --prefix ui install

npm run dev              # app desktop com recarga automática
npm --prefix ui run dev  # só a interface no navegador, com um backend simulado e dados de exemplo
```

A interface no navegador é o jeito mais rápido de mexer em telas: ela usa dados de exemplo
(`ui/src/mock/`) e não toca no seu banco real.

## Testes e qualidade

Antes de enviar, rode tudo de uma vez:

```bash
npm run check   # rustfmt, clippy, eslint, tsc, testes Rust e testes da interface
```

Ou por partes:

```bash
npm test        # cargo test --workspace + vitest
npm run lint    # fmt, clippy -D warnings, eslint
npm run build   # instaladores da plataforma atual
```

Testes que acessam a rede real (Aave, CoinGecko, Binance) ficam marcados com `#[ignore]`:

```bash
cargo test -p portfolio-quotes -- --ignored
MIRADOR_LIVE_AAVE_ADDRESS=0x… cargo test -p portfolio-defi -- --ignored
```

O teste ao vivo da Aave usa o endereço que você passar em `MIRADOR_LIVE_AAVE_ADDRESS` (qualquer
conta com posição na Aave V3 da Ethereum). Os fixtures em `crates/defi/tests/fixtures/` são
respostas reais da API com endereço, hashes, datas e valores trocados por dados fictícios; mantenha
assim ao atualizá-los.

Os testes de ponta a ponta (WebdriverIO + tauri-driver) rodam em Linux e Windows:
`npm --prefix ui run e2e`. O tauri-driver não funciona no macOS.

## Enviando sua contribuição

1. Faça um fork e crie um branch a partir do `main` (`feat/...`, `fix/...`, `docs/...`).
2. Faça commits pequenos e com mensagens claras, no estilo `feat: ...`, `fix: ...`, `docs: ...`.
3. Inclua testes para mudanças de comportamento, principalmente em cálculos.
4. Textos novos na interface precisam existir em `pt-BR.ts` e `en.ts`.
5. Rode `npm run check` e abra o pull request explicando o quê e o porquê. Prints ajudam muito em
   mudanças visuais.
6. Registre a mudança na seção **[Não lançado]** do `CHANGELOG.md`.

Não se preocupe em acertar tudo de primeira: revisamos juntos.

## Versões e releases

O projeto segue [SemVer](https://semver.org/lang/pt-BR/) e o formato
[Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/). A versão vive em `Cargo.toml`
(`[workspace.package]`) e é atualizada com `npm run version:bump -- patch|minor|major`.

O release é manual, feito por quem mantém o projeto:

1. Bump da versão, revisão do `CHANGELOG.md`, commit e tag `vX.Y.Z`.
2. Actions › Release › Run workflow, escolhendo **a tag**. O workflow confere a tag contra o
   `Cargo.toml`, usa a seção da versão no CHANGELOG como texto e gera os instaladores: `.dmg`
   universal (macOS), `.exe` e `.msi` (Windows), `.AppImage` e `.deb` (Linux).
3. A release sai como rascunho; depois de conferida, é publicada.

A [página de download](https://jdcarvalho.github.io/mirador-ledger-defi/) (`site/`) lê as releases
pela API do GitHub e é publicada pelo workflow "Download page" quando `site/` muda.

Secrets opcionais do workflow de release (sem eles, a release sai do mesmo jeito):

| Secret | Uso | Sem ele |
| --- | --- | --- |
| `TAURI_SIGNING_PRIVATE_KEY`, `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | Assinatura dos pacotes do atualizador (`npx tauri signer generate`); a chave pública vai em `plugins.updater.pubkey` | Release sem atualizador automático |
| `APPLE_CERTIFICATE`, `APPLE_CERTIFICATE_PASSWORD`, `APPLE_SIGNING_IDENTITY`, `APPLE_ID`, `APPLE_PASSWORD`, `APPLE_TEAM_ID` | Developer ID e notarização no macOS | Assinatura ad hoc |
| `WINDOWS_CERTIFICATE`, `WINDOWS_CERTIFICATE_PASSWORD`, `WINDOWS_CERTIFICATE_THUMBPRINT` | Assinatura do MSI e do instalador NSIS | Aviso do SmartScreen |

## Licença das contribuições

O Mirador é licenciado sob a [AGPL-3.0-or-later](LICENSE). Ao enviar uma contribuição, você
concorda que ela seja distribuída sob a mesma licença.

Obrigado por ajudar a construir o Mirador!
