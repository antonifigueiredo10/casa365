/* Casa365: página de entrada, casas modelo e desenho da planta. Usa h, nf, R$, grava, pinta do app.js. */
/* q: [tipo, nome, x, y, largura, comprimento, centro y do nome, centro x], medidas internas em metros.
   d: vãos de porta [x, y, sentido, lado que abre; 0 = passagem sem porta, que o cálculo não conta].
   j: janelas [cômodo, sentido, parede, centro]; a largura vem do cálculo, para o desenho bater com a lista. */
const MODELOS = [
  { k: 1, nome: '1 quarto', L: 6, C: 7, q: [['quarto', 'Quarto', .15, .15, 3, 3.2], ['lavanderia', 'Lavanderia', 3.3, .15, 2.55, 1.4, , 4.15], ['cozinha', 'Cozinha', 3.3, 1.7, 2.55, 3.1], ['sala', 'Sala', .15, 3.5, 3, 3.35], ['banheiro', 'Banheiro', 3.3, 4.95, 2.55, 1.9, 5.5, 4.75]],
    d: [[2.2, 3.35, 'h', -1], [3.4, 1.55, 'h', 0], [3.15, 3.7, 'v', 0], [3.15, 5.9, 'v', 1], [.3, 6.85, 'h', -1], [5.85, .4, 'v', -1]], j: [['Quarto', 'h', 0, 1.65], ['Lavanderia', 'h', 0, 4.2], ['Cozinha', 'v', 5.85, 3.25], ['Sala', 'h', 6.85, 2.2], ['Banheiro', 'v', 5.85, 5.9]] },
  { k: 2, nome: '2 quartos', L: 7, C: 9, q: [['lavanderia', 'Lavanderia', .15, .15, 3.5, 1.6, , 2.05], ['cozinha', 'Cozinha', .15, 1.9, 3.5, 2.55], ['sala', 'Sala', .15, 4.6, 3.5, 4.25], ['quarto', 'Quarto 1', 3.8, .15, 3.05, 3.2], ['corredor', 'Corredor', 3.8, 3.5, 1.1, 2], ['banheiro', 'Banheiro', 5.05, 3.5, 1.8, 2, 4.05], ['quarto', 'Quarto 2', 3.8, 5.65, 3.05, 3.2]],
    d: [[2.6, 1.75, 'h', 0], [.6, 4.45, 'h', 0], [3.65, 4.65, 'v', 0], [3.95, 3.35, 'h', -1], [4.9, 4.6, 'v', 1], [3.95, 5.5, 'h', 1], [.4, 8.85, 'h', -1], [0, .5, 'v', 1]], j: [['Lavanderia', 'h', 0, 2], ['Cozinha', 'v', 0, 3.1], ['Sala', 'v', 0, 6.3], ['Sala', 'h', 8.85, 2.45], ['Quarto 1', 'h', 0, 5.3], ['Banheiro', 'v', 6.85, 4.2], ['Quarto 2', 'h', 8.85, 5.3]] },
  { k: 3, nome: '3 quartos', L: 9, C: 10, q: [['lavanderia', 'Lavanderia', .15, .15, 4.3, 1.7], ['cozinha', 'Cozinha', .15, 2, 4.3, 3.2], ['sala', 'Sala', .15, 5.35, 4.3, 4.5], ['quarto', 'Suíte', 4.6, .15, 2.7, 2.95, 1.2], ['banheiro', 'Banho suíte', 7.45, .15, 1.4, 2.95], ['corredor', 'Corredor', 4.6, 3.25, 1, 6.6], ['quarto', 'Quarto 2', 5.75, 3.25, 3.1, 2.5, 4.8], ['banheiro', 'Banheiro', 5.75, 5.9, 3.1, 1.3, , 7.6], ['quarto', 'Quarto 3', 5.75, 7.35, 3.1, 2.5, 8.9]],
    d: [[3.3, 1.85, 'h', 0], [.6, 5.2, 'h', 0], [4.45, 5.6, 'v', 0], [4.7, 3.1, 'h', -1], [7.3, 2.2, 'v', -1], [5.6, 3.4, 'v', 1], [5.6, 6.1, 'v', 1], [5.6, 7.5, 'v', 1], [.4, 9.85, 'h', -1], [0, .5, 'v', 1]], j: [['Lavanderia', 'h', 0, 2.3], ['Cozinha', 'v', 0, 3.6], ['Sala', 'v', 0, 7.3], ['Sala', 'h', 9.85, 2.8], ['Suíte', 'h', 0, 5.9], ['Banho suíte', 'h', 0, 8.15], ['Quarto 2', 'v', 8.85, 4.5], ['Banheiro', 'v', 8.85, 6.55], ['Quarto 3', 'v', 8.85, 8.6]] },
];
const medModelo = (m, id = () => 'x') => ({ pd: '2,80', L: nfm(m.L), C: nfm(m.C), per: '', op: {}, comodos: m.q.map(([tipo, nome, , , larg, comp]) => ({ id: id(), tipo, nome, larg, comp })) });
const nfm = v => v.toFixed(2).replace('.', ',');
/* cada janela com a largura que o cálculo mandou comprar */
function janelas(m) { const v = calcula(medModelo(m)).vaos.slice(); return m.j.map(([nome, s, p, c]) => { const w = v.splice(v.findIndex(z => z.nome === nome), 1)[0].larg; return s === 'h' ? [c - w / 2, p, s, w] : [p, c - w / 2, s, w]; }); }
if (typeof module !== 'undefined') module.exports = { MODELOS, medModelo, janelas };

