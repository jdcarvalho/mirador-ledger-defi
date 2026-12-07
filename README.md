<p align="center">
  <img src="src-tauri/icons/128x128@2x.png" width="96" height="96" alt="Ícone do Mirador" />
</p>

<h1 align="center">Mirador Ledger &amp; DeFi</h1>

<p align="center">
  <strong>Seu portfólio cripto e suas posições na Aave V3, no seu computador.</strong><br />
  Sem conta, sem servidor, sem telemetria. Software livre para macOS, Windows e Linux.
</p>

<p align="center">
  <a href="https://jdcarvalho.github.io/mirador-ledger-defi/"><strong>⬇ Baixar o Mirador</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/jdcarvalho/mirador-ledger-defi/releases">Todas as versões</a>
  &nbsp;·&nbsp;
  <a href="CONTRIBUTING.md">Contribuir</a>
</p>

![Visão geral do Mirador: saldo total, variação 24h, P&L, saldo em outras unidades, tabela de posições e alocação](assets/screenshots/visao-geral.png)

## Por que o Mirador

- **Seus dados ficam com você.** Tudo fica num banco local. Não há cadastro, login nem servidor
  nosso no meio. Exporte tudo num JSON aberto quando quiser.
- **Custo médio de verdade.** Cada compra recalcula o preço médio, e o P&L aparece em reais,
  dólares, BTC ou ETH.
- **DeFi sem confusão.** Na Aave V3, o Mirador separa o que é seu do que é emprestado e mostra se a
  posição está realmente rendendo.
- **Disciplina embutida.** Caixa-alvo com sugestão de rebalanceamento e uma missão para acumular
  Bitcoin, marco a marco.

## Destaques

### Aave V3: capital próprio, alavancagem e gastos separados

Informe só o endereço público (ou o nome ENS). O Mirador lê supply, borrow, health factor, LTV e o
histórico completo em 11 redes, sem nunca pedir chave privada nem conectar carteira.

Cada evento da linha do tempo é classificado:

- **Capital próprio:** o que saiu do seu bolso, inclusive com a carteira de origem do depósito.
- **Alavancagem:** o que foi emprestado e voltou para a posição.
- **Gasto:** o que saiu da Aave para a sua vida, com o motivo.

Com isso o app mostra o resultado sobre o capital próprio em BTC, ETH e USD, quanto do capital já
foi recuperado, quanto ainda está em risco e o lucro realizado e não realizado. Você também pode
simular um saque e ver o health factor projetado antes de fazer.

![Tela de uma conta Aave V3 com health factor, resultado por unidade, supply, borrow e linha do tempo classificada](assets/screenshots/aave-v3.png)

### Missão Bitcoin

Defina um alvo em BTC para uma carteira (por exemplo, 1 BTC na cold wallet) e acompanhe o
progresso em dez marcos, com quanto falta para o próximo e para o alvo.

![Barra da Missão Bitcoin com 0,15 de 1 BTC e os dez marcos](assets/screenshots/missao-bitcoin.png)

### Percentual de caixa sempre na faixa

Escolha um percentual de caixa por carteira (por exemplo, 20% ± 3 pontos). Quando o caixa sai da
faixa, o Mirador sugere quanto comprar ou vender de cada ativo, proporcional ao peso de cada um, e
mostra o novo custo médio. Registre, adie ou ignore com um clique.

![Caixa em 28,6% fora da faixa de 20% ± 3 e a sugestão de compra dividida entre BTC e ETH](assets/screenshots/caixa-rebalanceamento.png)

## Tudo o que ele faz

**Carteiras e transações**
- Carteiras de corretora, cold wallet ou o que você quiser, com ícone e cor; arquive, oculte do
  total ou reordene.
- Compras, vendas e transferências entre carteiras, com custo médio recalculado a cada edição.
- Preço ou total pago opcionais: sem eles, o custo aparece como "estimado".
- Bitcoin em BTC ou em sats, no formato que você preferir.
- Ativos manuais para o que não tem cotação pública.

**Cotações e visualização**
- Cotações da CoinGecko ou da CoinMarketCap, com a Binance como reserva e cache para não
  estourar cotas gratuitas.
