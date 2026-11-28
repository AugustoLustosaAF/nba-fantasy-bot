# 🏀 NBA Fantasy Assistant
 
Projeto em **Node.js** para acompanhar uma liga privada de **ESPN Fantasy Basketball**. Tem duas partes, que rodam separadas e usam o mesmo arquivo `.env`:
 
| Parte | Onde se usa | Comando |
|---|---|---|
| **Aplicação web** | Navegador do computador ou celular | `npm run app` |
| **Bot do Discord** | Canal do Discord | `npm run dev` |
 
---
 
## 📱 Aplicação web
 
Focada no fantasy. Escolha o seu time no topo da página.
 
| Aba | O que mostra |
|---|---|
| **Meu time** | Titulares, reservas e IR, jogo do dia, lesões, médias, pontos de hoje e placar do confronto |
| **Escalação** | Sugestão de titulares para cada um dos próximos 7 dias, respeitando as vagas |
| **Confronto** | Placar atual e projeção final contra o adversário da semana |
| **Calendário** | Jogos dos próximos 7 dias do seu elenco e de cada time da liga |
| **Estatísticas** | Tabela colorida por categoria: temporada e últimos 30, 15 e 7 dias |
| **Jogador** | Gráfico de fantasy points por jogo, com meta e filtros de casa/fora |
| **Livres** | Free agents e waivers, jogos em 7 dias e sugestões de quem pegar ou dispensar |
| **Trocas** | Simulação de troca com saldo por categoria e impacto na força dos times |
| **Minha liga** | Classificação, confrontos por semana e elencos dos adversários |
 
As abas **Meu time** e **Minha liga** se atualizam a cada 60 segundos. A aplicação apenas consulta dados: mudanças de elenco e escalação são feitas na ESPN.
 
### Como as estimativas são calculadas
 
- **Estimativa de 7 dias:** média de fantasy points do período × número de jogos, contando hoje.
- **Escalação:** maior soma de médias entre quem tem jogo, cabe nas vagas e não está fora ou suspenso.
- **Projeção do confronto:** placar atual + melhor escalação possível nos jogos ainda não iniciados. Confira o número de dias que faltam na semana.
- **Força na troca:** soma das maiores médias do elenco, até o número de titulares.
São estimativas e não consideram todos os fatores, como retorno de lesão.
 
---
 
## 🤖 Bot do Discord
 
| Comando | O que faz |
|---|---|
| `!nba` | Testa se o bot está online |
| `!jogos` | Jogos da NBA e placares |
| `!noticias` | Cinco notícias recentes |
| `!lesoes` | Lesões de uma lista de jogadores definida no código |
| `!classificacao` | Classificação das conferências |
| `!time Lakers` | Dados de um time da NBA |
| `!jogador Nikola Jokic` | Análise de um jogador |
| `!comparar Nikola Jokic \| Luka Doncic` | Compara dois jogadores |
| `!elenco` | Elenco do time Cavaleiros do Barra 23 |
| `!fantasy` | Resumo da liga e campanha do time |
| `!aovivo` | Pontuação ao vivo dos titulares, atualizada a cada 60 segundos |
| `!aovivo Nome do Time` | O mesmo, para outro time da liga |
| `!pararaovivo` | Encerra o acompanhamento no canal |
| `!troca Jogador 1, Jogador 2 \| Jogador 3` | Analisa uma troca: antes da barra você envia, depois recebe |
 
> No bot, o time principal e a lista de lesões estão fixos no código (`espnService.js`, `fantasy.js`, `aoVivo.js` e `lesoes.js`).
 
---
 
## ⚙️ Instalação
 
### Requisitos
 
