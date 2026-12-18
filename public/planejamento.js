// Telas de planejamento: Escalação, Confronto e Calendário.
// Usa api, esc, num, placar e STATUS de app.js.
const Planejamento = (() => {
  const FORA = ['OUT', 'SUSPENSION', 'INJURY_RESERVE'];
  const DUVIDA = ['DAY_TO_DAY', 'QUESTIONABLE', 'DOUBTFUL'];
  const SAUDAVEL = ['ACTIVE', 'NORMAL'];
  const estado = { ajuste: 'sim', periodo: 'temporada', dia: 0, ate: null, semanaConf: null, semanaCal: null };
  const SETE = 7; // calendário e escalação mostram só 7 dias

  // Média do período escolhido; sem jogos no período, usa a da temporada.
  const media = j => j.periodos[estado.periodo]?.fpts ?? j.periodos.temporada?.fpts ?? null;
  // Quanto da média esperamos de quem está em dúvida e de quem vem jogando menos minutos.
  const FATOR_STATUS = { DOUBTFUL: 0.5, QUESTIONABLE: 0.75, DAY_TO_DAY: 0.85 };
  const fatorStatus = j => FATOR_STATUS[j.status] ?? 1;
  const fatorMinutos = j => {
    const temporada = j.periodos.temporada?.min;
    const recente = j.periodos.d7?.min;
    return temporada && recente ? Math.min(1, Math.max(0.7, recente / temporada)) : 1;
  };
  const esperado = (j, base) => base === null || base === undefined ? null
    : estado.ajuste === 'nao' ? base : base * fatorStatus(j) * fatorMinutos(j);
  const peso = j => esperado(j, media(j));

  // Vagas em que cada posição pode jogar, quando a ESPN não informa (jogadores livres).
  const VAGAS_POR_POSICAO = { PG: [0, 5, 8, 11], SG: [1, 5, 7, 8, 11], SF: [2, 6, 7, 8, 11], PF: [3, 6, 9, 10, 11], C: [4, 9, 10, 11] };
  const podeJogar = (j, vaga) => (j.elegiveis?.length ? j.elegiveis : VAGAS_POR_POSICAO[j.posicao] || [11]).includes(vaga);

  const comecou = jogo => Date.parse(jogo.inicio) <= Date.now();
  const nomeDia = data => new Date(`${data}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' });
  const opcoes = (lista, atual) => lista.map(([v, texto]) =>
    `<option value="${v}" ${String(v) === String(atual) ? 'selected' : ''}>${esc(texto)}</option>`).join('');
  const campo = (id, rotulo, lista, atual = estado[id]) =>
    `<label>${rotulo} <select data-plano="${id}">${opcoes(lista, atual)}</select></label>`;
  const campoPeriodo = () => campo('periodo', 'Médias',
    [['temporada', 'Temporada'], ['d30', '30 dias'], ['d15', '15 dias'], ['d7', '7 dias']]);
  const aviso = j => j.status === 'ACTIVE' || j.status === 'NORMAL' ? ''
    : `<span class="status">${esc(STATUS[j.status] || j.status)}</span>`;

  // Escolhe quem escalar em um dia, buscando a maior soma de médias que cabe nas vagas.
  function melhorEscalacao(elenco, vagas, dia, pesoDe = peso) {
    const lugares = vagas.flatMap(v => Array.from({ length: v.quantidade }, () => ({ ...v, jogador: null, travado: false })));
    const candidatos = [];

    for (const j of elenco) {
      const jogo = j.agenda?.[dia];
      if (!jogo || j.vaga === 'IR') continue;

      // Depois que o jogo começa, a ESPN não deixa mudar o jogador de lugar.
      if (comecou(jogo)) {
        const lugar = j.titular && lugares.find(l => l.id === j.ordem && !l.jogador);
        if (lugar) Object.assign(lugar, { jogador: j, travado: true });
        continue;
      }
      if (!FORA.includes(j.status) && pesoDe(j) > 0) candidatos.push(j);
    }

    // Coloca o jogador em uma vaga, remanejando quem já está escalado se preciso.
    function encaixar(j, vistos) {
      for (const lugar of lugares) {
        if (lugar.travado || vistos.has(lugar) || !podeJogar(j, lugar.id)) continue;
        vistos.add(lugar);
        if (!lugar.jogador || encaixar(lugar.jogador, vistos)) {
          lugar.jogador = j;
          return true;
        }
      }
      return false;
    }

    // Do maior para o menor: cada um entra se existir um arranjo que o comporte.
    const sobraram = candidatos.sort((a, b) => pesoDe(b) - pesoDe(a)).filter(j => !encaixar(j, new Set()));
    // Soma só os jogos que ainda não começaram.
    const total = lugares.reduce((s, l) => s + (l.jogador && !l.travado ? pesoDe(l.jogador) : 0), 0);

    return { lugares, sobraram, total };
  }

  // Soma das melhores escalações dos próximos 7 dias.
  function valorSemanal(elenco, vagas, pesoDe = peso) {
    let total = 0;
    for (let dia = 0; dia < SETE; dia++) total += melhorEscalacao(elenco, vagas, dia, pesoDe).total;
    return total;
  }

  // Dias com vaga de titular parada e quem poderia ocupá-la entre os livres.
  async function vagasParadas(dados, meu) {
    const dias = dados.dias.slice(0, SETE);
    const parados = dias.map((data, i) => ({
      data, i, vazias: melhorEscalacao(meu.elenco, dados.vagas, i).lugares.filter(l => !l.jogador && !l.travado)
    })).filter(x => x.vazias.length);

    if (!parados.length) return '<h2>Vagas paradas na semana</h2><p>Nenhum dia com vaga de titular sem jogador.</p>';

    let livres = [];
    try {
      livres = await api('/api/livres');
    } catch { /* sem livres, só mostra os dias */ }

    const itens = parados.map(({ data, i, vazias }) => {
      const opcoes = livres
        .filter(j => j.agenda?.[i] && !FORA.includes(j.status) && peso(j) > 0 &&
          vazias.some(vaga => podeJogar(j, vaga.id)) && !(i === 0 && comecou(j.agenda[0])))
        .sort((a, b) => peso(b) - peso(a)).slice(0, 3);

      return `<li><div><strong>${i ? nomeDia(data) : 'Hoje'}</strong> · ${vazias.length} vaga(s): ${esc(vazias.map(v => v.nome).join(', '))}
        <small class="linha2">${opcoes.length ? 'Livres que jogam: ' + opcoes.map(j =>
          `${esc(j.nome)} (${esc(j.posicao)}, ${esc(j.agenda[i].adversario)}, ${num(peso(j))}${j.waivers ? ', waivers' : ''})`).join(' · ')
          : 'Nenhum livre elegível joga neste dia.'}</small></div></li>`;
    }).join('');

    return `<h2>Vagas paradas na semana</h2><ul class="elenco">${itens}</ul>
      <p><small>Dias em que sobra vaga de titular porque ninguém do seu elenco joga ou cabe nela. Pegar um livre custa uma vaga no elenco: confira a aba Livres.</small></p>`;
  }

  async function telaEscalacao(dados, meu) {
    const dia = estado.dia;
    const { lugares, sobraram, total } = melhorEscalacao(meu.elenco, dados.vagas, dia);
    const escalados = new Set(lugares.filter(l => l.jogador).map(l => l.jogador.id));
    const jogo = j => j.agenda[dia];

    // As trocas em relação à ESPN só fazem sentido para o dia de hoje.
    let mudancas = '';
    if (dia === 0) {
      const entrar = meu.elenco.filter(j => !j.titular && escalados.has(j.id));
      const sair = meu.elenco.filter(j => j.titular && !escalados.has(j.id) && !(jogo(j) && comecou(jogo(j))));
      const lista = jogadores => jogadores.map(j => esc(j.nome)).join(', ') || 'ninguém';
      mudancas = `<section class="placar"><p><strong class="sobe">Colocar de titular:</strong> ${lista(entrar)}</p>
        <p><strong class="desce">Pode ir para o banco:</strong> ${lista(sair)}</p></section>`;
    }

    const linhas = lugares.map(l => {
      const j = l.jogador;
      return `<li><span class="vaga">${esc(l.nome)}</span>${j ? `<div><strong>${esc(j.nome)}</strong> ${aviso(j)}
        <small>${esc(jogo(j).adversario)}${l.travado ? ' · jogo já começou' : ''}${peso(j) !== media(j) && !l.travado ? ` · média ${num(media(j))}` : ''}</small></div><b>${num(l.travado ? media(j) : peso(j))}</b>`
        : '<div><small>Vaga sem jogador disponível</small></div>'}</li>`;
    }).join('');

    return `<div class="filtros">${campo('dia', 'Dia', dados.dias.slice(0, SETE).map((d, i) => [i, i ? nomeDia(d) : 'Hoje']))}${campoPeriodo()}
      ${campo('ajuste', 'Descontar lesões e minutos', [['sim', 'Sim'], ['nao', 'Não']])}</div>
      ${mudancas}
      <h2>Escalação sugerida · ${num(total)} FPTS esperados</h2>
      <ul class="elenco">${linhas}</ul>
      ${sobraram.length ? `<h2>Jogam, mas não couberam</h2><p>${sobraram.map(j => `${esc(j.nome)} (${num(peso(j))})`).join(', ')}</p>` : ''}
      <p><small>Considera dia de jogo, vagas permitidas e média. Quem está fora ou suspenso não entra. Com o desconto ligado, em dúvida vale 85% (day-to-day), 75% (questionable) ou 50% (doubtful) da média, e quem joga menos minutos nos últimos 7 dias que na temporada perde até 30%. Confira o status final antes do jogo.</small></p>
      ${await vagasParadas(dados, meu)}`;
  }

  function telaAlertas(dados, meu) {
    const joga = j => j.agenda?.[0];
    const iniciou = j => joga(j) && comecou(joga(j));
    const hora = j => new Date(joga(j).inicio).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const titulares = meu.elenco.filter(j => j.titular);

    const fora = titulares.filter(j => joga(j) && FORA.includes(j.status) && !iniciou(j));
    const duvidas = titulares.filter(j => joga(j) && DUVIDA.includes(j.status) && !iniciou(j));
    const irSaudavel = meu.elenco.filter(j => j.vaga === 'IR' && SAUDAVEL.includes(j.status));

    const { lugares } = melhorEscalacao(meu.elenco, dados.vagas, 0);
    const escalados = new Set(lugares.filter(l => l.jogador).map(l => l.jogador.id));
    const entrar = meu.elenco.filter(j => !j.titular && escalados.has(j.id));
    const sair = titulares.filter(j => !escalados.has(j.id) && !iniciou(j) && !fora.includes(j) && !(joga(j) && !FORA.includes(j.status)));
    const motivo = j => FORA.includes(j.status) ? STATUS[j.status] || 'Fora' : !joga(j) ? 'sem jogo hoje' : 'melhor opção no banco';

    const lista = (itens, texto) => itens.length
      ? `<ul class="alertas">${itens.map(j => `<li>${botaoNome(j)} <small>${esc(texto(j))}</small></li>`).join('')}</ul>` : '';
    const botaoNome = j => `<strong>${esc(j.nome)}</strong>`;
    const bloco = (titulo, classe, itens, texto) => itens.length
      ? `<section class="placar"><h2 class="${classe}">${titulo} (${itens.length})</h2>${lista(itens, texto)}</section>` : '';

    const primeiros = meu.elenco.filter(j => joga(j) && !iniciou(j)).map(j => Date.parse(joga(j).inicio)).sort((a, b) => a - b);
    const total = fora.length + duvidas.length + irSaudavel.length + entrar.length;

    return `<p>${titulares.filter(joga).length} de ${titulares.length} titulares têm jogo hoje.
      ${primeiros.length ? `Primeiro jogo do seu time às <strong>${new Date(primeiros[0]).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</strong>: faça as mudanças antes.` : 'Nenhum jogo do seu time ainda por começar hoje.'}</p>
      ${total ? '' : '<p class="sobe">Nenhum alerta. Sua escalação de hoje está em ordem.</p>'}
      ${bloco('Titular fora com jogo hoje', 'desce', fora, j => `${motivo(j).toLowerCase()}: tire da escalação`)}
      ${bloco('Titular em dúvida com jogo hoje', 'alerta', duvidas, j => `${(STATUS[j.status] || 'dúvida').toLowerCase()}, jogo às ${hora(j)}: confira o status antes`)}
      ${bloco('Saudável no IR', 'alerta', irSaudavel, () => 'libere a vaga do IR')}
      ${bloco('Coloque de titular', 'sobe', entrar, j => `joga ${joga(j).adversario}`)}
      ${bloco('Pode ir para o banco', 'alerta', sair, j => motivo(j))}
      <p><small>Os status vêm da ESPN e mudam perto do jogo. Esta aba se atualiza a cada minuto. Quem já está em quadra não é listado, porque a ESPN trava a escalação.</small></p>`;
  }

  // Dias de hoje até domingo, no calendário usado pela ESPN.
  function diasAteDomingo(dados) {
    const semana = new Date(`${dados.dias[0]}T12:00:00`).getDay();
    return semana === 0 ? 1 : 8 - semana;
  }

  async function telaConfronto(dados, meu) {
    const atual = await api('/api/liga');
    const semana = estado.semanaConf && atual.semanas.includes(estado.semanaConf) ? estado.semanaConf : atual.semanaAtual;
    const liga = semana === atual.semanaAtual ? atual : await api(`/api/liga?semana=${semana}`);
    const seletor = campo('semanaConf', 'Semana', atual.semanas.map(s =>
      [s, `Semana ${s}${s === atual.semanaAtual ? ' (atual)' : s === atual.semanaAtual + 1 ? ' (próxima)' : ''}`]), semana);

    const confronto = liga.confrontos.find(c => c.casa?.id === meu.id || c.fora?.id === meu.id);
    if (!confronto) return `<div class="filtros">${seletor}</div><p>Não há confronto para o seu time nesta semana.</p>`;

    const souCasa = confronto.casa?.id === meu.id;
    const eu = souCasa ? confronto.casa : confronto.fora;
    const ele = souCasa ? confronto.fora : confronto.casa;
    if (!ele) return `<div class="filtros">${seletor}</div><p>Seu time está de folga nesta semana.</p>`;
    if (confronto.encerrado || semana < atual.semanaAtual) {
      return `<div class="filtros">${seletor}</div><p>Este confronto já terminou.</p>${placar(confronto)}`;
    }

    const proxima = semana === atual.semanaAtual + 1;
    if (semana > atual.semanaAtual + 1) {
      return `<div class="filtros">${seletor}</div><h2>Adversário</h2>${placar(confronto)}
        <p><small>A projeção só está disponível para a semana atual e a próxima, pois o calendário cobre 14 dias.</small></p>`;
    }

    const adversario = dados.times.find(t => t.id === ele.id);
    // Semana atual: de hoje até domingo. Próxima: os 7 dias depois do domingo.
    const inicio = proxima ? diasAteDomingo(dados) : 0;
    const ate = proxima ? SETE : Math.min(estado.ate ?? diasAteDomingo(dados), SETE);
    const dias = dados.dias.slice(inicio, inicio + ate);
    if (dias.length < ate) return `<div class="filtros">${seletor}</div><p class="alerta">Calendário da NBA incompleto. Tente de novo em instantes.</p>`;

    const projetar = time => dias.map((_, i) => melhorEscalacao(time.elenco, dados.vagas, inicio + i));
    const meus = projetar(meu);
    const deles = projetar(adversario);
    const soma = lista => lista.reduce((s, d) => s + d.total, 0);
    const quantos = d => d.lugares.filter(l => l.jogador && !l.travado).length;
    const finalMeu = eu.pontos + soma(meus);
    const finalDele = ele.pontos + soma(deles);
    const diferenca = finalMeu - finalDele;

    const linhas = dias.map((d, i) => `<tr><th>${inicio + i ? nomeDia(d) : 'Hoje'}</th>
      <td>${quantos(meus[i])} · ${num(meus[i].total)}</td><td>${quantos(deles[i])} · ${num(deles[i].total)}</td></tr>`).join('');

    const diasQueFaltam = proxima ? '' : campo('ate', 'Dias que faltam',
      dados.dias.slice(0, SETE).map((d, i) => [i + 1, `${i + 1} (até ${nomeDia(d)})`]), ate);

    return `<div class="filtros">${seletor}${diasQueFaltam}${campoPeriodo()}</div>
      <h2>${proxima ? 'Adversário' : 'Placar atual'}</h2>${placar(confronto)}
      <h2>Projeção final</h2>${placar({ casa: { nome: eu.nome, pontos: finalMeu }, fora: { nome: ele.nome, pontos: finalDele } })}
      <p class="${diferenca >= 0 ? 'sobe' : 'desce'}">${diferenca >= 0 ? 'Você está à frente' : 'Você está atrás'} por ${num(Math.abs(diferenca))} na projeção.</p>
      <div class="rolagem"><table><thead><tr><th>Dia</th><th>Você (jogadores · FPTS)</th><th>Adversário</th></tr></thead><tbody>${linhas}</tbody></table></div>
      <p><small>Projeção = placar atual + melhor escalação possível de cada time nos jogos que ainda não começaram.${proxima ? ' Para a próxima semana, usa os elencos de hoje e considera a semana de segunda a domingo.' : ''} É uma estimativa.</small></p>`;
  }

  // Semanas anteriores: confrontos e quantos titulares de cada time tinham jogo em cada dia.
  async function telaHistorico(meu, seletor, semana) {
    let h;
    try {
      h = await api(`/api/historico?semana=${semana}`);
    } catch (erro) {
      return `<div class="filtros">${seletor}</div><p class="alerta">${esc(erro.message)}</p>`;
    }

    const nomes = new Map(h.times.map(t => [t.id, t.nome]));
    const placares = h.confrontos.map(c => placar(c)).join('') || '<p>Sem confrontos nesta semana.</p>';
    const cabecalho = h.dias.map(d => `<th>${nomeDia(d.data)}</th>`).join('');

    const linhas = h.times.map(t => {
      const dias = h.dias.map(d => d.times.find(x => x.id === t.id)?.jogaram ?? 0);
      return { t, dias, total: dias.reduce((s, v) => s + v, 0) };
    }).sort((a, b) => b.total - a.total).map(x =>
      `<tr class="${x.t.id === meu.id ? 'marcada' : ''}"><th>${esc(nomes.get(x.t.id))}</th>${x.dias.map(v => `<td>${v}</td>`).join('')}<td><strong>${x.total}</strong></td></tr>`).join('');

    return `<div class="filtros">${seletor}</div>
      <h2>Confrontos da semana ${h.semana}</h2>${placares}
      <h2>Jogadores com partida, por time da liga</h2>
      <div class="rolagem"><table class="agenda"><thead><tr><th>Time</th>${cabecalho}<th>Total</th></tr></thead><tbody>${linhas}</tbody></table></div>
      <p><small>Conta os titulares escalados em cada dia (fora banco e IR) cujo time da NBA tinha jogo. Não confirma minutos jogados.</small></p>`;
  }

  // Semana atual (a partir de hoje) ou semanas seguintes (elencos de hoje).
  async function telaCalendario(dados, meu) {
    const liga0 = await api('/api/liga');
    const atual = liga0.semanaAtual;
    const semana = liga0.semanas.includes(estado.semanaCal) ? estado.semanaCal : atual;
    const seletor = campo('semanaCal', 'Semana', liga0.semanas.map(s =>
      [s, `Semana ${s}${s === atual ? ' (atual)' : s === atual + 1 ? ' (próxima)' : ''}`]), semana);

    if (semana < atual) return telaHistorico(meu, seletor, semana);

    // A semana inteira (segunda a domingo), sem misturar com a seguinte.
    let futura;
    try {
      futura = await api(`/api/semana?semana=${semana}`);
    } catch (erro) {
      return `<div class="filtros">${seletor}</div><p class="alerta">${esc(erro.message)}</p>`;
    }
    const datas = futura.dias.map(d => d.data);
    const hoje = dados.dias[0];
    const agendaDe = j => futura.dias.map(d => d.times[j.timeNba] || null);
    const titulo = `Meu time na semana ${semana}${semana === atual ? ' (atual)' : ''}`;
    if (!datas.length) return `<div class="filtros">${seletor}</div><p class="alerta">Não foi possível consultar o calendário da NBA. Tente de novo em instantes.</p>`;

    const passou = i => datas[i] < hoje ? ' passou' : '';
    const jogos = j => agendaDe(j).filter(Boolean).length;
    const elenco = [...meu.elenco].sort((a, b) => jogos(b) - jogos(a) || media(b) - media(a));
    const totais = time => datas.map((_, i) => time.elenco.filter(j => j.vaga !== 'IR' && agendaDe(j)[i]).length);
    const cabecalho = datas.map((d, i) => `<th class="${passou(i).trim()}">${d === hoje ? 'Hoje' : nomeDia(d)}</th>`).join('');

    const linhas = elenco.map(j => `<tr><th>${esc(j.nome)} ${aviso(j)}${j.vaga === 'IR' ? ' <small>IR</small>' : ''}</th>
      ${agendaDe(j).map((g, i) => g ? `<td class="joga${passou(i)}">${esc(g.adversario)}</td>` : `<td class="${passou(i).trim()}">–</td>`).join('')}<td><strong>${jogos(j)}</strong></td></tr>`).join('');

    const liga = dados.times.map(t => ({ t, dias: totais(t) }))
      .map(x => ({ ...x, total: x.dias.reduce((s, v) => s + v, 0) }))
      .sort((a, b) => b.total - a.total)
      .map(x => `<tr class="${x.t.id === meu.id ? 'marcada' : ''}"><th>${esc(x.t.nome)}</th>${x.dias.map((v, i) => `<td class="${passou(i).trim()}">${v}</td>`).join('')}<td><strong>${x.total}</strong></td></tr>`).join('');

    const tabela = (rotulo, corpo) => `<div class="rolagem"><table class="agenda"><thead><tr><th>${rotulo}</th>${cabecalho}<th>Total</th></tr></thead><tbody>${corpo}</tbody></table></div>`;

    return `<div class="filtros">${seletor}</div><h2>${titulo}</h2>${tabela('Jogador', linhas)}
      <h2>Jogadores com partida, por time da liga</h2>${tabela('Time', liga)}
      <p><small>Semana de segunda a domingo. Os totais não contam quem está no IR, incluem lesionados e usam os elencos de hoje, inclusive nos dias que já passaram (em cinza).</small></p>`;
  }

  return {
    telas: ['alertas', 'escalacao', 'confronto', 'calendario'],

    async tela(aba, meuId) {
      const dados = await api('/api/elencos');
      const meu = dados.times.find(t => t.id === meuId);
      if (!meu) return '<p>Escolha o seu time.</p>';
      if (aba !== 'calendario' && !dados.dias.length) return '<p class="alerta">Não foi possível consultar o calendário da NBA. Tente de novo em instantes.</p>';
      if (aba === 'alertas') return telaAlertas(dados, meu);
      if (aba === 'escalacao') return telaEscalacao(dados, meu);
      if (aba === 'confronto') return telaConfronto(dados, meu);
      return telaCalendario(dados, meu);
    },

    mudanca(alvo) {
      const nome = alvo.dataset.plano;
      if (nome) estado[nome] = nome === 'periodo' || nome === 'ajuste' ? alvo.value : Number(alvo.value);
      if (nome === 'semanaConf') estado.ate = null;
    },

    melhorEscalacao,
    valorSemanal,
    esperado
  };
})();
