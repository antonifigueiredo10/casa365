/* Cálculo dos materiais. Consumos: composições SINAPI (Caixa), com perdas já incluídas, salvo onde dito.
   Estrutura (pilares, vigas, baldrame) é índice médio de casas térreas: serve para orçar, não para executar. */
const TIPOS = {
  quarto: { nome: 'Quarto' }, sala: { nome: 'Sala' }, cozinha: { nome: 'Cozinha' }, banheiro: { nome: 'Banheiro' }, lavanderia: { nome: 'Lavanderia' },
  corredor: { nome: 'Corredor, closet ou despensa' }, varanda: { nome: 'Varanda', aberto: true }, garagem: { nome: 'Garagem aberta', aberto: true },
};
const OPCOES = [
  { k: 'bloco', rot: 'Tijolo', l: [['b9', '9 × 19 × 19 cm, 8 furos'], ['b14', '14 × 19 × 29 cm, 9 furos']] },
  { k: 'fund', rot: 'Fundação', l: [['radier', 'Radier (laje no chão), 10 cm'], ['baldrame', 'Sapata e viga baldrame'], ['nao', 'Já está pronta, não calcular']] },
  { k: 'teto', rot: 'Teto', l: [['laje', 'Laje pré-moldada'], ['pvc', 'Forro de PVC'], ['gesso', 'Forro de gesso']] },
  { k: 'telha', rot: 'Telhado', l: [['ceramica', 'Telha cerâmica portuguesa'], ['fibro', 'Telha de fibrocimento 6 mm'], ['nao', 'Não calcular']] },
  { k: 'azul', rot: 'Azulejo até o teto', l: [['ban', 'Só nos banheiros'], ['todos', 'Banheiros, cozinha e lavanderia']] },
];
const NOTA = 'Estimativa para orçar uma casa térrea, com base nos consumos da tabela SINAPI, da Caixa. Aço, fundação, pilares, vigas e laje dependem do projeto do engenheiro e do solo. Não estão na conta: fôrmas de pilares, vigas e vergas, sarrafos, apoios da garagem e da varanda, paredes do oitão (acima do teto), portas da cozinha, da lavanderia e do corredor, calha, muro, fossa, caixa de gordura, canos da caixa d\'água até os ambientes e do esgoto até a rua, quadro de luz, disjuntores, padrão de energia, joelhos, luvas, cola e veda rosca, luminárias e acabamentos especiais.';

