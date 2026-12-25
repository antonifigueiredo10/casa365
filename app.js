/* Casa365: cotação por fornecedor, compra mais barata e lista calculada pelas medidas. */
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const R$ = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const nf = (v, d = 2) => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: d });
/* dinheiro e quantidade: 1.234,56 ; 32,90 ; 32.90 ; 1.500 = mil e quinhentos */
const num = s => { s = String(s ?? '').replace(/[R$\s]/g, ''); if (!s) return null; if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); return /^\d*\.?\d+$|^\d+\.$/.test(s) ? parseFloat(s) : NaN; };
/* metros: ponto sempre é decimal */
const metro = s => { s = String(s ?? '').replace(/[m\s]/gi, '').replace(',', '.'); return s ? (/^\d*\.?\d+$/.test(s) ? parseFloat(s) : NaN) : null; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
/* só na tela: número não se separa da unidade no fim da linha */
const hn = s => h(s).replace(/ × /g, '\u00a0×\u00a0').replace(/(\d) (?=(?:m|cm|mm|mm²|m²|m³|kg|L|A|furos|micra)(?![\p{L}]))/gu, '$1\u00a0');
/* linha da mensagem: "185 sacos de 50 kg de Cimento CP II" */
const linha = (q, m) => { const e = m.nome.match(/^(.*), (\S+) (\d.*)$/), un = m.un === 'un' ? (q >= 2 ? 'unidades' : 'unidade') : qu(q, m.un).replace(/^\S+ /, ''); return e && e[2] === m.un ? `${nf(q, 3)} ${un} de ${e[3]} de ${e[1]}` : `${nf(q, 3)} ${un} de ${m.nome}`; };
const PLU = { saco: 'sacos', lata: 'latas', balde: 'baldes', barra: 'barras', rolo: 'rolos', caixa: 'caixas', milheiro: 'milheiros', 'peça': 'peças', par: 'pares', 'galão': 'galões' };
const qu = (q, un, d = 3) => nf(q, d) + ' ' + (q >= 2 && PLU[un] || un);
const chave = s => semAcento(s).replace(/[^a-z0-9]+/g, ' ').trim();
const hoje = () => new Date().toLocaleDateString('en-CA');
const dias = d => Math.round((new Date(hoje()) - new Date(d)) / 864e5);

/* ===== dados: ficam no aparelho ===== */
const LS = 'minha_obra_v1';
const nova = nome => ({ id: uid(), nome, med: { pd: '', L: '', C: '', per: '', comodos: [], op: {} }, itens: [] });
const vazio = () => { const o = nova('Minha casa'); return { v: 1, atual: o.id, obras: [o], mats: [], forn: [], precos: {} }; };
const idOk = l => l.every(x => x && /^[a-z0-9]+$/.test(x.id));
const valido = d => d && d.v === 1 && Array.isArray(d.obras) && d.obras.length && d.obras.every(o => o && o.id && o.med && Array.isArray(o.med.comodos) && Array.isArray(o.itens)) && Array.isArray(d.mats) && Array.isArray(d.forn) && d.precos && typeof d.precos === 'object' && idOk(d.obras) && idOk(d.mats) && idOk(d.forn) && d.obras.every(o => idOk(o.itens) && idOk(o.med.comodos) && o.itens.every(i => d.mats.some(m => m.id === i.mat)));
let D, corrompido = '', naoSalvou = false;
const le = () => { const t = localStorage.getItem(LS); if (!t) return vazio(); try { const d = JSON.parse(t); if (valido(d)) return d; } catch { } corrompido = t; return vazio(); };
D = le();
function grava() {
  try { if (corrompido) { localStorage.setItem(LS + '_antigo', corrompido); corrompido = ''; } localStorage.setItem(LS, JSON.stringify(D)); naoSalvou = false; return true; }
  catch { naoSalvou = true; toast('Não consegui salvar: a memória do aparelho está cheia ou bloqueada. Faça um backup agora.'); return false; }
}
/* outra aba mudou os dados: usa os dela, senão uma apagaria a outra */
addEventListener('storage', e => { if (e.key === LS && e.newValue) { D = le(); fecha(); pinta(); } });
const obra = () => D.obras.find(o => o.id === D.atual) || D.obras[0];
const mat = id => D.mats.find(m => m.id === id), forn = id => D.forn.find(f => f.id === id);
const txFrete = f => f.frete == null ? 'Frete não informado' : f.frete ? 'Frete ' + R$(f.frete) + ' por pedido' : 'Frete grátis', semFrete = n => n.melhor.fs.filter(f => f.frete == null);
const pk = (m, f) => m + '|' + f;
const preco = (m, f) => D.precos[pk(m, f)];
function poePreco(m, f, v) { if (v == null) delete D.precos[pk(m, f)]; else if (preco(m, f)?.v !== v) D.precos[pk(m, f)] = { v, d: hoje() }; }
const ofertas = m => D.forn.map(f => ({ f, p: preco(m, f.id) })).filter(o => o.p).sort((a, b) => a.p.v - b.p.v);
function achaMat(nome, un, cat) { const k = chave(nome); let m = D.mats.find(x => chave(x.nome) === k && x.un === un); if (!m) D.mats.push(m = { id: uid(), nome: nome.trim(), un, cat: cat || 'Outros' }); return m; }

/* ===== compra ===== */
function analisa(o) {
  const falta = o.itens.filter(i => !i.comprado), gasto = o.itens.reduce((s, i) => s + (i.comprado ? i.comprado.v * i.comprado.q : 0), 0);
  const com = falta.filter(i => ofertas(i.mat).length), sem = falta.filter(i => !ofertas(i.mat).length);
  const usa = D.forn.filter(f => com.some(i => preco(i.mat, f.id))), frete = l => l.reduce((s, f) => s + (f.frete || 0), 0);
  const plano = lista => {
    const linhas = [], fora = [];
    for (const i of com) { let b = null; for (const f of lista) { const p = preco(i.mat, f.id); if (p && (!b || p.v < b.v)) b = { i, f, v: p.v }; } b ? linhas.push(b) : fora.push(i); }
    const fs = [...new Set(linhas.map(l => l.f))], prod = linhas.reduce((s, l) => s + l.v * l.i.qtd, 0);
    return { linhas, fora, fs, prod, frete: frete(fs), total: prod + frete(fs) };
  };
  const cada = plano(usa);
  let melhor = cada, parcial = false;
  /* com frete, às vezes compensa concentrar: testa todas as combinações (até 12 fornecedores) */
  if (usa.some(f => f.frete > 0)) {
    let c = usa; if (c.length > 12) { parcial = true; const n = f => cada.linhas.filter(l => l.f === f).length; c = [...usa].sort((a, b) => n(b) - n(a)).slice(0, 12); }
    for (let b = 1; b < 1 << c.length; b++) { const p = plano(c.filter((_, i) => b >> i & 1)); if (!p.fora.length && p.total < melhor.total - .004) melhor = p; }
  }
  const unico = usa.map(f => ({ f, ...plano([f]) })).sort((a, b) => a.fora.length - b.fora.length || a.total - b.total);
  return { falta, gasto, com, sem, cada, melhor, unico, parcial };
}

/* ===== peças de tela ===== */
let tToast; function toast(t) { $('.toast')?.remove(); const e = document.createElement('div'); e.className = 'toast'; e.setAttribute('role', 'status'); e.textContent = t; document.body.append(e); clearTimeout(tToast); tToast = setTimeout(() => e.remove(), 4200); }
let volta, pula = false; try { history.scrollRestoration = 'manual'; } catch { }
/* ao fechar, desfaz o passo que a folha pôs no histórico, para o Voltar do celular não parecer travado */
function fecha() { const f = $('.fundo'); if (!f) return; f.remove(); volta?.isConnected && volta.focus({ preventScroll: true }); setTimeout(() => { if (history.state?.folha && !$('.fundo')) { pula = true; history.back(); } }); }
const larga = () => { const f = $('.fundo'); if (f && (!f.sujo || confirm('Fechar sem salvar o que você digitou?'))) fecha(); };
const ir = u => history.state?.folha ? location.replace(u) : location.hash = u;
function folha(titulo, html) {
  const antes = $('.fundo') ? volta : document.activeElement; $('.fundo')?.remove(); $('.toast')?.remove(); volta = antes;
  const e = document.createElement('div'); e.className = 'fundo'; e.innerHTML = `<div class="folha" tabindex="-1" role="dialog" aria-modal="true" aria-label="${h(titulo)}"><button class="fecha" aria-label="Fechar">×</button><h1>${h(titulo)}</h1>${html}</div>`;
  let fora = false; e.addEventListener('pointerdown', x => { fora = x.target === e; }); e.onclick = x => { if (fora && x.target === e && !$('form', e)) fecha(); }; $('.fecha', e).onclick = larga; document.body.append(e); e.addEventListener('input', () => { e.sujo = true; }); if (!history.state?.folha) history.pushState({ folha: 1 }, ''); $('.folha', e).focus({ preventScroll: true }); return $('.folha', e);
}
addEventListener('keydown', e => { const f = $('.folha'); if (!f) return; if (e.key === 'Escape') larga(); if (e.key === 'Tab') { const l = $$('button,input,select,textarea,a[href],summary', f).filter(x => !x.disabled && x.offsetParent), a = document.activeElement; if (e.shiftKey && (a === l[0] || a === f)) { e.preventDefault(); l.at(-1).focus(); } else if (!e.shiftKey && a === l.at(-1)) { e.preventDefault(); l[0].focus(); } } });
const campo = (n, rot, v = '', ex = '') => `<label>${rot}<input name="${n}" value="${h(v)}" autocomplete="off" ${ex}></label>`;
const escolhe = (n, rot, v, l) => `<label>${rot}<select name="${n}">${l.map(([k, t]) => `<option value="${h(k)}" ${String(k) === String(v) ? 'selected' : ''}>${h(t)}</option>`).join('')}</select></label>`;
const DEC = 'inputmode="decimal"';
function form(titulo, html, salva, extra = '') {
  const f = folha(titulo, `<form novalidate>${html}<div class="erro" role="alert"></div><div class="bts"><button class="btn p">Salvar</button>${extra}</div></form>`);
  $('form', f).onsubmit = e => { e.preventDefault(); const v = Object.fromEntries(new FormData(e.target)); const er = salva(v); if (er) { $('.erro', f).textContent = er; $('.erro', f).scrollIntoView({ block: 'nearest' }); return; } grava(); fecha(); pinta(); };
  return f;
}
const UNS = ['un', 'saco', 'm', 'm²', 'm³', 'kg', 'L', 'lata', 'balde', 'barra', 'rolo', 'caixa', 'milheiro', 'peça', 'par', 'galão'];
const IC = { inicio: '<path d="M4 11 12 4l8 7v9H4zM9 20v-6h6v6"/>', medidas: '<path d="M3 15 15 3l6 6L9 21zM7 11l2 2M10 8l3 3M13 5l2 2"/>', lista: '<path d="M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01"/>', fornecedores: '<path d="M3 9l2-5h14l2 5M4 9v11h16V9M3 9h18M9 20v-6h6v6"/>', comprar: '<path d="M3 4h3l2 12h11l2-8H7M10 20h.01M18 20h.01"/>' };
const ABAS = [['inicio', 'Início'], ['medidas', 'Medidas'], ['lista', 'Materiais'], ['fornecedores', 'Lojas'], ['comprar', 'Comprar']];
const rota = () => { const [a, b] = location.hash.replace(/^#\/?/, '').split('/'); return { a: a === 'sobre' || ABAS.some(x => x[0] === a) ? a : 'inicio', b }; };
const vazia = () => !D.forn.length && D.obras.length === 1 && D.obras.every(o => !o.itens.length && !o.med.comodos.length && !o.med.L && !o.med.C && !o.med.pd);

const abreBackup = async e => { const f = e.target.files[0]; if (!f) return; let d; e.target.value = ''; try { d = JSON.parse(await f.text()); } catch { } if (!valido(d)) return toast('Esse arquivo não é um backup do Casa365.'); if (!vazia() && !confirm('Trocar tudo o que está neste aparelho pelo backup?')) return; D = d; if (grava()) { if (location.hash !== '#/inicio') location.hash = '#/inicio'; pinta(); toast('Backup aberto.'); } };
function pinta() {
  const { a, b } = rota(), y = scrollY, o = obra(), site = a === 'sobre' || !location.hash.replace(/^#\/?/, '') && vazia() && !naoSalvou && !corrompido;
  document.body.classList.toggle('nosite', site); if (site) { pintaSite(!vazia()); scrollTo(0, y); return; }
  $('#root').innerHTML = `<header class="topo"><div><a class="marca" href="#/sobre" aria-label="Casa365, página inicial">${LOGO}<b>Casa<i>365</i></b></a><button class="obra" id="tro" aria-label="Obra aberta: ${h(o.nome)}. Trocar de obra"><b>${h(o.nome)}</b>${ico('troca')}</button></div></header><main id="view"></main><nav class="tabs" aria-label="Seções">${ABAS.map(([k, t]) => `<a href="#/${k}" class="${k === a ? 'on' : ''}" ${k === a ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>${t}</a>`).join('')}</nav>`;
  $('#tro').onclick = trocaObra; TELAS[a]($('#view'), o, b); if (naoSalvou) $('#view').insertAdjacentHTML('afterbegin', '<div class="av" role="alert" style="margin:0 0 14px"><b>As últimas mudanças ainda não foram salvas.</b> A memória do aparelho está cheia ou bloqueada. Salve um backup no Início antes de fechar.</div>'); scrollTo(0, y);
}
/* o Voltar do celular fecha só a folha aberta */
addEventListener('popstate', () => { if (pula) { pula = false; return; } const f = $('.fundo'); if (!f) return; if (f.sujo && !confirm('Fechar sem salvar o que você digitou?')) return history.pushState({ folha: 1 }, ''); fecha(); });
addEventListener('click', e => { if (e.target.closest?.('.stopo .marca')) scrollTo(0, 0); });
addEventListener('hashchange', () => { fecha(); pinta(); scrollTo(0, 0); });

function trocaObra() {
  const f = folha('Suas obras', D.obras.map(o => `<button class="lin" data-o="${o.id}"><div><b>${h(o.nome)}</b><span class="mini">${o.itens.length} ${o.itens.length === 1 ? 'material' : 'materiais'}</span></div>${o.id === obra().id ? '<span class="tag ok">Aberta</span>' : ''}</button>`).join('') + `<div class="bts"><button class="btn p" id="no">Nova obra</button><button class="btn" id="re">Mudar nome</button>${D.obras.length > 1 ? '<button class="btn x" id="ex">Excluir a aberta</button>' : ''}</div>`);
  $$('[data-o]', f).forEach(b => b.onclick = () => { D.atual = b.dataset.o; grava(); fecha(); if (rota().a === 'inicio') pinta(); else ir('#/inicio'); });
  $('#no', f).onclick = () => form('Nova obra', campo('nome', 'Nome ou endereço da obra'), v => { if (!v.nome.trim()) return 'Dê um nome para a obra.'; const o = nova(v.nome.trim()); D.obras.push(o); D.atual = o.id; });
  $('#re', f).onclick = () => form('Nome da obra', campo('nome', 'Nome ou endereço', obra().nome), v => { if (!v.nome.trim()) return 'Dê um nome para a obra.'; obra().nome = v.nome.trim(); });
  if ($('#ex', f)) $('#ex', f).onclick = () => { const o = obra(); if (!confirm(`Excluir "${o.nome}" com medidas, planta e lista? Não dá para desfazer.`)) return; D.obras = D.obras.filter(x => x !== o); D.atual = D.obras[0].id; Fotos.apaga(o.id).catch(() => { }); grava(); fecha(); pinta(); };
}

const TELAS = {
  inicio(v, o) {
    const n = analisa(o), sem = n.sem.length, tem = o.itens.length, feito = tem - n.falta.length, pc = tem ? Math.round(feito / tem * 100) : 0, cats = [...new Set(o.itens.map(i => mat(i.mat).cat))];
    const [pt, pd, pb, ph] = !tem ? (o.med.comodos.length ? !calcula(o.med).erros.length ? ['Medidas prontas', 'O cálculo está feito. Falta criar a lista de materiais.', 'Ver e criar a lista', 'medidas/resultado'] : ['Termine as medidas', 'Com as medidas completas, o app monta a lista de materiais.', 'Continuar as medidas', 'medidas'] : ['Monte a lista de materiais', 'Mande a planta, digite as medidas ou cole a lista que você já tem.', 'Começar pela planta', 'medidas']) : !n.falta.length ? ['Tudo comprado', 'Todos os materiais da lista foram marcados como comprados.', 'Ver os materiais', 'lista'] : !D.forn.length ? ['Cadastre as lojas', 'Com duas ou mais lojas o app já compara os preços.', 'Adicionar lojas', 'fornecedores'] : sem ? [`Falta o preço de ${sem} ${sem > 1 ? 'materiais' : 'material'}`, 'Peça a cotação pelo WhatsApp e anote o que cada loja passar.', 'Anotar preços', 'fornecedores'] : ['Preços completos', 'Veja quanto comprar em cada loja.', 'Ver a melhor compra', 'comprar'];
    v.innerHTML = `<h1 class="so">${h(o.nome)}</h1>
    <section class="painel">${tem ? `<small>${n.falta.length ? 'Falta comprar' : 'Lista concluída'}</small><strong class="din">${n.falta.length && !n.com.length ? `${n.falta.length} ${n.falta.length > 1 ? 'materiais' : 'material'}` : n.falta.length ? R$(n.melhor.total) : 'Tudo comprado'}</strong><p>${n.com.length ? (sem ? (n.com.length > 1 ? `Só dos ${n.com.length} materiais com preço` : 'Só do material com preço') : 'Todos os materiais com preço') + (semFrete(n).length ? ', falta o frete de alguma loja' : ', com frete') : n.falta.length ? 'O valor aparece quando você anotar os preços' : 'Nenhum material pendente'}</p><div class="barra" role="img" aria-label="${feito} de ${tem} materiais comprados"><i style="width:${pc}%"></i></div><div class="pe"><span><b>${feito} de ${tem}</b> comprados</span><span><b>${R$(n.gasto)}</b> gastos</span></div>` : `<small>Sua obra</small><strong>${h(o.nome)}</strong><p>A lista de materiais ainda está vazia.</p>`}</section>
    <section class="card prox"><div><h2>${pt}</h2><p class="sub">${pd}</p></div><a class="btn p" href="#/${ph}">${pb} ${ico('seta')}</a></section>
    ${tem ? `<section class="card"><h2>Etapas da obra</h2><div class="etapas">${cats.map((c, n) => { const l = o.itens.filter(i => mat(i.mat).cat === c), k = l.filter(i => i.comprado).length; return `<a href="#/lista/${n}">${ico(ICAT[c] || 'caixa')}<div><b>${h(c)}</b><div class="barra"><i style="width:${k / l.length * 100}%"></i></div></div><span>${k} de ${l.length}</span></a>`; }).join('')}</div></section>` : ''}
    <div class="card"><details><summary>Backup e troca de celular</summary><p class="mini">Tudo fica guardado só neste aparelho. Limpar os dados do navegador apaga as obras, por isso salve um backup de vez em quando. A imagem da planta não vai no backup, as medidas vão.</p><div class="bts"><button class="btn" id="bk">Salvar backup</button><label class="btn">Abrir backup<input type="file" id="rs" accept=".json,application/json" class="oculto"></label></div></details></div><p class="mini rod"><a href="#/sobre">Como o Casa365 funciona</a></p>`;
    $('#bk').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(D)], { type: 'application/json' })); a.download = `casa365-${hoje()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5e3); };
    $('#rs').onchange = abreBackup;
  },

  medidas(v, o, b) {
    if (b) { history.replaceState(null, '', '#/medidas'); setTimeout(() => $('#res')?.scrollIntoView()); }
    const m = o.med, c = calcula(m);
    v.innerHTML = `<h1>Medidas da casa</h1><p class="sub">Casa térrea. Meça por dentro dos cômodos.</p>
    ${modeloDe(m) ? `<div class="card azul"><div class="cabm"><b>Casa modelo de ${modeloDe(m).nome}</b><span>Mude os cômodos abaixo para as medidas da sua.</span></div>${desenhoCasa(modeloDe(m), true)}<div class="bts"><button class="btn p" id="irl">Ir para o resultado</button></div></div>` : ''}
    <div class="card" id="cpl"><b class="tc">Planta</b><p class="mini">Mande a foto ou o PDF da planta. O app tenta ler os cômodos sozinho, e você confere. Ela não sai do seu aparelho.</p><div class="bts"><label class="btn p" id="lpl">Mandar a planta<input type="file" id="arq" accept="image/*,application/pdf" class="oculto"></label></div><div id="pl"></div></div>
    ${m.comodos.length ? '' : `<div class="card"><b class="tc">Sem planta? Comece por uma casa parecida</b><p class="mini">Escolha a mais próxima e depois ajuste as medidas.</p><div class="mdl">${MODELOS.map(z => `<button data-usa="${z.k}">${maquete(z)}<b>${z.nome}</b><span>${nf(z.L * z.C)} m²</span></button>`).join('')}</div></div>`}
    <div class="card"><b class="tc">Cômodos</b>${m.comodos.map(q => `<button class="lin" data-c="${q.id}"><div><b>${h(q.nome)}</b><span class="mini">${q.larg && q.comp ? `${nf(q.larg)} × ${nf(q.comp)} m` : 'Falta a medida'}${TIPOS[q.tipo]?.aberto ? ' · área aberta' : ''}</span>${q.chute ? ' <span class="tag av">Confira os lados</span>' : ''}</div><div class="dir">${q.larg && q.comp ? nf(q.larg * q.comp) + ' m²' : ''}</div></button>`).join('') || '<p class="mini" style="margin-top:8px">Nenhum cômodo ainda.</p>'}<div class="bts"><button class="btn" id="nc">Adicionar cômodo</button></div></div>
    <div class="card"><b class="tc">Casa</b><form id="fc"><div class="g2">${campo('L', 'Frente (m)', m.L, DEC)}${campo('C', 'Fundo (m)', m.C, DEC)}${campo('pd', 'Pé direito (m)', m.pd, DEC + ' placeholder="Ex.: 2,80"')}${campo('per', 'Contorno (m) <small>se não for retângulo</small>', m.per, DEC)}</div><p class="mini" style="margin-top:8px">Frente, fundo e contorno por fora das paredes, sem varanda e garagem.</p>${OPCOES.map(p => escolhe('op_' + p.k, p.rot, m.op[p.k] ?? p.l[0][0], p.l)).join('')}</form></div>
    <div id="res"></div>`;
    const res = () => {
      const c = calcula(m);
      $('#res').innerHTML = c.erros.length ? `<div class="av"><b>Para calcular, falta:</b><br>${c.erros.map(h).join('<br>')}</div>` : `<div class="card"><b class="tc">O que vai precisar</b>${c.avisos.map(a => `<div class="av">${h(a)}</div>`).join('')}<div class="num">${c.resumo.map(([t, x]) => `<div><b>${h(x)}</b><span>${h(t)}</span></div>`).join('')}</div><details style="margin-top:12px"><summary>Ver os ${c.itens.length} materiais</summary>${c.itens.map(i => `<div class="pr"><div><b>${hn(i.nome)}</b><br><span class="mini">${h(i.conta)}</span></div><div class="dir" style="flex:none">${h(qu(i.qtd, i.un))}</div></div>`).join('')}</details><p class="mini" style="margin-top:12px">${h(NOTA)}</p><div class="bts"><button class="btn p" id="ger">${o.itens.some(i => i.cod) ? 'Atualizar a lista de materiais' : 'Criar a lista de materiais'}</button>${o.fora?.length ? `<button class="btn" id="tra">Trazer de volta os ${o.fora.length} que tirei</button>` : ''}</div></div>`;
      if ($('#ger')) $('#ger').onclick = () => {
        const vai = () => { const r = levaLista(o, c); fecha(); if (grava()) { ir('#/lista'); toast(r); } }, mao = o.itens.filter(i => !i.cod && !i.comprado);
        if (!mao.length || o.itens.some(i => i.cod)) return vai();
        const f = folha('Você já tem uma lista', `<p class="sub">Há ${mao.length} ${mao.length > 1 ? 'materiais colocados' : 'material colocado'} por você. O cálculo é da casa inteira, então pode repetir material.</p><div class="bts"><button class="btn p" id="so">Usar só o cálculo</button><button class="btn" id="os">Manter os dois</button></div>`);
        $('#os', f).onclick = vai; $('#so', f).onclick = () => { if (!confirm('Tirar da lista os materiais que você colocou à mão? Os já comprados ficam.')) return; o.itens = o.itens.filter(i => i.cod || i.comprado); vai(); };
      };
      if ($('#tra')) $('#tra').onclick = () => { o.fora = []; grava(); res(); toast('Eles voltam quando você atualizar a lista.'); };
    };
    res();
    $('#fc').oninput = () => { const f = Object.fromEntries(new FormData($('#fc'))); for (const k of ['L', 'C', 'pd', 'per']) { if (f[k] !== m[k] && 'LC'.includes(k)) m.auto = false; m[k] = f[k]; } for (const p of OPCOES) m.op[p.k] = f['op_' + p.k]; grava(); res(); };
    if ($('#irl')) $('#irl').onclick = () => $('#res').scrollIntoView({ behavior: 'smooth' });
    $('#fc').onsubmit = e => e.preventDefault(); $$('[data-usa]').forEach(b => b.onclick = () => usaModelo(MODELOS.find(z => z.k === +b.dataset.usa)));
    $('#nc').onclick = () => editaComodo(o, null); $$('[data-c]').forEach(b => b.onclick = () => editaComodo(o, m.comodos.find(q => q.id === b.dataset.c)));
    $('#arq').onchange = e => e.target.files[0] && mandaPlanta(o, e.target.files[0]);
    mostraPlanta(o);
  },

  lista(v, o, b) {
    if (b) history.replaceState(null, '', '#/lista');
    const cats = [...new Set(o.itens.map(i => mat(i.mat).cat))];
    v.innerHTML = `<h1>Materiais</h1><p class="sub">Toque em um material para anotar o preço em cada loja.</p><div class="bts"><button class="btn p" id="ni">Adicionar</button><button class="btn" id="cl">Colar minha lista</button></div>
    ${cats.map((c, n) => `<h2 class="hc" id="e${n}">${icoCat(c)}${h(c)}<small>${o.itens.filter(i => mat(i.mat).cat === c).length}</small></h2><div class="card" style="margin-top:0">${o.itens.filter(i => mat(i.mat).cat === c).map(i => { const m = mat(i.mat), of = ofertas(i.mat); return `<button class="lin" data-i="${i.id}"><div><b>${hn(m.nome)}</b><span class="mini">${h(qu(i.qtd, m.un))}${i.ajuste ? ' · ajustado por você' : ''}</span></div><div class="dir">${i.comprado ? '<span class="tag ok">Comprado</span>' : of.length ? `<b>${R$(of[0].p.v)}</b><span class="mini cort">${h(of[0].f.nome)}</span>${of.length > 1 ? `<span class="mini">menor de ${of.length}</span>` : ''}` : '<span class="tag av">Sem preço</span>'}</div></button>`; }).join('')}</div>`).join('') || `<div class="card vazio">${ico('papel')}<b>Lista vazia</b><p class="sub">Adicione um material, cole a lista que você já tem ou calcule pelas medidas.</p></div>`}`;
    if (b === 'colar') setTimeout(() => { if (rota().a === 'lista' && !$('.fundo')) { colaLista(o); $('.folha textarea').focus(); } }); else if (b && $('#e' + b)) setTimeout(() => $('#e' + b)?.scrollIntoView());
    $('#ni').onclick = () => editaItem(o, null); $('#cl').onclick = () => colaLista(o); $$('[data-i]').forEach(b => b.onclick = () => abreItem(o, o.itens.find(i => i.id === b.dataset.i)));
  },

  fornecedores(v, o, id) {
    const f = id && forn(id); if (f) return telaLoja(v, o, f);
    const pend = o.itens.filter(i => !i.comprado);
    v.innerHTML = `<h1>Lojas</h1><p class="sub">Cadastre onde você cota e compra.</p><div class="bts"><button class="btn p" id="nf">Adicionar loja</button></div>${D.forn.length ? `<div class="card">${D.forn.map(f => `<a class="lin" style="text-decoration:none;color:inherit" href="#/fornecedores/${f.id}"><span class="ini" aria-hidden="true">${h(f.nome.trim()[0].toUpperCase())}</span><div class="cres"><b>${h(f.nome)}</b><span class="mini">${txFrete(f)}</span></div><div class="dir mini">${pend.filter(i => preco(i.mat, f.id)).length} de ${pend.length}<br>com preço</div></a>`).join('')}</div>` : `<div class="card vazio">${ico('caminhao')}<b>Nenhuma loja ainda</b><p class="sub">Com duas ou mais lojas o app já compara os preços.</p></div>`}`;
    $('#nf').onclick = () => editaLoja(null);
  },

  comprar(v, o) {
    const n = analisa(o), m = n.melhor;
    if (!n.com.length) { v.innerHTML = `<h1>Comprar</h1><div class="card vazio">${ico('papel')}<b>${n.falta.length ? 'Ainda não há preços' : o.itens.length ? 'Tudo comprado' : 'A lista está vazia'}</b><p class="sub">${n.falta.length ? 'Anote o preço dos materiais em pelo menos uma loja.' : o.itens.length ? `Total gasto: ${R$(n.gasto)}` : 'Monte a lista de materiais primeiro.'}</p>${n.falta.length ? '<div class="bts" style="justify-content:center"><a class="btn p" href="#/fornecedores">Anotar preços</a></div>' : ''}</div>`; return; }
    const velho = m.linhas.filter(l => dias(preco(l.i.mat, l.f.id).d) > 15).length, completo = n.unico.filter(u => !u.fora.length);
    v.innerHTML = `<h1>Compra mais barata</h1><p class="sub">${m.fs.length > 1 ? `Dividindo em ${m.fs.length} lojas` : `Tudo na ${h(m.fs[0].nome)}`}${semFrete(n).length ? '.' : ', com o frete na conta.'}</p>${semFrete(n).length ? `<div class="av">Frete não informado: ${semFrete(n).map(f => h(f.nome)).join(', ')}. O total pode subir. Se for grátis, coloque 0 na loja.</div>` : ''}
    <section class="painel"><small>Total da melhor compra</small><strong class="din">${R$(m.total)}</strong><div class="pe"><span>Materiais <b>${R$(m.prod)}</b></span><span>Frete <b>${R$(m.frete)}</b></span></div>${completo.length && completo[0].total - m.total > .004 ? `<div class="eco"><b>${R$(completo[0].total - m.total)}</b> a menos do que comprar tudo na ${h(completo[0].f.nome)}</div>` : ''}</section>
    ${n.sem.length ? `<div class="av">Fora desta conta: ${n.sem.length} ${n.sem.length > 1 ? 'materiais' : 'material'} sem preço em nenhuma loja.</div>` : ''}${velho ? `<div class="av">${velho} ${velho > 1 ? 'preços têm' : 'preço tem'} mais de 15 dias. Confirme antes de comprar.</div>` : ''}${m.total < n.cada.total - .004 ? `<div class="av">Pegar cada item na loja mais barata sairia por ${R$(n.cada.total)}, por causa do frete. Esta divisão é melhor.</div>` : ''}${n.parcial ? '<div class="av">Com mais de 12 lojas, comparei as combinações das 12 com mais itens baratos.</div>' : ''}
    ${m.fs.map(f => { const l = m.linhas.filter(x => x.f === f), s = l.reduce((a, x) => a + x.v * x.i.qtd, 0), it = x => `<button class="lin" data-i="${x.i.id}" data-l="${f.id}"><div><b>${hn(mat(x.i.mat).nome)}</b><span class="mini">${h(qu(x.i.qtd, mat(x.i.mat).un))} × ${R$(x.v)}</span></div><div class="dir"><b>${R$(x.v * x.i.qtd)}</b></div></button>`, corte = l.length > 6 ? 4 : l.length; return `<div class="card"><div class="cabl"><span class="ini" aria-hidden="true">${h(f.nome.trim()[0].toUpperCase())}</span><div class="cres"><b class="tc">${h(f.nome)}</b><p class="mini">${l.length} ${l.length > 1 ? 'materiais' : 'material'}</p></div></div><div class="subt"><b>${R$(s)}</b><span>${f.frete ? 'mais ' + R$(f.frete) + ' de frete' : f.frete === 0 ? 'frete grátis' : 'frete não informado'}</span></div><button class="btn p cheio" data-ped="${f.id}">Pedido por WhatsApp</button>${l.slice(0, corte).map(it).join('')}${l.length > corte ? `<details class="mais"><summary>Ver mais ${l.length - corte} materiais</summary>${l.slice(corte).map(it).join('')}</details>` : ''}</div>`; }).join('')}
    <h2>Comprando tudo em uma loja só</h2><div class="card" style="margin-top:0">${n.unico.map(u => `<div class="pr"><div><b>${h(u.f.nome)}</b><br><span class="mini">${u.fora.length ? `Faltam ${u.fora.length} de ${n.com.length} materiais, não dá para comparar o total` : 'Tem todos os materiais cotados'}</span></div><div class="dir"><b>${R$(u.total)}</b></div></div>`).join('')}</div>`;
    $$('[data-i]').forEach(b => b.onclick = () => abreItem(o, o.itens.find(i => i.id === b.dataset.i), b.dataset.l));
    $$('[data-ped]').forEach(b => b.onclick = () => { const f = forn(b.dataset.ped), l = m.linhas.filter(x => x.f === f); mensagem(f, `Olá! Quero fechar este pedido:\n\n${l.map(x => `• ${linha(x.i.qtd, mat(x.i.mat))}, a ${R$(x.v)}`).join('\n')}\n\nTotal dos materiais: ${R$(l.reduce((a, x) => a + x.v * x.i.qtd, 0))}\nPode confirmar os preços, o frete e o prazo de entrega?`); });
  },
};

/* ===== lojas ===== */
function editaLoja(f) {
  const d = form(f ? 'Editar loja' : 'Nova loja', campo('nome', 'Nome da loja', f?.nome) + campo('fone', 'WhatsApp com DDD <small>opcional</small>', f?.fone, 'inputmode="tel"') + campo('frete', 'Frete por pedido (R$) <small>opcional</small>', f?.frete != null ? nf(f.frete) : '', DEC), v => {
    const nome = v.nome.trim(), fr = num(v.frete), fone = v.fone.replace(/\D/g, '');
    if (!nome) return 'Escreva o nome da loja.'; if (D.forn.some(x => x !== f && chave(x.nome) === chave(nome))) return 'Já existe uma loja com esse nome.'; if (Number.isNaN(fr)) return 'O frete precisa ser um valor, por exemplo 80,00.'; if (fone && (fone.length < 10 || fone.length > 13)) return 'Confira o WhatsApp: DDD e número.';
    const n = { nome, fone, frete: fr }; f ? Object.assign(f, n) : D.forn.push({ id: uid(), ...n });
  }, f ? '<button type="button" class="btn x" id="xl">Excluir</button>' : '');
  if (f) $('#xl', d).onclick = () => { if (!confirm(`Excluir "${f.nome}" e todos os preços dela?`)) return; D.forn = D.forn.filter(x => x !== f); for (const k of Object.keys(D.precos)) if (k.endsWith('|' + f.id)) delete D.precos[k]; grava(); fecha(); ir('#/fornecedores'); };
}
function telaLoja(v, o, f) {
  const l = o.itens.filter(i => !i.comprado);
  v.innerHTML = `<a href="#/fornecedores" class="vol">‹ Lojas</a><h1 style="margin-top:6px">${h(f.nome)}</h1><p class="sub">${txFrete(f)}</p><div class="bts"><button class="btn" id="cot" ${l.length ? '' : 'disabled'}>Pedir cotação</button><button class="btn" id="ed">Editar loja</button></div>
  <div class="card"><b class="tc">Preço de cada unidade</b><p class="mini">Salva sozinho. Deixe em branco o que a loja não tem.</p>${l.map(i => { const m = mat(i.mat), p = preco(i.mat, f.id); return `<div class="pr"><div><b>${hn(m.nome)}</b><br><span class="mini">R$ por ${h(m.un)} · precisa de ${nf(i.qtd, 3)}</span></div><input ${DEC} data-m="${m.id}" aria-label="Preço de ${h(m.nome)} por ${h(m.un)}" placeholder="0,00" value="${p ? p.v.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : ''}"></div>`; }).join('') || '<p class="sub">A lista de materiais está vazia.</p>'}</div>`;
  $('#ed').onclick = () => editaLoja(f);
  $$('[data-m]').forEach(e => { e.oninput = () => { const x = num(e.value), ruim = Number.isNaN(x) || x === 0; e.setAttribute('aria-invalid', ruim); e.style.borderColor = ruim ? 'var(--ruim)' : ''; if (!ruim) { poePreco(e.dataset.m, f.id, x); grava(); } }; e.onchange = () => { if (e.getAttribute('aria-invalid') === 'true') toast('Esse preço não foi salvo. Use por exemplo 32,90.'); }; });
  $('#cot').onclick = () => mensagem(f, `Olá! Pode me passar o preço e o prazo de entrega destes materiais?\n\n${l.map(i => `• ${linha(i.qtd, mat(i.mat))}`).join('\n')}\n\nQual o valor do frete?`);
}
function mensagem(f, t) {
  const n = f.fone ? (f.fone.length <= 11 ? '55' : '') + f.fone : '';
  const d = folha('Mensagem para ' + f.nome, `<p class="mini">O WhatsApp abre com o texto pronto, e quem envia é você.</p>${t.includes('bitolas conforme') ? '<div class="av">Complete a bitola do aço da estrutura antes de enviar. Ela está no projeto do engenheiro.</div>' : ''}<textarea aria-label="Texto da mensagem" style="min-height:240px">${h(t)}</textarea><div class="bts"><button class="btn p" id="wa">Abrir WhatsApp</button><button class="btn" id="cp">Copiar texto</button></div>`);
  $('#wa', d).onclick = () => open(`https://wa.me/${n}?text=${encodeURIComponent($('textarea', d).value)}`, '_blank', 'noopener');
  $('#cp', d).onclick = async () => { try { await navigator.clipboard.writeText($('textarea', d).value); toast('Texto copiado.'); } catch { $('textarea', d).select(); toast('Texto selecionado, agora é só copiar.'); } };
}

/* ===== materiais ===== */
const CATS = ['Fundação e estrutura', 'Paredes', 'Reboco e massa', 'Cobertura', 'Piso e revestimento', 'Pintura', 'Elétrica', 'Hidráulica', 'Portas e janelas', 'Outros'];
function editaItem(o, i) {
  const m = i && mat(i.mat);
  const d = form(i ? 'Editar material' : 'Novo material', campo('nome', 'Material', m?.nome, 'placeholder="Ex.: Cimento CP II"') + `<div class="g2">${campo('qtd', 'Quantidade', i ? nf(i.qtd, 3) : '', DEC)}${escolhe('un', 'Unidade', m?.un || 'un', [...new Set([...UNS, ...(m ? [m.un] : [])])].map(u => [u, u]))}</div>` + escolhe('cat', 'Etapa', m?.cat || 'Outros', [...new Set([...CATS, ...(m ? [m.cat] : [])])].map(c => [c, c])), v => {
    const q = num(v.qtd); if (!v.nome.trim()) return 'Escreva o nome do material.'; if (!(q > 0)) return 'Informe a quantidade.';
    if (i && chave(v.nome) === chave(m.nome) && v.un === m.un) { m.nome = v.nome.trim(); m.cat = v.cat; if (q !== i.qtd) { i.qtd = q; if (i.cod) i.ajuste = true; } return; }
    const outro = D.mats.some(x => x !== m && x.un === v.un && chave(x.nome) === chave(v.nome));
    if (i && v.un === m.un && !outro && !D.obras.some(b => b.itens.some(x => x !== i && x.mat === m.id))) { m.nome = v.nome.trim(); m.cat = v.cat; if (q !== i.qtd) { i.qtd = q; if (i.cod) i.ajuste = true; } return; }
    const n = achaMat(v.nome, v.un, v.cat), ja = o.itens.find(x => x !== i && x.mat === n.id); if (ja) return 'Esse material já está na lista. Edite a quantidade dele.';
    if (i && n.un === m.un) for (const f of D.forn) { const p = preco(m.id, f.id); if (p && !preco(n.id, f.id)) D.precos[pk(n.id, f.id)] = { ...p }; }
    if (i) { i.mat = n.id; i.qtd = q; if (i.cod) i.ajuste = true; } else o.itens.push({ id: uid(), mat: n.id, qtd: q });
  }, i ? '<button type="button" class="btn x" id="xi">Tirar da lista</button>' : '');
  if (i) $('#xi', d).onclick = () => { if (!confirm(`Tirar "${m.nome}" da lista?`)) return; o.itens = o.itens.filter(x => x !== i); if (i.cod) (o.fora ||= []).push(i.cod); grava(); fecha(); pinta(); };
}
function abreItem(o, i, loja) {
  const m = mat(i.mat);
  if (i.comprado) { const c = i.comprado, d = folha(m.nome, `<p class="sub">Comprado: ${h(qu(c.q, m.un))} × ${R$(c.v)} = <b>${R$(c.v * c.q)}</b>${c.loja ? '<br>' + h(c.loja) : ''}</p><div class="bts"><button class="btn" id="des">Desfazer a compra</button></div>`); $('#des', d).onclick = () => { delete i.comprado; const r = o.itens.find(y => y !== i && y.mat === i.mat && !y.comprado); if (r) { r.qtd = +(r.qtd + i.qtd).toFixed(3); o.itens = o.itens.filter(y => y !== i); } grava(); fecha(); pinta(); }; return; }
  const min = ofertas(m.id)[0];
  const guarda = v => { const l = D.forn.map(f => [f, num(v['p_' + f.id])]), r = l.find(([, x]) => Number.isNaN(x) || x === 0); if (r) return `Confira o preço da ${r[0].nome}. Use por exemplo 32,90.`; l.forEach(([f, x]) => poePreco(m.id, f.id, x)); };
  const d = form(m.nome, `<p class="sub">${h(qu(i.qtd, m.un))}${i.conta ? `<br><span class="mini">${h(i.conta)}</span>` : ''}</p>${D.forn.length ? `<h2>Preço por ${h(m.un)}</h2>${D.forn.map(f => { const p = preco(m.id, f.id); return `<div class="pr ${min && p && p.v === min.p.v ? 'best' : ''}"><div><b>${h(f.nome)}</b><br><span class="mini">${p ? `${R$(p.v * i.qtd)} no total · ${dias(p.d) > 0 ? `há ${dias(p.d)} dia${dias(p.d) > 1 ? 's' : ''}` : 'hoje'}` : 'Sem preço'}</span></div><input ${DEC} name="p_${f.id}" aria-label="Preço na ${h(f.nome)}" placeholder="0,00" value="${p ? p.v.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : ''}"></div>`; }).join('')}` : '<div class="av">Cadastre as lojas na aba Lojas para comparar os preços.</div>'}`, guarda, `<button type="button" class="btn" id="cpd">Já comprei</button><button type="button" class="btn" id="edi">Editar</button>`);
  const antes = faz => () => { const er = guarda(Object.fromEntries(new FormData($('form', d)))); if (er) { $('.erro', d).textContent = er; return; } grava(); pinta(); faz(); };
  $('#edi', d).onclick = antes(() => editaItem(o, i));
  $('#cpd', d).onclick = antes(() => { const l = ofertas(m.id), sug = l.find(x => x.f.id === loja) || l[0]; form('Compra de ' + m.nome, `<div class="g2">${campo('q', `Quantidade (${h(m.un)})`, nf(i.qtd, 3), DEC)}${campo('v', `Preço por ${h(m.un)} (R$)`, sug ? sug.p.v.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '', DEC)}</div>` + campo('loja', 'Loja <small>opcional</small>', sug?.f.nome), v => { const q = num(v.q), x = num(v.v); if (!(q > 0)) return 'Informe a quantidade comprada.'; if (!(x > 0)) return 'Informe o preço pago.'; if (i.qtd - q > .0005) { /* comprou só uma parte: o resto continua na lista */ o.itens.push({ ...i, id: uid(), qtd: +(i.qtd - q).toFixed(3) }); } i.qtd = q; i.comprado = { q, v: x, loja: v.loja.trim(), d: hoje() }; }); });
}

/* cada linha: "50 sacos de cimento", "cimento 50 sacos", ou colunas coladas do Excel */
const UNMAP = { un: 'un', und: 'un', unid: 'un', unidade: 'un', unidades: 'un', pc: 'peça', pcs: 'peça', peca: 'peça', pecas: 'peça', sc: 'saco', scs: 'saco', saco: 'saco', sacos: 'saco', m: 'm', metro: 'm', metros: 'm', m2: 'm²', 'm²': 'm²', m3: 'm³', 'm³': 'm³', kg: 'kg', kgs: 'kg', quilo: 'kg', quilos: 'kg', l: 'L', lt: 'L', litro: 'L', litros: 'L', lata: 'lata', latas: 'lata', balde: 'balde', baldes: 'balde', barra: 'barra', barras: 'barra', rolo: 'rolo', rolos: 'rolo', cx: 'caixa', caixa: 'caixa', caixas: 'caixa', milheiro: 'milheiro', milheiros: 'milheiro', par: 'par', pares: 'par', galao: 'galão', galoes: 'galão' };
const unDe = s => UNMAP[semAcento(s || '').replace(/\.$/, '')] || UNMAP[(s || '').toLowerCase()];
function leLinha(s) {
  s = s.replace(/^[\s•\-*–]+/, '').trim(); if (!s) return null;
  if (s.includes('\t')) {
    const c = s.split('\t').map(x => x.trim()).filter(Boolean), pos = i => i >= 0 && num(c[i]) > 0, letra = x => /\p{L}/u.test(x);
    const u = c.filter(letra).length > 1 ? c.findIndex(x => unDe(x)) : -1, n = c.findIndex((x, i) => i !== u && letra(x)); if (n < 0) return { ruim: s };
    const q = u >= 0 && pos(u + 1) ? u + 1 : u >= 0 && pos(u - 1) ? u - 1 : [...c.keys()].find(i => i > n && pos(i)) ?? [...c.keys()].find(pos) ?? -1;
    return q >= 0 ? { nome: c[n], qtd: num(c[q]), un: unDe(c[u]) || 'un' } : { ruim: s };
  }
  const p = s.match(/^\d{1,3}\s*([.)\-–])\s+(\S.*)$/); /* "1. ", "2) ", "3 - ": número do item, não quantidade */
  if (p) { const r = leTexto(p[2]); if (!r.ruim) return r; if (/[.)]/.test(p[1])) return { ruim: s }; return leTexto(s.replace(/[-–]\s+/, '')); }
  return leTexto(s);
}
function leTexto(s) {
  const N = '(\\d[\\d.,]*)', U = '([\\p{L}²³]+[23]?\\.?)'; let m;
  if (m = s.match(new RegExp(`^${N}\\s*${U}\\s+(?:de\\s+|do\\s+|da\\s+)?(.+)$`, 'iu'))) { const q = num(m[1]); if (q > 0 && unDe(m[2])) return { nome: m[3], qtd: q, un: unDe(m[2]) }; }
  if (m = s.match(new RegExp(`^${N}\\s+(.+)$`, 'u'))) { const q = num(m[1]); if (q > 0) return { nome: m[2], qtd: q, un: 'un' }; }
  if (m = s.match(new RegExp(`^(.+?)[\\s:=,;\\-–]+${N}\\s*${U}\\s+(?:de|com)\\s+(\\d.*)$`, 'iu'))) { const q = num(m[2]); if (q > 0 && unDe(m[3])) return { nome: m[1].trim() + ', ' + m[4], qtd: q, un: unDe(m[3]) }; }
  if (m = s.match(new RegExp(`^(.+?)[\\s:=,;\\-–]+${N}\\s*${U}?$`, 'iu'))) { const q = num(m[2]); if (q > 0 && (!m[3] || unDe(m[3]))) return { nome: m[1].trim(), qtd: q, un: unDe(m[3]) || 'un' }; }
  return { ruim: s };
}
function colaLista(o) {
  const d = form('Colar minha lista', `<p class="mini">Um material por linha, com a quantidade. Pode colar do WhatsApp ou do Excel.</p><textarea name="t" aria-label="Lista de materiais" placeholder="50 sacos de cimento&#10;2000 un tijolo 8 furos&#10;6 m3 areia média"></textarea><div id="pv"></div>`, v => {
    const l = v.t.split(/\n/).map(leLinha).filter(Boolean), bons = l.filter(x => !x.ruim); if (!bons.length) return 'Não achei nenhum material com quantidade.';
    let novos = 0, som = 0; for (const x of bons) { const m = achaMat(x.nome, x.un), i = o.itens.find(y => y.mat === m.id && !y.comprado); if (i) { i.qtd = +(i.qtd + x.qtd).toFixed(3); if (i.cod) i.ajuste = true; som++; } else { o.itens.push({ id: uid(), mat: m.id, qtd: x.qtd }); novos++; } }
    toast(`${novos} ${novos === 1 ? 'material novo' : 'materiais novos'}${som ? `, ${som} somado${som > 1 ? 's' : ''} ao que já existia` : ''}.`);
  });
  $('textarea', d).oninput = e => { const l = e.target.value.split(/\n/).map(leLinha).filter(Boolean), r = l.filter(x => x.ruim); $('#pv', d).innerHTML = l.length ? `<p class="mini" style="margin-top:10px"><b>${l.length - r.length}</b> ${l.length - r.length === 1 ? 'entendido' : 'entendidos'}</p>${l.filter(x => !x.ruim).slice(0, 60).map(x => `<p class="mini">✓ ${h(qu(x.qtd, x.un))} de ${h(x.nome)}</p>`).join('')}${r.length ? `<div class="av">Não entram, falta a quantidade:<br>${r.map(x => h(x.ruim)).join('<br>')}</div>` : ''}` : ''; };
}
/* leva o cálculo para a lista: desconta o que já foi comprado e não mexe no que você ajustou, tirou ou colocou à mão */
function levaLista(o, c) {
  let novos = 0, mud = 0, mant = 0, fora = 0; const cods = new Set(c.itens.map(i => i.cod)), tirou = new Set(o.fora || []);
  /* linhas pendentes repetidas do mesmo material viram uma só */
  o.itens = o.itens.filter((i, n) => { if (!i.cod || i.comprado) return true; const p = o.itens.find(y => y.cod === i.cod && !y.comprado); if (p === i) return true; p.qtd = +(p.qtd + i.qtd).toFixed(3); p.ajuste ||= i.ajuste; return false; });
  const antes = o.itens.length; o.itens = o.itens.filter(i => !i.cod || cods.has(i.cod) || i.comprado || i.ajuste); let sai = antes - o.itens.length;
  for (const x of c.itens) {
    if (tirou.has(x.cod)) { fora++; continue; }
    const pago = o.itens.reduce((s, i) => s + (i.cod === x.cod && i.comprado ? i.comprado.q : 0), 0), i = o.itens.find(y => y.cod === x.cod && !y.comprado), falta = +Math.max(0, x.qtd - pago).toFixed(3);
    if (i) { i.conta = x.conta; if (i.ajuste) { mant++; continue; } if (!falta) { o.itens = o.itens.filter(y => y !== i); sai++; continue; } const m = achaMat(x.nome, x.un, x.cat); if (i.qtd !== falta || i.mat !== m.id) mud++; i.qtd = falta; i.mat = m.id; continue; }
    if (!falta) continue;
    const m = achaMat(x.nome, x.un, x.cat); if (!pago && o.itens.some(y => y.mat === m.id && !y.comprado)) { mant++; continue; }
    o.itens.push({ id: uid(), mat: m.id, qtd: falta, cod: x.cod, conta: x.conta }); novos++;
  }
  const p = (n, um, v) => n && `${n} ${n > 1 ? v : um}`;
  return [p(novos, 'incluído', 'incluídos'), p(mud, 'atualizado', 'atualizados'), p(sai, 'retirado', 'retirados'), p(mant, 'mantido como você deixou', 'mantidos como você deixou'), p(fora, 'que você tirou ficou de fora', 'que você tirou ficaram de fora')].filter(Boolean).join(', ') || 'A lista já estava em dia';
}

/* ===== cômodos e planta ===== */
function editaComodo(o, q, pre) {
  const x = q || pre || {}, l = o.med.comodos, sem = pre?.ret ? l.filter(y => !y.ret).sort((a, b) => !!a.larg - !!b.larg || !!b.chute - !!a.chute) : [], sug = sem.find(y => !y.larg || y.chute);
  const d = form(q ? 'Editar cômodo' : sem.length ? 'Cômodo marcado' : 'Novo cômodo', (sem.length ? escolhe('qual', 'Qual cômodo é este?', sug?.id || '', [...sem.map(y => [y.id, y.nome + (y.larg ? '' : ', sem medida')]), ['', 'Outro, ainda não está na lista']]) : '') + '<div id="tn">' + escolhe('tipo', 'Tipo', x.tipo || 'quarto', Object.entries(TIPOS).map(([k, t]) => [k, t.nome])) + campo('nome', 'Nome <small>opcional</small>', x.nome) + `</div><div class="g2">${campo('larg', 'Largura (m)', x.larg ? nf(x.larg) : '', DEC)}${campo('comp', 'Comprimento (m)', x.comp ? nf(x.comp) : '', DEC)}</div>`, v => {
    const a = metro(v.larg), b = metro(v.comp); if (!(a > 0 && b > 0)) return 'Informe a largura e o comprimento, por exemplo 3,20.'; if (a > 40 || b > 40) return 'Medida grande demais. Use metros, por exemplo 3,20.';
    const alvo = v.qual && l.find(y => y.id === v.qual); if (alvo) { Object.assign(alvo, { larg: a, comp: b, ret: pre.ret }); delete alvo.chute; tamanhoAuto(o.med); return; }
    const n = l.filter(y => y !== q && y.tipo === v.tipo).length, nome = v.nome.trim() || TIPOS[v.tipo].nome + (n ? ' ' + (n + 1) : '');
    const mudou = q && (a !== q.larg || b !== q.comp), z = { ...x, id: x.id || uid(), tipo: v.tipo, nome, larg: a, comp: b }; if (!q || mudou) delete z.chute; if (mudou) delete z.ret; delete z.chute;
    q ? (delete q.chute, delete q.ret, Object.assign(q, z)) : l.push(z); tamanhoAuto(o.med);
  }, q ? '<button type="button" class="btn x" id="xc">Excluir</button>' : '');
  if (sem.length) { const s = $('[name=qual]', d), m = () => { $('#tn', d).hidden = !!s.value; }; s.onchange = m; m(); }
  if (q) $('#xc', d).onclick = () => { if (!confirm(`Excluir "${q.nome}"?`)) return; o.med.comodos = l.filter(y => y !== q); tamanhoAuto(o.med); grava(); fecha(); pinta(); };
}
/* cômodos marcados na planta com escala dão o tamanho da casa por fora */
function tamanhoAuto(m) {
  const f = m.comodos.filter(q => !TIPOS[q.tipo].aberto), r = f.filter(q => q.ret); if (!m.esc || !r.length || r.length < f.length || ((m.L || m.C) && !m.auto)) return;
  const xs = r.flatMap(q => [q.ret[0], q.ret[2]]), ys = r.flatMap(q => [q.ret[1], q.ret[3]]), g = v => (v * m.esc + .3).toFixed(2).replace('.', ',');
  m.L = g(Math.max(...xs) - Math.min(...xs)); m.C = g(Math.max(...ys) - Math.min(...ys)); m.auto = true;
}
let ocupado = false;
async function mandaPlanta(o, arq) {
  if (ocupado) { if ($('#arq')) $('#arq').value = ''; return toast('Ainda estou lendo a outra planta. Espere um pouco.'); } ocupado = true; toast('Abrindo a planta…');
  try {
    if (o.med.comodos.some(q => q.ret) && !confirm('Trocar a planta? Os cômodos ficam, mas a marcação no desenho sai.')) return;
    const p = await abrePlanta(arq); await Fotos.grava(o.id, p); if (p.pags > 1) toast(`O PDF tem ${p.pags} páginas. Usei a página ${p.pag}.`);
    delete o.med.esc; o.med.comodos.forEach(q => delete q.ret); grava(); if (obra() === o && rota().a === 'medidas') pinta(); await lerSozinho(o, p);
  } catch (e) { toast(e.message || 'Não consegui abrir a planta.'); } finally { ocupado = false; if ($('#arq')) $('#arq').value = ''; }
}
async function lerSozinho(o, p) {
  let l = achaComodos(p.textos, p.w, p.h);
  if (!l.some(q => q.larg)) { toast('Lendo a planta, pode levar um minuto…'); try { const l2 = achaComodos(await leLetras(p.img, n => { const t = $('.toast'); if (t) t.textContent = `Lendo a planta… ${n}%`; else toast(`Lendo a planta… ${n}%`); }), p.w, p.h); if (l2.length > l.length || l2.some(q => q.larg)) l = l2; } catch { toast('Não consegui ler as letras agora. Marque os cômodos no desenho.'); return; } }
  if (!l.length) return toast('Não achei nomes de cômodos escritos. Marque os cômodos no desenho.');
  lidos = { id: o.id, l };
  if (obra() !== o || rota().a !== 'medidas' || $('.fundo')) { toast(`Terminei de ler a planta de ${o.nome}. Veja em Medidas.`); if (obra() === o && rota().a === 'medidas') mostraPlanta(o); return; }
  mostraLidos(o);
}
let lidos = null;
function mostraLidos(o) {
  const l = lidos.l;
  const f = folha('Cômodos que li na planta', `<p class="sub">Confira com o desenho e desmarque o que estiver errado.</p>${l.map((q, i) => `<label class="pr" style="margin:0"><input type="checkbox" data-k="${i}" checked style="width:24px;min-height:24px;flex:none"><div><b>${h(q.nome)}</b><br><span class="mini">${TIPOS[q.tipo].nome} · ${q.larg ? `${nf(q.larg)} × ${nf(q.comp)} m` : 'sem medida escrita, você completa'}${q.chute ? ' · li só a área, os lados são aproximados' : ''}</span></div></label>`).join('')}<div class="bts"><button class="btn p" id="usa">Usar estes cômodos</button><button class="btn" id="nao">Marcar eu mesmo</button></div>`);
  $('#nao', f).onclick = () => { lidos = null; fecha(); pinta(); };
  $('#usa', f).onclick = () => { const u = $$('[data-k]', f).filter(e => e.checked).map(e => l[e.dataset.k]); if (!u.length) return fecha(); lidos = null; if (o.med.comodos.length && confirm('Trocar os cômodos que já estavam na lista? Em Cancelar, os lidos são somados aos que existem.')) { o.med.comodos = []; Object.assign(o.med, { L: '', C: '', per: '', auto: false }); } o.med.comodos.push(...u.map(q => ({ ...q, id: uid() }))); grava(); fecha(); pinta(); };
}
async function mostraPlanta(o) {
  let p; try { p = await Fotos.le(o.id); } catch { return; } const cx = $('#pl'); if (!p || !cx || obra() !== o) return;
  const m = o.med, S = Math.max(p.w, p.h) / 400; let modo = '', p1 = null, zoom = 1;
  $('#lpl').classList.remove('p'); $('#lpl').firstChild.textContent = 'Trocar a planta';
  cx.innerHTML = `<div class="seg"><button class="btn" data-md="escala">1. Informar uma medida</button><button class="btn" data-md="comodo" ${m.esc ? '' : 'disabled'}>2. Marcar cômodo</button><button class="btn" id="zm" aria-label="Diminuir">−</button><button class="btn" id="zp" aria-label="Aumentar">+</button><button class="btn" id="ler">Ler de novo</button>${lidos?.id === o.id ? '<button class="btn p" id="vl">Ver os cômodos que li</button>' : ''}</div><p class="mini" id="dica" role="status" style="margin-top:8px"></p><div class="pl"><div><img src="${p.img}" alt="Planta da casa"><svg viewBox="0 0 ${p.w} ${p.h}"></svg></div></div>`;
  if ($('#vl')) $('#vl').onclick = () => mostraLidos(o);
  const pl = $('.pl', cx), sv = $('svg', cx), dica = t => $('#dica').textContent = t;
  const des = () => { sv.innerHTML = m.comodos.filter(q => q.ret).map(q => { const [a, b, c, d] = q.ret; return `<rect x="${a}" y="${b}" width="${c - a}" height="${d - b}" fill="#f2a33a44" stroke="#b4530f" stroke-width="${S}"/><text x="${(a + c) / 2}" y="${(b + d) / 2}" text-anchor="middle" font-size="${S * 11}" font-weight="700" fill="#7a3305">${h(q.nome)}</text>`; }).join('') + (p1 ? `<circle cx="${p1[0]}" cy="${p1[1]}" r="${S * 4}" fill="#b4530f"/>` : ''); };
  const liga = k => { modo = k; p1 = null; pl.classList.toggle('toca', !!k); $$('[data-md]', cx).forEach(b => b.classList.toggle('on', b.dataset.md === k)); dica(k === 'escala' ? 'Toque nas duas pontas de uma parede que você sabe quanto mede.' : k === 'comodo' ? 'Toque em um canto do cômodo e depois no canto oposto, por dentro das paredes.' : m.esc ? 'Medida informada. Agora marque os cômodos que faltam.' : 'Para medir no desenho, primeiro informe uma medida que você conhece.'); des(); };
  liga(''); $$('[data-md]', cx).forEach(b => b.onclick = () => liga(modo === b.dataset.md ? '' : b.dataset.md));
  const z = k => { zoom = Math.min(5, Math.max(1, zoom * k)); const fx = (pl.scrollLeft + pl.clientWidth / 2) / pl.scrollWidth, fy = (pl.scrollTop + pl.clientHeight / 2) / pl.scrollHeight; $('div', pl).style.width = zoom * 100 + '%'; pl.scrollLeft = fx * pl.scrollWidth - pl.clientWidth / 2; pl.scrollTop = fy * pl.scrollHeight - pl.clientHeight / 2; };
  $('#zp').onclick = () => z(1.5); $('#zm').onclick = () => z(1 / 1.5); $('#ler').onclick = async () => { if (ocupado) return toast('Ainda estou lendo a planta. Espere um pouco.'); ocupado = true; try { await lerSozinho(o, p); } finally { ocupado = false; } };
  pl.onclick = e => {
    if (!modo) return; const r = sv.getBoundingClientRect(), pt = [(e.clientX - r.left) / r.width * p.w, (e.clientY - r.top) / r.height * p.h]; if (!p1) { p1 = pt; des(); return; }
    const a = p1, dx = Math.abs(pt[0] - a[0]), dy = Math.abs(pt[1] - a[1]);
    if (modo === 'escala') { const px = Math.hypot(dx, dy); if (px < S * 6) return; p1 = null; form('Quanto mede essa parede?', campo('d', 'Medida em metros', '', DEC + ' placeholder="Ex.: 3,50"'), v => { const x = metro(v.d); if (!(x > 0 && x < 100)) return 'Informe a medida em metros, por exemplo 3,50.'; m.esc = x / px; m.comodos.forEach(q => { if (q.ret) { q.larg = +((q.ret[2] - q.ret[0]) * m.esc).toFixed(2); q.comp = +((q.ret[3] - q.ret[1]) * m.esc).toFixed(2); } }); tamanhoAuto(m); }); des(); return; }
    if (dx < S * 5 || dy < S * 5) return; const ret = [Math.min(a[0], pt[0]), Math.min(a[1], pt[1]), Math.max(a[0], pt[0]), Math.max(a[1], pt[1])].map(x => +x.toFixed(1)); p1 = null; des(); editaComodo(o, null, { ret, larg: +(dx * m.esc).toFixed(2), comp: +(dy * m.esc).toFixed(2) });
  };
}
if (corrompido) setTimeout(() => toast('Os dados guardados estavam com defeito. Guardei uma cópia e abri uma obra vazia.'), 500);
pinta();
