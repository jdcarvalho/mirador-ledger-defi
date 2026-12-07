# Changelog

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/); versões seguem
[SemVer](https://semver.org/lang/pt-BR/). A versão vive em `Cargo.toml` (`[workspace.package]`)
e é atualizada com `npm run version:bump -- patch|minor|major`. O release roda a partir de uma tag `vX.Y.Z`.

## [Não lançado]

## [1.13.2] — 2026-12-07

### Adicionado
- Página de download em português e inglês, com seletor PT/EN no topo. O idioma segue o
  navegador, a última escolha do visitante ou o link (`?lang=pt` ou `?lang=en`).

### Corrigido
- O build do macOS no release falhava sem certificado da Apple: o workflow passava as variáveis de
  assinatura vazias e o Tauri tentava importar um certificado inexistente. Agora elas só são
  definidas quando o secret existe, e o app sai com assinatura ad hoc.
- Publicação da página de download com as versões atuais das ações do GitHub Pages.

## [1.13.1] — 2026-12-07

### Corrigido
- O instalador `.msi` do Windows não era gerado: o `&` na descrição do tipo de arquivo de backup
  quebrava o WiX. A descrição passa a ser "Backup do Mirador".
- Builds do release não aparecem mais como "-dirty" em Preferências › Sobre.

## [1.13.0] — 2026-12-07

### Adicionado
- **Apoie o Mirador:** doações em cripto direto para as carteiras do projeto, sem intermediários.
  A janela mostra QR code, endereço e botão de copiar para Bitcoin e para redes EVM (Ethereum,
  Base, BNB Chain, Polygon e Arbitrum), com aviso de rede. Abre pelo menu do app, pela barra
  lateral e por Preferências › Sobre.

## [1.12.1] — 2026-12-07

### Adicionado
- Página de download (`site/`, no GitHub Pages) com a versão mais recente para o sistema de quem
  visita e a lista de todas as versões, filtrável por macOS, Windows e Linux.

### Alterado
- O release usa a seção da versão no CHANGELOG como texto, com a tabela de downloads e as instruções
  de primeira abertura, e recusa rodar fora de uma tag `vX.Y.Z` que bata com o `Cargo.toml`.
- Sem as chaves do atualizador, o release sai sem os pacotes de atualização em vez de falhar; sem
  certificado da Apple, o app do macOS recebe assinatura ad hoc.

### Corrigido
- O endereço do atualizador automático apontava para um repositório de exemplo (`OWNER`).

## [1.12.0] — 2026-12-07

### Alterado
- Licença: o projeto passa de MIT para **AGPL-3.0-or-later** (arquivo `LICENSE`, README e
  manifestos). Preferências › Sobre mostra a licença e o link do código-fonte.

## [1.11.0] — 2026-12-07

### Alterado
- O app passa a se chamar **Mirador Ledger & DeFi**, ou só **Mirador** na forma curta (janela,
  menu, Dock, bandeja e o nome do app instalado). A forma longa aparece na tela de boas-vindas, em
  Preferências › Sobre e na descrição dos arquivos de backup. Os dados, as chaves de API no Keychain
  e as atualizações automáticas continuam no mesmo lugar: o identificador interno não mudou.

## [1.10.0] — 2026-12-07

### Alterado
- Resumo do portfólio e das carteiras em caixas separadas: saldo total em destaque, variação 24h e
  P&L com o percentual numa etiqueta colorida (o P&L ganha a porcentagem sobre o custo) e saldo em
  outras unidades em lista, um valor por linha com o código ao lado.
- Preço dos ativos na tabela em destaque (maior e em negrito).

### Corrigido
- Selos como "Aave V3" não quebram mais em duas linhas na tabela.

## [1.9.0] — 2026-12-07

### Alterado
- Importar um JSON atualiza antes o catálogo de moedas (quando falta ou tem mais de 7 dias, como
  numa instalação nova), completa os ativos importados com logo e nome a partir dele e busca as
  cotações logo depois, para as posições aparecerem com preço. Sem internet, importa do mesmo jeito.

### Corrigido
- Com a tela bloqueada, os atalhos da janela voltam a funcionar: ⌘W (fechar), ⌘M (minimizar),
  ⌘H (esconder) e ⌘Q (sair). Os atalhos do app continuam desativados.

## [1.8.0] — 2026-12-07

### Adicionado
- Configuração inicial no primeiro uso: idioma, moeda base, tema e se o app pede a digital. Idioma
  e tema mudam na hora; a moeda acompanha o idioma (USD em inglês, BRL em português) até ser
  escolhida. Quem já usava o app não vê essa tela.

### Alterado
- Preferências salvam sozinhas a cada mudança (campos de texto, meio segundo depois da última
  tecla); o botão Salvar saiu e o topo da tela mostra "Salvando…" / "✓ Preferências salvas".
- Inglês passa a ser o idioma padrão de uma instalação nova.
- "Aave" virou "Aave V3" em toda a interface (barra lateral, títulos, mensagens e notas
  das transações geradas), já que a v4 ainda não é suportada.

## [1.7.0] — 2026-12-07

### Adicionado
- Bloquear o app na hora: botão 🔒 na barra de ferramentas, atalho ⌘L (Ctrl+L no Windows e Linux)
  e "Bloquear agora" no menu da bandeja. Aparecem com o bloqueio ligado em Preferências.

### Corrigido
- Com o bloqueio ligado, o widget da barra de menus continuava mostrando o saldo enquanto o app
  estava em segundo plano: agora o app bloqueia assim que o tempo de tolerância acaba, mesmo com a
  janela fora de vista, e esconde saldo, variação e health factor da bandeja na hora. O pedido de
  digital só aparece quando a janela volta à frente, uma vez por bloqueio (cancelar não faz o
  pedido voltar sozinho em loop), e os atalhos do app ficam desativados com a tela bloqueada.

## [1.6.0] — 2026-12-07

### Adicionado
- Bloqueio do app com a autenticação do sistema (Preferências → Segurança): Touch ID no Mac (com a
  senha do Mac como alternativa), Windows Hello no Windows e a senha do usuário no Linux (pacote
  .deb instala a política do polkit). Pede ao abrir o app e quando a janela volta depois de ficar
  em segundo plano, minimizada ou escondida por mais que o tempo configurado (padrão 1 minuto;
  0 = sempre). Ligar ou desligar também pede a autenticação. Bloqueado, a bandeja não mostra
  valores. Bloqueia a tela, não o arquivo de dados.

## [1.5.0] — 2026-12-07

### Adicionado
- Preferências mostram o caminho do banco de dados (SQLite) e permitem movê-lo para outra pasta,
  ou de volta ao local padrão. O app grava uma cópia consistente no destino, passa a usá-la sem
  reiniciar e apaga a antiga; se a pasta escolhida não estiver disponível ao abrir (ex.: disco
  desconectado), o app abre o banco do local padrão e avisa em Preferências.

### Alterado
- Uma rede por conta Aave: cada rede tem histórico, capital próprio e resultado separados. Marcar
  mais de uma rede ao criar ou editar uma conta cria uma conta para cada rede, no mesmo endereço.
  Contas antigas com várias redes são divididas sozinhas ao abrir o app (ou ao importar um
  arquivo), levando junto eventos, marcações e o último retrato de cada rede.

### Corrigido
- Editar uma conta Aave não lia os dados de novo: agora a conta é sincronizada ao salvar, e trocar
  o endereço ou a rede apaga o histórico antigo (com confirmação) antes de ler o novo.

## [1.4.0] — 2026-12-07

### Adicionado
- Botão "⋯" ao lado de cada conta Aave na barra lateral (como nas carteiras) para editar a conta;
  duplo clique no nome também abre a edição.

## [1.3.0] — 2026-12-07

### Adicionado
- Depósito na Aave com carteira de origem: ao marcar um supply como capital próprio, escolha de
  qual carteira saiu o valor (ex.: HODL). O app registra a saída nessa carteira pelo custo médio,
  sem lucro nem prejuízo, com a origem "Enviado para a Aave", e o total do portfólio não conta o
  mesmo BTC duas vezes. Desmarcar o capital próprio ou trocar a carteira refaz a saída; "Veio de
  fora do app" não tira nada de carteira nenhuma.
- Quantidade de BTC em BTC ou sats no formulário de transação, com a unidade lembrada.

## [1.2.2] — 2026-12-05

### Alterado
- Menos consumo da cota gratuita da CoinGecko:
  - stablecoins atreladas (USDC, USDT, DAI, BRZ, EURC…) saem da atualização de cotações e da
    busca imediata: valem 1 unidade da moeda de referência sem consultar a rede;
  - o câmbio só é pedido de novo quando o salvo tem mais de 1 hora;
  - cotação de moeda nova e gráficos do ativo tentam primeiro a Binance (pública, sem cota
    mensal) e só depois a CoinGecko;
  - preço histórico dos eventos da Aave: uma série diária por moeda (até 1000 dias da Binance ou
    365 da CoinGecko) em vez de uma chamada por dia; a chamada por dia fica como último recurso.

## [1.2.1] — 2026-12-05

### Alterado
- Tabela de posições sem a coluna do gráfico de 7 dias (a variação de 7d continua em número).
- Barras de rolagem finas e quase transparentes em todo o app, mais visíveis ao passar o mouse,
  já na primeira exibição (antes, no macOS, a barra nativa aparecia até a primeira rolagem).
- A tabela de posições cresce com a página, sem rolagem vertical própria, e a alocação passa para
  baixo da tabela quando a área do app fica estreita, para a tabela caber sem rolagem lateral.

### Corrigido
- Em certas larguras de janela, a área principal rolava de lado e cortava o conteúdo à esquerda.

## [1.2.0] — 2026-12-05

### Adicionado
- Missão Bitcoin por carteira: ative na edição da carteira, defina o alvo (sugerido: 1 BTC) e o
  tamanho de cada marco (padrão: 0,1 BTC). A carteira mostra uma barra com os marcos preenchidos
  até o saldo atual, quantos marcos já foram alcançados, quanto falta para o próximo e para o
  alvo. BTC e BTC embrulhado (WBTC, cbBTC, tBTC) contam 1:1. A missão vai no export JSON.

### Corrigido
- Moeda nova ficava sem cotação até a próxima atualização em lote. Agora, ao escolher a moeda no
  formulário de transação, o app busca a cotação dela na hora (ignorando a janela de 60 s de
  reaproveitamento do lote e caindo para a Binance se a CoinGecko recusar). Salvar sem preço
  também busca a cotação antes de estimar.

## [1.1.1] — 2026-12-05

### Corrigido
- Janela em branco no app desktop: o ECharts não inicializava com `freezePrototype` ativo.
- Stablecoins sem cotação: USDC, USDT, DAI e outras agora valem exatamente 1 USD (BRZ = 1 BRL,
  EURC = 1 EUR), sem considerar depeg, na tabela, no caixa-alvo e nos cálculos da Aave.

- Exclusões aconteciam sem esperar a confirmação no app desktop (o `window.confirm` do Tauri é
  assíncrono). Agora toda confirmação usa o diálogo nativo e espera a resposta.

- Gráfico do ativo ficava "indisponível" ao trocar o período quando a CoinGecko gratuita
  atingia o limite de requisições. Agora os gráficos ficam em cache (5 min a 2 h, conforme o
  período), caem para os candles da Binance e, em último caso, mostram a última série obtida. O
  gráfico anterior continua na tela enquanto o novo período carrega, e há "Tentar de novo".

### Alterado
- Pedem confirmação também: importar com "Substituir tudo", registrar o rebalanceamento e criar
  ajuste na Aave.
- macOS: o botão de fechar esconde a janela; o app continua na barra de menus e no Dock e só
  encerra com ⌘Q.

### Adicionado
- Versão, commit e data do build visíveis no app (barra lateral, Preferências → Sobre e o
  painel "Sobre" do macOS).
- Tela de erro na inicialização da interface, com registro no log do app.

## [1.1.0] — 2026-12-05

### Adicionado
- Primeira versão completa (Fases 0, 1 e 2 do plano): carteiras, transações e custo médio,
  cotações em lote com cache e fallback, tabela, resumo, alocação e várias unidades, caixa-alvo
  e rebalanceamento, export/import JSON com backups, preferências, posições Aave somente
  leitura com capital próprio, saques para HOLD, bandeja e atalhos.