/* ===== desenho da planta ===== */
function desenhoCasa(m, cotas) {
  const L = m.L, C = m.C, e = .15, f = Math.max(L, C) * .036, mg = cotas ? f * 2.5 : .06, n1 = v => nfm(v);
  const ret = (x, y, w, z) => `M${x} ${y}h${w}v${z}h${-w}z`;
  const porta = ([x, y, s, l]) => {
    const v = .8, fx = s === 'h' ? `<rect class="vao" x="${x}" y="${y - .01}" width="${v}" height="${e + .02}"/>` : `<rect class="vao" x="${x - .01}" y="${y}" width="${e + .02}" height="${v}"/>`;
    if (!l) return fx;
    if (s === 'h') { const b = l > 0 ? y + e : y; return fx + `<path class="arco" d="M${x} ${b}v${l * v}A${v} ${v} 0 0 ${l > 0 ? 0 : 1} ${x + v} ${b}"/>`; }
    const b = l > 0 ? x + e : x; return fx + `<path class="arco" d="M${b} ${y}h${l * v}A${v} ${v} 0 0 ${l > 0 ? 1 : 0} ${b} ${y + v}"/>`;
  };
  const janela = ([x, y, s, v]) => s === 'h' ? `<rect class="vao" x="${x}" y="${y - .01}" width="${v}" height="${e + .02}"/><path class="jan" d="M${x} ${y + .03}h${v}M${x} ${y + e - .03}h${v}"/>` : `<rect class="vao" x="${x - .01}" y="${y}" width="${e + .02}" height="${v}"/><path class="jan" d="M${x + .03} ${y}v${v}M${x + e - .03} ${y}v${v}"/>`;
  const rot = ([t, nome, x, y, w, z, ly, lx]) => {
    const cx = lx || x + w / 2, cy = ly || y + z / 2, gira = w < 1.3 || (w < 1.6 && z > 2.6), cabe = gira ? w > 1.3 : z > f * 3;
    return `<g transform="translate(${cx} ${cy})${gira ? ' rotate(-90)' : ''}"><text font-size="${f}" y="${cabe ? -f * .1 : f * .35}">${nome}</text>${cabe ? `<text class="md" font-size="${f * .94}" y="${f * 1.12}">${n1(w)} × ${n1(z)}</text>` : ''}</g>`;
  };
  const cota = cotas ? `<g class="cota"><path d="M0 ${-f * 1.1}h${L}M0 ${-f * 1.6}v${f}M${L} ${-f * 1.6}v${f}M${L + f * 1.1} 0v${C}M${L + f * .6} 0h${f}M${L + f * .6} ${C}h${f}"/><text font-size="${f}" x="${L / 2}" y="${-f * 1.5}">${n1(L)} m</text><text font-size="${f}" transform="translate(${L + f * 2.2} ${C / 2}) rotate(-90)">${n1(C)} m</text></g>` : '';
  return `<svg class="casa" viewBox="${-(cotas ? .06 : mg)} ${-mg} ${L + mg + .06} ${C + mg + .06}" role="img" aria-label="Planta de uma casa de ${m.nome}, ${n1(L)} por ${n1(C)} metros"><g class="comodos">${m.q.map(([t, , x, y, w, z]) => `<rect class="c-${t}" x="${x}" y="${y}" width="${w}" height="${z}"/>`).join('')}</g><path class="parede" fill-rule="evenodd" d="${ret(0, 0, L, C)}${m.q.map(q => ret(q[2], q[3], q[4], q[5])).join('')}"/>${m.d.map(porta).join('')}${janelas(m).map(janela).join('')}${m.q.map(rot).join('')}${cota}</svg>`;
}
const modeloDe = med => MODELOS.find(m => m.q.length === med.comodos.length && m.q.every(q => med.comodos.some(c => c.nome === q[1] && c.larg === q[4] && c.comp === q[5])));
function usaModelo(m) {
  let o = obra(); if (o.med.comodos.length || o.itens.length) { D.obras.push(o = nova('Casa de ' + m.nome)); D.atual = o.id; }
  o.med = medModelo(m, uid); grava(); if (rota().a === 'medidas') { pinta(); scrollTo(0, 0); } else location.hash = '#/medidas'; toast('Casa de ' + m.nome + ' pronta. Agora ajuste as medidas para a sua.');
}

