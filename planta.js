/* Planta: guarda a imagem no próprio aparelho e lê nomes, medidas e áreas escritos nela.
   Nada é enviado para fora: a leitura acontece dentro do navegador. */
const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/', TESS = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
const poeScript = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('Sem internet para carregar o leitor. Tente de novo.')); }; document.head.append(s); });

const Fotos = {
  db: null,
  abre() { return this.db ||= new Promise((ok, no) => { const r = indexedDB.open('minha_obra', 1); r.onupgradeneeded = () => r.result.createObjectStore('plantas'); r.onsuccess = () => ok(r.result); r.onerror = () => { this.db = null; no(r.error); }; }); },
  async faz(modo, f) { const d = await this.abre(); return new Promise((ok, no) => { const t = d.transaction('plantas', modo), q = f(t.objectStore('plantas')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); },
  le(id) { return this.faz('readonly', s => s.get(id)); },
  grava(id, v) { return this.faz('readwrite', s => s.put(v, id)); },
  apaga(id) { return this.faz('readwrite', s => s.delete(id)); },
};

/* devolve { img: dataURL, w, h, textos: [{t,x,y}] } ; textos só existem em PDF com letras de verdade */
async function abrePlanta(arq) {
  const MAX = 2000, cv = document.createElement('canvas'), cx = cv.getContext('2d'); let textos = [], pag = 1, pags = 1;
  if (arq.type === 'application/pdf' || /\.pdf$/i.test(arq.name)) {
    if (!window.pdfjsLib) { await poeScript(PDFJS + 'pdf.min.js'); pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js'; }
    const pdf = await pdfjsLib.getDocument({ data: await arq.arrayBuffer(), isEvalSupported: false }).promise;
    /* projeto costuma ter capa: usa a página com mais nomes de cômodos escritos */
    pags = pdf.numPages; if (pags > 1) { let mais = 0; for (let k = 1; k <= Math.min(pags, 20); k++) { const n = (await (await pdf.getPage(k)).getTextContent()).items.filter(i => tipoDe(i.str)).length; if (n > mais) { mais = n; pag = k; } } if (!mais) { const r = parseInt(prompt(`Este PDF tem ${pags} páginas. Em qual delas está a planta da casa?`, '1')); if (r >= 1 && r <= pags) pag = r; } }
    const pg = await pdf.getPage(pag), v0 = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: MAX / Math.max(v0.width, v0.height) });
    cv.width = vp.width; cv.height = vp.height; cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height);
    await pg.render({ canvasContext: cx, viewport: vp }).promise;
    textos = (await pg.getTextContent()).items.filter(i => i.str.trim()).map(i => { const [x, y] = vp.convertToViewportPoint(i.transform[4] + i.width / 2, i.transform[5]); return { t: i.str.trim(), x, y }; });
  } else {
    const url = URL.createObjectURL(arq), im = new Image();
    try { im.src = url; await im.decode(); } catch { throw new Error('Não consegui abrir esse arquivo. Use foto (JPG ou PNG) ou PDF.'); } finally { URL.revokeObjectURL(url); }
    const k = Math.min(1, MAX / Math.max(im.naturalWidth, im.naturalHeight));
    cv.width = Math.round(im.naturalWidth * k); cv.height = Math.round(im.naturalHeight * k); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(im, 0, 0, cv.width, cv.height);
  }
  return { img: cv.toDataURL('image/jpeg', .85), w: cv.width, h: cv.height, textos, pag, pags };
}

async function leLetras(img, anda) {
  if (!window.Tesseract) await poeScript(TESS);
  const w = await Tesseract.createWorker('por', 1, { logger: m => m.status === 'recognizing text' && anda && anda(Math.round(m.progress * 100)) });
  try {
    await w.setParameters({ tessedit_pageseg_mode: '11' });
    const { data } = await w.recognize(img);
    return data.lines.map(l => ({ t: l.text.trim(), x: (l.bbox.x0 + l.bbox.x1) / 2, y: (l.bbox.y0 + l.bbox.y1) / 2 })).filter(l => l.t);
  } finally { await w.terminate(); }
}

const semAcento = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const NOMES = [
  [/\b(banheiro|banho|bwc|wc|lavabo|sanitario)\b/, 'banheiro'], [/\b(closet|despensa|deposito)\b/, 'corredor'], [/\b(suite|quarto|dormitorio|dorm|qto)\b/, 'quarto'], [/\b(cozinha|coz)\b/, 'cozinha'],
  [/\b(lavanderia|area de servico|a\.? ?servico|servico)\b/, 'lavanderia'], [/\b(sala|estar|jantar|living|escritorio|home)\b/, 'sala'],
  [/\b(corredor|circulacao|circ|hall)\b/, 'corredor'], [/\b(varanda|sacada|alpendre|area gourmet|gourmet)\b/, 'varanda'], [/\b(garagem|abrigo)\b/, 'garagem'],
];
const tipoDe = t => (NOMES.find(([r]) => r.test(semAcento(t))) || [])[1];
const dec = s => parseFloat(s.replace(',', '.'));
/* junta cada nome de cômodo com a medida (3,00 x 4,00) ou a área (12,00 m²) mais perto dele */
function achaComodos(textos, w, h) {
  const nomes = [], med = [];
  for (const { t, x, y } of textos) {
    const tipo = tipoDe(t);
    const l = t.match(/(\d{1,2}[.,]\d{1,2})\s*m?\s*[xX×]\s*(\d{1,2}[.,]\d{1,2})/), a = t.match(/(\d{1,3}[.,]\d{1,2})\s*m\s*(?:²|2|\?|")/i);
    const m = l ? { larg: dec(l[1]), comp: dec(l[2]) } : a ? { area: dec(a[1]) } : null;
    const nome = t.replace(/\d{1,3}[.,]\d.*$/, '').replace(/[aá]rea\s*[:=]?\s*$|a\s*=\s*$/i, '').replace(/[^\p{L}\d .]/gu, '').trim();
    if (tipo) nomes.push({ nome: nome || t, tipo, x, y, m });
    else if (m) med.push({ ...m, x, y });
  }
  const lim = Math.hypot(w, h) * .09, pares = [];
  nomes.forEach((n, i) => !n.m && med.forEach((m, j) => { const d = Math.hypot(n.x - m.x, (n.y - m.y)); if (d < lim) pares.push({ i, j, d: d - (m.larg ? lim * .05 : 0) }); }));
  const ui = new Set(), uj = new Set();
  for (const p of pares.sort((a, b) => a.d - b.d)) if (!ui.has(p.i) && !uj.has(p.j)) { ui.add(p.i); uj.add(p.j); nomes[p.i].m = med[p.j]; }
  return nomes.map(({ nome, tipo, m }) => {
    if (!m) return { nome, tipo, larg: null, comp: null };
    if (m.larg) return { nome, tipo, larg: m.larg, comp: m.comp };
    const lado = Math.sqrt(m.area / 1.25); return { nome, tipo, larg: +lado.toFixed(2), comp: +(m.area / lado).toFixed(2), chute: true };
  });
}
if (typeof module !== 'undefined') module.exports = { achaComodos, tipoDe };