- [Node.js](https://nodejs.org/) 20 ou mais recente
- Git
- Conta na ESPN com acesso à liga
- Para o bot: uma aplicação no [portal de desenvolvedores do Discord](https://discord.com/developers/applications), com **Message Content Intent** ativado e o bot adicionado ao servidor
### Passos
 
```bash
git clone https://github.com/AugustoLustosaAF/nba-fantasy-bot.git
cd nba-fantasy-bot
npm install
```
 
Crie um arquivo `.env` na raiz do projeto:
 
```env
# Necessário apenas para o bot
DISCORD_TOKEN=
 
# Liga da ESPN (necessário para as duas partes)
ESPN_S2=
ESPN_SWID=
ESPN_LEAGUE_ID=
ESPN_SEASON=2027
 
# Aplicação web (opcional)
HOST=127.0.0.1
PORT=3000
SENHA_APP=
```
 
| Variável | Descrição |
|---|---|
| `DISCORD_TOKEN` | Token do bot |
| `ESPN_S2` e `ESPN_SWID` | Cookies da sua sessão na ESPN. O `SWID` inclui as chaves `{ }` |
| `ESPN_LEAGUE_ID` | Número depois de `leagueId=` no endereço da liga |
| `ESPN_SEASON` | Ano em que a temporada termina: 2026-27 é `2027` |
| `HOST` | `127.0.0.1` só no próprio computador; `0.0.0.0` para outros aparelhos |
| `PORT` | Porta da aplicação (padrão 3000) |
| `SENHA_APP` | Senha de acesso. Obrigatória, com 12 caracteres ou mais, se `HOST` não for local. Evite `#` |
 
**Para encontrar os cookies:** entre em `fantasy.espn.com`, abra as ferramentas do navegador (`F12`) → **Application** → **Cookies** e copie os valores de `espn_s2` e `SWID`.
 
### Executar
 
```bash
npm run app   # aplicação em http://localhost:3000
npm run dev   # bot do Discord (em outro terminal)
```
 
Reinicie o processo depois de alterar o `.env`.
 
---
 
## 🌐 Acesso de outras pessoas
 
Defina sempre a `SENHA_APP` antes de abrir o acesso. No login do navegador, o usuário pode ser qualquer nome. Quem tiver a senha vê os dados da liga obtidos com a sua conta.
 
- **Mesma rede Wi-Fi:** use `HOST=0.0.0.0` e acesse `http://IP-DO-COMPUTADOR:3000`. Faça isso apenas em rede de confiança.
- **Túnel temporário:** com a aplicação rodando, execute `cloudflared tunnel --url http://localhost:3000`. Atenção: com `HOST` local, a aplicação não exige que a senha exista, então confira se o navegador a pede.
- **Hospedagem (por exemplo, Render):** comando de instalação `npm install`, comando de início `npm run app`. Cadastre as variáveis da ESPN, `HOST=0.0.0.0` e `SENHA_APP` no painel. Use somente HTTPS.
A hospedagem acima cobre apenas a aplicação web, não o bot.
 
---
 
## 📂 Estrutura
 
```text
├── public/                  # Telas da aplicação
│   ├── index.html
│   ├── app.js               # Navegação, Meu time e Minha liga
│   ├── analises.js          # Estatísticas, Jogador, Livres e Trocas
│   ├── planejamento.js      # Escalação, Confronto e Calendário
│   └── style.css
├── src/
│   ├── index.js             # Entrada do bot
│   ├── server.js            # Entrada da aplicação (API e senha)
│   ├── commands/            # Comandos do Discord
│   ├── services/
│   │   ├── ligaService.js       # Dados da liga para a aplicação
│   │   ├── espnService.js       # Dados da liga para o bot
│   │   ├── nbaPlayerService.js  # Análise de jogadores
│   │   └── nbaTeamService.js    # Classificação e times
│   └── utils/
├── .env.example
└── package.json
```
 
---
 
## 🛠️ Problemas comuns
 
| Mensagem | Solução |
|---|---|
| Configurações da ESPN ausentes no .env | Confira se o arquivo se chama `.env`, está na raiz e tem as quatro variáveis `ESPN_` |
| A ESPN recusou o acesso | Atualize `ESPN_S2` e `ESPN_SWID` |
| Liga não encontrada | Confira o ID e a temporada |
| `EADDRINUSE` | Altere `PORT` |
| `Used disallowed intents` | Ative **Message Content Intent** no portal do Discord |
 
---
 
## 🔐 Segurança
 
- Nunca envie o `.env`, o token ou os cookies ao GitHub ou em conversas.
- O `.env.example` deve ficar sem valores secretos.
- Se um segredo vazar, gere um novo token no Discord e encerre as sessões da ESPN.
## ℹ️ Observação
 
O projeto usa APIs da ESPN sem documentação oficial, que podem mudar sem aviso. Não é afiliado à ESPN nem à NBA.
 
---
 
## 👨‍💻 Desenvolvedor
 
**Augusto Lustosa** — [@AugustoLustosaAF](https://github.com/AugustoLustosaAF)
 