const maquete = m => `<img class="maq" src="casa${m.k}.webp" alt="Maquete de uma casa de ${m.nome}, vista de cima, sem o telhado" width="1100" height="980">`;

/* ===== ícones ===== */
const ICO = {
  tijolo: '<path d="M3 9l9-4 9 4v7l-9 4-9-4zM3 9l9 4 9-4M12 13v7M7 7.3l9 4M16.500 7.200l-9 4"/>', saco: '<path d="M7 4h10l-1.500 3c3 3 3.500 9 1.500 13H7C5 16 5.500 10 8.500 7zM8.500 7h7M9.500 13h5"/>', areia: '<path d="M2 19h20L15 8l-3 3-2-2zM8 15h.01M12 16h.01M15 13h.01"/>',
  telha: '<path d="M2 13 12 5l10 8M5 12v7h14v-7M8 19v-4a2 2 0 0 1 4 0v4M12 15a2 2 0 0 1 4 0v4"/>', piso: '<path d="M4 4h16v16H4zM12 4v16M4 12h16"/>', tinta: '<path d="M4 4h14v5H4zM18 6h3v5h-9v3M10.500 14h3v7h-3z"/>', raio: '<path d="M13 2 5 13h6l-1 9 8-11h-6z"/>', gota: '<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/>',
  porta: '<path d="M6 21V3h12v18M3 21h18M14.500 12h.01"/>', viga: '<path d="M5 4h14M5 20h14M9 4v16M15 4v16M9 8h6M9 12h6M9 16h6"/>', caixa: '<path d="M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8"/>', seta: '<path d="M5 12h14M13 6l6 6-6 6"/>', planta: '<path d="M4 4h16v16H4zM4 11h7M11 4v10M11 18v2M15 11h5"/>', ok: '<path d="M5 12.500l4.500 4.500L19 7.500"/>', troca: '<path d="M8 10l4-4 4 4M8 14l4 4 4-4"/>', caminhao: '<path d="M2 6h12v10H2zM14 10h4l3 3v3h-7M6.500 19a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3zM17.500 19a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3z"/>', trena: '<path d="M3 8h18v8H3zM7 8v4M11 8v3M15 8v4M19 8v3"/>', papel: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>', celular: '<path d="M7 2h10v20H7zM11 18h2"/>',
};
const ico = k => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICO[k]}</svg>`;
const ICAT = { 'Fundação e estrutura': 'viga', Paredes: 'tijolo', 'Reboco e massa': 'saco', Cobertura: 'telha', 'Piso e revestimento': 'piso', Pintura: 'tinta', 'Elétrica': 'raio', 'Hidráulica': 'gota', 'Portas e janelas': 'porta' };
const icoCat = c => `<span class="ic">${ico(ICAT[c] || 'caixa')}</span>`;
const LOGO = '<svg class="logo" viewBox="0 0 34 34" aria-hidden="true"><rect width="34" height="34" rx="9" fill="#0f2a44"/><path d="M8.500 25V15L17 8l8.500 7v10z" fill="none" stroke="#fff" stroke-width="2.300" stroke-linejoin="round"/><path d="M14.200 25v-6h5.600v6z" fill="#f07a28"/></svg>';

/* ===== página de entrada ===== */
const EX = { lojas: [['Loja A', 80], ['Loja B', 60], ['Loja C', 90]], itens: [['Cimento', 50, 'sacos', 'saco', [36.9, 34.5, 35.8]], ['Tijolo', 3000, 'un', 'tijolo', [.98, 1.05, .89]], ['Telha', 1500, 'un', 'telha', [2.1, 1.95, 2.3]]] };
function contaExemplo() {
  const tot = ix => { let t = 0; const us = new Set(); for (const i of EX.itens) { const b = ix.reduce((a, l) => i[4][l] < i[4][a] ? l : a); t += i[1] * i[4][b]; us.add(b); } return { t: t + [...us].reduce((s, l) => s + EX.lojas[l][1], 0), us }; };
  const comb = []; for (let b = 1; b < 8; b++) comb.push(tot([0, 1, 2].filter(i => b >> i & 1)));
  const melhor = comb.reduce((a, b) => b.t < a.t ? b : a), so = [0, 1, 2].map(i => [i, tot([i]).t]).sort((a, b) => a[1] - b[1])[0];
  return { melhor, so };
}
const NOTINHA = [['tijolo9', 'tijolo', 'Tijolo 8 furos', 'un'], ['cimento', 'saco', 'Cimento, 50 kg', 'sacos'], ['areia', 'areia', 'Areia média', 'm³'], ['telha', 'telha', 'Telha cerâmica', 'un'], ['piso', 'piso', 'Piso cerâmico', 'm²'], ['tintai', 'tinta', 'Tinta interna, 18 L', 'latas']];
let modSite = 2;
function pintaSite(volta) {
  const x = contaExemplo(), arq = c => `<label class="btn ${c}">${ico('planta')}Mandar minha planta<input type="file" class="oculto arqs" accept="image/*,application/pdf"></label>`;
  $('#root').innerHTML = `<div class="site">
  <header class="stopo"><div class="w"><a class="marca" href="#/sobre">${LOGO}<b>Casa<i>365</i></b></a><a class="btn p" href="#/${volta ? 'inicio' : 'medidas'}">${volta ? 'Voltar para a obra' : 'Abrir o app'}</a></div></header>
  <section class="heroi"><div class="w hg"><div class="ht"><h1>A sua obra inteira, <em>pelo menor preço</em></h1><p>O app calcula a lista de materiais pela planta e mostra em qual das suas lojas cada item sai mais barato.</p><div class="bts">${arq('p')}<a class="btn" href="#/lista/colar">Já tenho a lista</a></div></div>
  <div class="hp" id="des"></div><div class="nota"><div class="mods" role="group" aria-label="Tamanho da casa">${MODELOS.map(m => `<button data-mod="${m.k}">${m.nome}</button>`).join('')}</div><div id="nota"></div></div></div></section>

  <section class="sec"><div class="w cmpg"><div><h2>Cada item na loja em que ele sai mais barato</h2><p class="lead">Você anota o preço que cada loja passou. O app acha a melhor divisão da compra e só separa em mais lojas quando a economia paga o frete.</p></div>
  <div class="cmp"><div class="cmpl cab"><span>Preços de exemplo</span>${EX.lojas.map(l => `<b>${l[0]}</b>`).join('')}</div>${EX.itens.map(i => { const mn = Math.min(...i[4]); return `<div class="cmpl"><span>${ico(i[3])}<span><b>${i[0]}</b><small>${nf(i[1])} ${i[2]}</small></span></span>${i[4].map(p => `<em class="${p === mn ? 'v' : ''}">${nfm(p)}</em>`).join('')}</div>`; }).join('')}<div class="cmpl fr"><span>${ico('caminhao')}<span><b>Frete</b></span></span>${EX.lojas.map(l => `<em>${nfm(l[1])}</em>`).join('')}</div>
  <div class="cmpt"><div><small>Tudo na ${EX.lojas[x.so[0]][0]}, a melhor sozinha</small><b>${R$(x.so[1])}</b></div><div class="g"><small>Dividindo entre ${[...x.melhor.us].sort().map(l => EX.lojas[l][0].slice(-1)).join('\u00a0e\u00a0')}</small><b>${R$(x.melhor.t)}</b></div></div><p class="cmpe">Diferença de <b>${R$(x.so[1] - x.melhor.t)}</b> neste exemplo, já com o frete.</p></div></div></section>

  <section class="sec cinza"><div class="w"><h2>Da planta ao pedido</h2><ol class="passos">
  <li><div class="cena">${desenhoCasa(MODELOS[0])}</div><h3>Mande a planta</h3><p>Foto ou PDF. O app tenta ler os cômodos e as medidas escritas neles, e o que faltar você completa. Sem planta, é só digitar as medidas.</p></li>
  <li><div class="cena zap"><p>Olá! Pode me passar o preço e o prazo de entrega destes materiais?<br><br>• 185 sacos de 50 kg de Cimento CP II<br>• 3.645 unidades de Tijolo cerâmico<br>• 28 m³ de Areia média</p></div><h3>Peça a cotação</h3><p>A mensagem para cada loja sai pronta, com a lista inteira. Você envia pelo seu WhatsApp e anota os preços.</p></li>
  <li><div class="cena ped"><div>${ico('ok')}<span><b>Cimento</b><small>Loja B</small></span></div><div>${ico('ok')}<span><b>Tijolo</b><small>Loja C</small></span></div><div class="nao">${ico('telha')}<span><b>Telha</b><small>falta comprar</small></span></div></div><h3>Compre e acompanhe</h3><p>O pedido sai separado por loja. Marque o que já comprou e veja quanto gastou e quanto falta.</p></li></ol></div></section>

  <section class="sec"><div class="w duv"><h2>Bom saber antes</h2><div>
  <details><summary>De onde vêm as quantidades?</summary><p>A maior parte vem dos consumos da tabela SINAPI, da Caixa, aplicados às medidas da sua casa. A estrutura usa a média de casas térreas, e as tomadas seguem o mínimo da norma. No app, cada item diz em que parte da obra ele entra.</p></details>
  <details><summary>Substitui o engenheiro?</summary><p>Não. A lista serve para orçar uma casa térrea. Aço, fundação, pilares, vigas e laje dependem do projeto do engenheiro e do tipo de solo.</p></details>
  <details><summary>Os preços já vêm no app?</summary><p>Não. Quem passa o preço é a loja, para o seu pedido. O app escreve a mensagem, guarda o que você anotar e compara.</p></details>
  <details><summary>Quem vê a minha planta e os meus preços?</summary><p>Ninguém além de você. Não tem cadastro, e tudo fica guardado só no seu aparelho. Para trocar de celular, salve um backup na tela de início e abra o arquivo no aparelho novo.</p><p><label class="btn">Abrir backup<input type="file" class="oculto bkp" accept=".json,application/json"></label></p></details></div></div></section>

  <div class="gruda">${arq('p').replace('Mandar minha planta', 'Mandar planta')}<a class="btn" href="#/lista/colar">Já tenho a lista</a></div>
  <section class="fim"><div class="w"><h2>Comece pela sua planta</h2><div class="bts">${arq('p')}<a class="btn vidro" href="#/medidas">Digitar as medidas</a><label class="btn vidro">Abrir backup<input type="file" class="oculto bkp" accept=".json,application/json"></label></div></div></section></div>`;
  const casa = () => {
    const m = MODELOS.find(z => z.k === modSite), c = calcula(medModelo(m)); $$('[data-mod]').forEach(b => { const on = +b.dataset.mod === modSite; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    $('#des').innerHTML = maquete(m);
    $('#nota').innerHTML = `<p class="nt">Casa de ${nfm(m.L)} × ${nfm(m.C)} m, com laje e telha cerâmica</p><ul>${NOTINHA.map(([k, ic, n, u]) => { const i = c.itens.find(z => z.cod === k); return `<li>${ico(ic)}<span>${n}</span><b>${nf(i.qtd)} <small>${u}</small></b></li>`; }).join('')}</ul><p class="mais1">E mais ${c.itens.length - NOTINHA.length} materiais, do ferro ao chuveiro.</p><button class="btn" id="um">Usar esta casa ${ico('seta')}</button>`;
    $('#um').onclick = () => usaModelo(m);
  };
  casa(); $$('[data-mod]').forEach(b => b.onclick = () => { modSite = +b.dataset.mod; casa(); });
  $$('.arqs').forEach(e => e.onchange = () => { const f = e.files[0]; if (!f) return; e.value = ''; if (ocupado) return toast('Ainda estou lendo a outra planta. Espere um pouco.'); let o = obra(); if (o.med.comodos.length || o.itens.length) { D.obras.push(o = nova('Casa da planta')); D.atual = o.id; grava(); } location.hash = '#/medidas'; mandaPlanta(o, f); });
  $$('.bkp').forEach(e => e.onchange = abreBackup);
}