- Catálogo com milhares de moedas e logos, com busca que funciona offline.
- Resumo com saldo total, variação 24h, P&L e saldo em outras unidades (USD, BTC, ETH).
- Tabela de posições com variação de 1h, 24h e 7d e gráfico de alocação.
- Detalhe de cada ativo com gráfico de 7 dias, 30 dias e 1 ano.

**Aave V3**
- Posições somente leitura por endereço ou ENS, em 11 redes, com histórico incremental.
- Alerta de health factor e aviso de novos depósitos.
- Saques divididos em capital recuperado e lucro realizado, com destino para a carteira de HOLD.
- Reconciliação de juros e lacunas do histórico, com ajuste em um clique.

**Privacidade e segurança**
- Bloqueio com a autenticação do sistema (Touch ID no Mac, Windows Hello no Windows, senha do
  usuário no Linux) e bloqueio imediato com ⌘L (Ctrl+L).
- Modo privacidade para esconder os valores na tela.
- Chaves de API guardadas no cofre do sistema operacional (Keychain, Credential Manager ou Secret
  Service).

**No dia a dia**
- Saldo, variação e menor health factor na barra de menus ou na bandeja.
- Backup e restauração em JSON documentado, com dez backups automáticos e importação por duplo
  clique ou arrastando o arquivo.
- Escolha onde fica o banco de dados (por exemplo, numa pasta sincronizada).
- Tema claro e escuro, português e inglês, e atalhos de teclado.

## Privacidade

O Mirador não tem telemetria. As APIs de cotação recebem só os IDs das moedas. A API da Aave e os
nós RPC recebem só o endereço público consultado. Seus saldos, transações e anotações nunca saem do
seu computador.

## Instalação

Baixe o instalador do seu sistema na [página de download](https://jdcarvalho.github.io/mirador-ledger-defi/):

| Sistema | Arquivo |
| --- | --- |
| macOS 12 ou mais recente (Intel e Apple Silicon) | `.dmg` |
| Windows 10 e 11 | `.exe` (ou `.msi`) |
| Linux | `.AppImage` ou `.deb` |

Os instaladores ainda não são assinados pela Apple nem pela Microsoft. Na primeira abertura:

- **macOS:** se o sistema bloquear, vá em Ajustes do Sistema › Privacidade e Segurança e clique
  em **Abrir Mesmo Assim**.
- **Windows:** se o SmartScreen avisar, clique em **Mais informações › Executar assim mesmo**.

## Apoie o projeto

O Mirador é gratuito, sem anúncios e sem plano pago. Se ele ajuda você, considere uma doação em
cripto, direto para as carteiras do projeto (também disponível no app, em **Apoiar o Mirador**):

| Moeda | Redes | Endereço |
| --- | --- | --- |
| Bitcoin | Bitcoin (on-chain) | `bc1qmkdulcy5fx7xe5e8zahd8tm69hpmnncscw0wgr` |
| ETH, BNB, POL, USDC, USDT | Ethereum, Base, BNB Chain, Polygon, Arbitrum | `0x0007a8eCEEae0702ECf83B232B40a83E2e8a65dD` |

Use só as redes listadas e confira o endereço antes de enviar. Doações são voluntárias e não são
reembolsáveis.

## Contribua

O Mirador é feito em Rust e React, e toda ajuda é bem-vinda: relatos de bugs, traduções, ideias,
testes em outros sistemas e código. Comece pelo [guia de contribuição](CONTRIBUTING.md).

## Licença

Mirador Ledger & DeFi é software livre sob a [GNU Affero General Public License](LICENSE), versão 3
ou (a seu critério) qualquer versão posterior (`AGPL-3.0-or-later`).

Em resumo: quem distribuir o app, modificado ou não, ou oferecê-lo modificado pela rede (como site
ou serviço), precisa disponibilizar o código-fonte completo sob a mesma licença. O programa é
distribuído sem nenhuma garantia; veja o texto completo em [LICENSE](LICENSE).

A licença cobre o código, não o nome: "Mirador Ledger & DeFi", "Mirador" e o ícone identificam
as versões oficiais. Versões modificadas devem usar outro nome.