function calcula(med) {
  const n = s => { const x = parseFloat(String(s ?? '').replace(/[m\s]/gi, '').replace(',', '.')); return x > 0 ? x : 0; };
  const f1 = (v, d = 1) => v.toLocaleString('pt-BR', { maximumFractionDigits: d });
  const op = k => med.op[k] ?? OPCOES.find(o => o.k === k).l[0][0];
  const erros = [], avisos = [], L = n(med.L), C = n(med.C), pd = n(med.pd), Q = med.comodos.filter(q => q.larg > 0 && q.comp > 0);
  const vaz = med.comodos.length - Q.length, F = Q.filter(q => !TIPOS[q.tipo].aberto), Ab = Q.filter(q => TIPOS[q.tipo].aberto);
  if (!F.length) erros.push('Pelo menos um cômodo fechado, com largura e comprimento.');
  if (vaz) erros.push(`A medida de ${vaz} cômodo${vaz > 1 ? 's' : ''}.`);
  if (!L || !C) erros.push('A frente e o fundo da casa.');
  if (!pd) erros.push('O pé direito.'); else if (pd < 2.2 || pd > 5) erros.push('Um pé direito entre 2,20 e 5,00 m.');
  const per = n(med.per) || 2 * (L + C); if (n(med.per) && L && C && per < 2 * (L + C) * .98) erros.push(`O contorno não pode ser menor que ${f1(2 * (L + C), 2)} m, que é a volta do retângulo da casa.`);
  if (erros.length) return { erros, avisos, itens: [], resumo: [] };

  const pe = q => 2 * (q.larg + q.comp), ar = q => q.larg * q.comp, S = (l, f) => l.reduce((a, q) => a + f(q), 0), de = (...t) => F.filter(q => t.includes(q.tipo));
  const b14 = op('bloco') === 'b14', esp = b14 ? .19 : .14;            /* parede pronta: tijolo + 5 cm de reboco */
  const somaPer = S(F, pe), W = (somaPer + per) / 2;                    /* cada parede interna aparece em dois cômodos */
  const util = S(F, ar), casa = util + W * esp, aberta = S(Ab, ar), planta = casa + aberta;
  if (casa > L * C * 1.06) avisos.push(`Os cômodos com as paredes somam ${f1(casa)} m², mais do que cabe em ${f1(L, 2)} × ${f1(C, 2)} m. Confira as medidas.`);
  else if (n(med.per) && casa < L * C * .6) avisos.push(`Cômodos e paredes somam só ${f1(casa)} m². Confira se todos os cômodos entraram.`);
  else if (casa < L * C * .85 && !n(med.per)) avisos.push(`Cômodos e paredes somam ${f1(casa)} m² e a casa tem ${f1(L * C)} m². Pode estar faltando algum cômodo. Se a casa não é um retângulo, preencha o contorno.`);
  if (Q.some(q => q.chute)) avisos.push('Há cômodos lidos só pela área, com os lados aproximados. Confira para acertar as paredes.');

  if (Ab.length) avisos.push('Pilares, vigas e sapatas da garagem e da varanda não estão na conta. Peça ao engenheiro.');
  if (n(med.per) && op('telha') !== 'nao') avisos.push('Casa fora do retângulo: a cumeeira do segundo trecho e a calha do encontro dos telhados não estão na conta. Meça no projeto.');
  /* vãos */
  const P = .8 * 2.1, so = F.length === 1, pInt = so ? 0 : de('quarto', 'banheiro').length, pExt = so ? 1 : 2, jan = [];
  for (const q of F) {
    if (q.tipo === 'corredor') continue;
    const longa = q.tipo === 'sala' || q.tipo === 'quarto', alt = q.tipo === 'banheiro' ? .6 : longa ? 1.2 : 1, area = Math.max(ar(q) / (longa ? 6 : 8), .4);
    /* larguras comuns de loja; vão grande vira duas ou mais janelas */
    const k = Math.ceil(area / alt / 2 - 1e-6), larg = (longa ? [1, 1.2, 1.5, 2] : [.8, 1, 1.2, 1.5, 2]).find(x => x * k * alt >= area - 1e-6);
    for (let i = 0; i < k; i++) jan.push({ q, alt, larg });
  }
  const aJan = S(jan, j => j.larg * j.alt), vExt = pExt * P + aJan;
  const parede = Math.max(0, W * pd - vExt - pInt * P), fInt = Math.max(0, somaPer * pd - vExt - 2 * pInt * P), fExt = Math.max(0, per * pd - vExt);
  const molh = op('azul') === 'todos' ? de('banheiro', 'cozinha', 'lavanderia') : de('banheiro');
  const azul = S(molh, q => Math.max(0, pe(q) * pd - (q.tipo === 'banheiro' ? P : 0) - S(jan.filter(j => j.q === q), j => j.larg * j.alt)));

  /* acumulador: soma por material e guarda de onde veio */
  const M = new Map();
  const poe = (cod, nome, un, cat, v, onde, pac = 1, passo = 1) => { if (!(v > 0)) return; const m = M.get(cod) || { cod, nome, un, cat, pac, passo, v: 0, de: [] }; m.v += v; const d = m.de.find(x => x[0] === onde); d ? d[1] += v : m.de.push([onde, v]); M.set(cod, m); };
  const FU = 'Fundação e estrutura', PA = 'Paredes', RE = 'Reboco e massa', CO = 'Cobertura', PI = 'Piso e revestimento', PT = 'Pintura', EL = 'Elétrica', HI = 'Hidráulica', PJ = 'Portas e janelas';
  const cim = (kg, o) => poe('cimento', 'Cimento CP II, saco 50 kg', 'saco', FU, kg, o, 50), areia = (m3, o) => poe('areia', 'Areia média', 'm³', FU, m3, o, 1, .5), brita = (m3, o) => poe('brita1', 'Brita 1', 'm³', FU, m3, o, 1, .5);
  const concreto = (m3, o) => { cim(m3 * 362.66, o); areia(m3 * .7229, o); brita(m3 * .65, o); };
  const massa = (m3, o) => { cim(m3 * 196.63, o); poe('cal', 'Cal hidratada CH-I, saco 20 kg', 'saco', RE, m3 * 174.78, o, 20); areia(m3 * 1.1652, o); };
  const aco = (kg, o) => { poe('aco', 'Aço para estrutura, bitolas conforme o projeto', 'kg', FU, kg * 1.11, o); poe('arame', 'Arame recozido', 'kg', FU, kg * .025, o); };
  const tabua = (m, o) => poe('tabua', 'Tábua de pinus 2,5 × 23 cm', 'm', FU, m, o);

  const prego = (kg, o) => poe('pregof', 'Prego 17 × 27 para fôrma', 'kg', FU, kg, o), extra = S(Ab, q => 2 * Math.min(q.larg, q.comp)); /* contorno a mais das áreas abertas, estimado */
  const fu = op('fund');
  if (fu !== 'nao') poe('brita2', 'Brita 2', 'm³', FU, planta * .119, 'lastro de 10 cm no chão', 1, .5);
  if (fu === 'radier') {
    concreto(planta * .111365, 'radier'); poe('tela', 'Tela soldada Q-92', 'm²', FU, planta * 2.42, 'radier, duas camadas'); poe('lona', 'Lona preta 200 micra', 'm²', FU, planta * 1.04, 'radier'); tabua((per + extra) * .1 * 4.8, 'borda do radier'); prego((per + extra) * .1 * .0945, 'borda do radier');
  } else if (fu === 'baldrame') {
    const v = casa * .057; concreto(v * 1.16, 'sapata e baldrame'); aco(v * 69, 'sapata e baldrame'); tabua(W * .5 * 1.134, 'baldrame, usando a tábua 4 vezes'); prego(W * .5 * .079, 'baldrame');
    const m = planta * .069; cim(m * 212.02, 'piso de concreto magro'); areia(m * .8269, 'piso de concreto magro'); brita(m * .5782, 'piso de concreto magro');
    poe('asfalto', 'Emulsão asfáltica, balde 18 L', 'balde', FU, W * .64 * .65, 'baldrame, topo e lados', 18);
  }
  concreto(casa * .0506 * 1.103, 'pilares e vigas'); aco(casa * 4.34, 'pilares e vigas');
  const teto = op('teto');
  if (teto === 'laje') {
    poe('vigota', 'Laje pré-moldada H8 (vigota e lajota)', 'm²', FU, casa, 'área coberta da casa'); concreto(casa * .0596, 'capa da laje'); poe('aco42', 'Aço CA-60 4,2 mm, malha da laje', 'kg', FU, casa * .991, 'laje');
    poe('escora', 'Pontalete para escorar a laje', 'm', FU, casa * 1.74, 'laje'); tabua(casa * 2.14, 'escoramento da laje'); prego(casa * .04, 'escoramento da laje');
  }
  /* paredes */
  b14 ? poe('tijolo14', 'Tijolo cerâmico 14 × 19 × 29 cm, 9 furos', 'un', PA, parede * 18.0425, `${f1(parede)} m² de parede`) : poe('tijolo9', 'Tijolo cerâmico 9 × 19 × 19 cm, 8 furos', 'un', PA, parede * 27.0638, `${f1(parede)} m² de parede`);
  if (!b14) poe('telaam', 'Tela galvanizada para amarrar a parede', 'm', PA, parede * .8057, 'a cada duas fiadas');
  massa(parede * (b14 ? .025802 : .024557), 'assentar tijolo');
  const verga = S(jan, j => 2 * j.larg + 1.4) + (pInt + pExt) * 1.4; concreto(verga * (b14 ? .032 : .021), 'vergas e contravergas'); poe('aco8', 'Aço CA-50 8 mm, barra 12 m', 'barra', PA, verga * .8769, 'vergas e contravergas', .395 * 12);
  /* reboco */
  const ch = (fInt + fExt) * .0037; cim(ch * 427.74, 'chapisco'); poe('areiag', 'Areia grossa', 'm³', RE, ch * .9505, 'chapisco', 1, .5);
  massa(fInt * .0304, 'reboco de dentro'); massa(fExt * .0314, 'reboco de fora');
  if (teto === 'laje') poe('gessopo', 'Gesso em pó, saco 40 kg', 'saco', RE, util * 9.66, 'teto da laje', 40);
  /* forros */
  if (teto === 'pvc') { poe('pvc', 'Forro de PVC 20 cm', 'm²', CO, util * 1.0363, 'forro'); poe('pvcacab', 'Acabamento para forro de PVC, barra 6 m', 'barra', CO, somaPer * 1.1512, 'volta dos cômodos', 6); poe('canaleta', 'Perfil canaleta para forro, barra 3 m', 'barra', CO, util * 2.2212, 'forro', 3); poe('pendural', 'Pendural para forro', 'un', CO, util * 2.0446, 'forro'); poe('parafpvc', 'Parafuso para forro 25 mm', 'un', CO, util * 11, 'forro'); poe('aramef', 'Arame galvanizado', 'kg', CO, util * .0616, 'forro'); }
  if (teto === 'gesso') { poe('placagesso', 'Placa de gesso 60 × 60 cm', 'un', CO, util * 1.0414 / .36, 'forro'); poe('gessopo', 'Gesso em pó, saco 40 kg', 'saco', RE, util * 1.8127, 'forro', 40); poe('aramef', 'Arame galvanizado', 'kg', CO, util * .0217, 'forro'); poe('sisal', 'Sisal em fibra', 'kg', CO, util * .0078, 'forro'); }
  /* telhado: projeção com beiral de 60 cm */
  const te = op('telha'), proj = planta + (per + extra) * .6 + 1.44, cum = Math.max(L, C) + 1.2, tp = `${f1(proj)} m² com beiral de 60 cm`;
  if (te === 'ceramica') {
    poe('telha', 'Telha cerâmica portuguesa', 'un', CO, proj * 17.7485, tp); poe('cumeeira', 'Cumeeira cerâmica', 'un', CO, cum * 3, 'telhado de duas águas'); massa(cum * .011726, 'cumeeira');
    poe('ripa', 'Ripa 1,5 × 5 cm', 'm', CO, proj * 3.2922, tp); poe('caibro', 'Caibro 5 × 6 cm', 'm', CO, proj * 1.9564, tp); poe('terca', 'Viga de madeira 6 × 12 cm', 'm', CO, proj * .6584, tp); poe('prego', 'Prego para telhado', 'kg', CO, proj * .15, tp);
  } else if (te === 'fibro') { poe('fibro', 'Telha de fibrocimento 6 mm, 2,44 × 1,10 m', 'un', CO, proj * 1.274755 / 2.684, tp); poe('cumfibro', 'Cumeeira de fibrocimento', 'un', CO, cum * 1.0286, 'telhado de duas águas'); poe('terca', 'Viga de madeira 6 × 12 cm', 'm', CO, proj * .88, tp); poe('paraft', 'Parafuso 5/16" com vedação', 'un', CO, proj * 1.27 + cum * 4, 'telhas e cumeeira'); poe('prego', 'Prego para telhado', 'kg', CO, proj * .03, tp); }
  /* piso e azulejo */
  const pisoT = util + aberta; cim(pisoT * 20.37, 'contrapiso de 3 cm'); areia(pisoT * .0589, 'contrapiso de 3 cm'); poe('adesivo', 'Aditivo adesivo para argamassa', 'L', PI, pisoT * .21, 'contrapiso');
  for (const q of Q) { const a = ar(q); poe('piso', 'Piso cerâmico 45 × 45 cm', 'm²', PI, a * (a > 10 ? 1.06 : a >= 5 ? 1.071 : 1.1136), `${f1(pisoT)} m² de piso`); poe(TIPOS[q.tipo].aberto ? 'colante2' : 'colante', TIPOS[q.tipo].aberto ? 'Argamassa colante AC II, saco 20 kg' : 'Argamassa colante AC I, saco 20 kg', 'saco', PI, a * 9.1325, 'piso', 20); poe('rejunte', 'Rejunte', 'kg', PI, a * .188, 'piso'); }
  poe('azulejo', 'Azulejo 33 × 45 cm', 'm²', PI, azul * 1.0798, `${f1(azul)} m² de parede`); poe('colante', 'Argamassa colante AC I, saco 20 kg', 'saco', PI, azul * 6.85, 'azulejo', 20); poe('rejunte', 'Rejunte', 'kg', PI, azul * .222, 'azulejo');
  const rod = Math.max(0, S(F.filter(q => !molh.includes(q)), pe) - .8 * (2 * pInt + pExt - de('banheiro').length)); poe('piso', 'Piso cerâmico 45 × 45 cm', 'm²', PI, rod * .15, 'rodapé'); poe('colante', 'Argamassa colante AC I, saco 20 kg', 'saco', PI, rod * .6392, 'rodapé', 20); poe('rejunte', 'Rejunte', 'kg', PI, rod * .09, 'rodapé');
  poe('imper', 'Impermeabilizante de argamassa polimérica, caixa 18 kg', 'caixa', PI, S(de('banheiro', 'lavanderia'), q => ar(q) + pe(q) * .3) * 3.4615, 'piso e 30 cm de parede dos banheiros e da lavanderia', 18);
  /* pintura */
  const pin = Math.max(0, fInt - azul), tet = teto === 'pvc' ? 0 : util, L18 = 18;
  poe('selador', 'Selador acrílico, lata 18 L', 'lata', PT, (pin + tet) * .1666, 'dentro', L18); poe('selador', 'Selador acrílico, lata 18 L', 'lata', PT, fExt * .1666, 'fora', L18);
  const um = de('banheiro', 'cozinha', 'lavanderia'), umida = Math.min(pin + tet, S(um.filter(q => !molh.includes(q)), q => Math.max(0, pe(q) * pd - S(jan.filter(j => j.q === q), j => j.larg * j.alt))) + (tet ? S(um, ar) : 0));
  poe('massac', 'Massa corrida, lata 25 kg', 'lata', PT, (pin + tet - umida) * 1.3389, 'ambientes secos, 2 demãos', 25); poe('massaa', 'Massa acrílica, lata 25 kg', 'lata', PT, umida * 1.3389, 'áreas úmidas, mesmo consumo da massa corrida', 25);
  poe('tintai', 'Tinta acrílica para dentro, lata 18 L', 'lata', PT, (pin + tet) * .2285, `${f1(pin + tet)} m², 2 demãos`, L18); poe('tintae', 'Tinta acrílica para fora, lata 18 L', 'lata', PT, fExt * .2285, `${f1(fExt)} m², 2 demãos`, L18); poe('lixa', 'Lixa 120', 'un', PT, (pin + tet) * .0802, 'massa corrida');
  /* elétrica: mínimos da NBR 5410 */
  const luz = Q.length, tom = S(Q, q => q.tipo === 'sala' || q.tipo === 'quarto' ? Math.ceil(pe(q) / 5 - 1e-9) : q.tipo === 'cozinha' || q.tipo === 'lavanderia' ? Math.max(2, Math.ceil(pe(q) / 3.5 - 1e-9)) : q.tipo === 'banheiro' || q.tipo === 'varanda' || ar(q) <= 6 ? 1 : Math.ceil(pe(q) / 5 - 1e-9)), chu = de('banheiro').length;
  poe('cabo15', 'Cabo flexível 1,5 mm², rolo 100 m', 'rolo', EL, luz * 10.7114, `${luz} pontos de luz`, 100); poe('cabo25', 'Cabo flexível 2,5 mm², rolo 100 m', 'rolo', EL, luz * 1.4786, 'luz', 100); poe('cabo25', 'Cabo flexível 2,5 mm², rolo 100 m', 'rolo', EL, tom * 10.531, `${tom} tomadas`, 100); poe('cabo6', 'Cabo flexível 6 mm²', 'm', EL, chu * 25.5, 'chuveiro, confirmar bitola com o eletricista');
  poe('eletroduto', 'Conduíte corrugado 25 mm, rolo 50 m', 'rolo', EL, luz * 3.46 + tom * 2.499 + chu * 7.73, 'luz, tomadas e chuveiro', 50); poe('cx42', 'Caixa de luz 4 × 2', 'un', EL, luz + tom + chu, 'interruptores, tomadas e chuveiro'); poe('cxoct', 'Caixa octogonal de teto', 'un', EL, luz, 'pontos de luz'); poe('interr', 'Interruptor simples com placa', 'un', EL, luz, 'um por ponto de luz'); poe('tomada', 'Tomada 10 A com placa', 'un', EL, tom, 'mínimo da norma NBR 5410');
  /* hidráulica */
  const ba = chu, co = de('cozinha').length, la = de('lavanderia').length, am = 'banheiros, cozinha e lavanderia';
  poe('t25', 'Tubo soldável 25 mm, barra 6 m', 'barra', HI, ba * 2.485 + co * 5.24 + la * 4.33, am, 6); poe('t20', 'Tubo soldável 20 mm, barra 6 m', 'barra', HI, ba * 2.985 + co * .925, 'banheiros e cozinha', 6); poe('e100', 'Tubo de esgoto 100 mm, barra 6 m', 'barra', HI, ba * 3.8362, 'banheiros', 6); poe('e50', 'Tubo de esgoto 50 mm, barra 6 m', 'barra', HI, ba * .9486 + co * 2.386 + la * 1.7332, am, 6); poe('e40', 'Tubo de esgoto 40 mm, barra 6 m', 'barra', HI, ba * 1.8668, 'banheiros', 6);
  poe('reg', 'Registro de gaveta 3/4"', 'un', HI, ba + co + la, 'um por ambiente molhado'); poe('sif', 'Caixa sifonada 150 × 150 mm', 'un', HI, ba, 'banheiros'); poe('vaso', 'Vaso sanitário com caixa', 'un', HI, ba, 'banheiros'); poe('lavat', 'Lavatório com torneira', 'un', HI, ba, 'banheiros'); poe('chuv', 'Chuveiro elétrico', 'un', HI, ba, 'banheiros'); poe('pia', 'Pia de cozinha com torneira', 'un', HI, co, 'cozinha'); poe('tanque', 'Tanque com torneira', 'un', HI, la, 'lavanderia');
  const mor = Math.max(2, de('quarto').length * 2), lit = Math.max(500, mor * 150), cx = [500, 1000, 1500, 2000, 3000, 5000].find(x => x >= lit) || Math.ceil(lit / 1000) * 1000; poe('cxagua', `Caixa d'água ${f1(cx)} L`, 'un', HI, ba + co + la ? 1 : 0, `${mor} moradores, 150 L por dia cada`);
  /* portas e janelas */
  poe('porta', 'Porta interna 0,80 × 2,10 m com batente e fechadura', 'un', PJ, pInt, 'quartos e banheiros'); poe('portae', 'Porta externa 0,80 × 2,10 m com batente e fechadura', 'un', PJ, pExt, 'entrada e fundos');
  for (const j of jan) { const t = `${f1(j.larg, 2)} × ${f1(j.alt, 2)}`; poe('jan' + Math.round(j.larg * 100) + 'x' + Math.round(j.alt * 100), `Janela ${t} m, ou maior`, 'un', PJ, 1, j.q.nome); }

  const ordem = [FU, PA, RE, CO, PI, PT, EL, HI, PJ];
  const itens = [...M.values()].map(m => {
    const q = v => Math.ceil(v / m.pac / m.passo - 1e-9) * m.passo, partes = m.de.length > 1 ? m.de.map(([o, v]) => m.un === 'un' && m.cat === PJ ? o : `${o} ${f1(v / m.pac)}`).join(', ') : m.de[0][0];
    return { cod: m.cod, nome: m.nome, un: m.un, cat: m.cat, qtd: +q(m.v).toFixed(2), exato: m.v / m.pac, conta: partes[0].toUpperCase() + partes.slice(1) };
  }).sort((a, b) => ordem.indexOf(a.cat) - ordem.indexOf(b.cat));
  return { vaos: jan.map(j => ({ nome: j.q.nome, larg: j.larg })), erros, avisos, itens, resumo: [['área da casa, com paredes', f1(casa) + ' m²'], ['parede para levantar', f1(parede) + ' m²'], ['piso', f1(pisoT) + ' m²'], ['telhado, com beiral', te === 'nao' ? 'fora' : f1(proj) + ' m²']] };
}
if (typeof module !== 'undefined') module.exports = { calcula, TIPOS, OPCOES };
