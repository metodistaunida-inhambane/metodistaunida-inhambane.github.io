/* Lógica do site. As configurações ficam em config.js. */

const $ = id => document.getElementById(id);
const demo = !CONFIG.supabaseUrl, SB = CONFIG.supabaseUrl, KEY = CONFIG.supabaseKey;
const meses = ["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const hoje = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0,10);
const t5 = v => v ? String(v).slice(0,5) : "";
const mb = n => (n / 1048576).toFixed(1) + " MB";
/* datas de lançamento/expiração: sem data = sempre visível (itens antigos continuam a aparecer) */
const pad = n => String(n).padStart(2, "0");
const dhBR = s => { const d = new Date(s); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const paraLocal = s => { const d = new Date(s); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const maisUmDia = s => { const d = new Date(s); d.setDate(d.getDate() + 1); return d; };
const noAr = x => { const t = Date.now(); return (!x.publicar_em || new Date(x.publicar_em) <= t) && (!x.expirar_em || new Date(x.expirar_em) > t); };
function estado(x){
  const t = Date.now();
  if (x.publicar_em && new Date(x.publicar_em) > t) return ["agendado", "Agendado para " + dhBR(x.publicar_em)];
  if (x.expirar_em && new Date(x.expirar_em) <= t) return ["expirado", "Expirou em " + dhBR(x.expirar_em)];
  return ["noar", x.expirar_em ? "No ar até " + dhBR(x.expirar_em) : "No ar"];
}
let eventos = [], docs = [], extra = [], token = null, admin = false, grupo = "geral", pg = "geral", pronto = false;
let dEv = [
  {id:"1",grupo:"geral",titulo:"Ceia do Senhor",data:"2026-12-06",inicio:"19:00",fim:"20:30",local:"Templo principal",descricao:""},
  {id:"2",grupo:"geral",titulo:"Culto de Natal",data:"2026-12-24",inicio:"20:00",fim:"21:30",local:"Templo principal",descricao:""},
  {id:"3",grupo:"jmu",titulo:"Encontro da juventude",data:"2026-12-05",inicio:"15:00",fim:"17:00",local:"Salão da igreja",descricao:"Louvor, estudo e convívio."},
  {id:"4",grupo:"mmu",titulo:"Reunião das mulheres",data:"2026-12-12",inicio:"14:00",fim:"16:00",local:"Salão da igreja",descricao:""}];
let dDoc = [];

const H = () => ({apikey:KEY, Authorization:"Bearer " + (token || KEY), "Content-Type":"application/json"});
async function rest(p, m = "GET", b, x = {}){
  const r = await fetch(SB + "/rest/v1/" + p, {method:m, headers:{...H(), ...x}, body:b ? JSON.stringify(b) : undefined});
  if (!r.ok) {   // guarda o motivo que o Supabase devolveu, para erro() o poder mostrar
    const j = await r.json().catch(() => ({}));
    throw Object.assign(new Error(String(j.message || j.msg || j.error_description || "")), {status:r.status, code:j.code || "", detalhe:j.details || j.hint || ""});
  }
  return m === "GET" ? r.json() : null;
}
/* ---- armazenamento de ficheiros (Storage): lê o motivo real e apaga com o pedido que o supabase-js usa ---- */
async function erroArmaz(r){
  const j = await r.json().catch(() => ({}));
  return Object.assign(new Error(String(j.message || j.error || "")), {status:r.status, code:j.message && j.error ? String(j.error) : "", armaz:true});
}
async function apagarFicheiros(bucket, caminhos){
  if (!caminhos.length) return;
  const r = await fetch(`${SB}/storage/v1/object/${bucket}`, {method:"DELETE", headers:H(), body:JSON.stringify({prefixes:caminhos})});
  if (!r.ok) throw await erroArmaz(r);
  const feitos = await r.json().catch(() => caminhos);   // o Supabase devolve a lista do que apagou; vazia = não apagou nada
  if (Array.isArray(feitos) && feitos.length < caminhos.length) throw Object.assign(new Error("o armazenamento não apagou o arquivo (ele não existe ou falta permissão)"), {armaz:true});
}
const erro = (x, acao) => {
  if (x && x.status === 401) { alert("Sessão expirada. Entre novamente."); sair(); return; }
  const m = String((x && x.message) || ""), c = (x && x.code) || "";
  const dica = /permission denied for/i.test(m) ? "A conta está certa, mas falta dar permissão à tabela no Supabase: rode o SQL de permissões (permissoes-supabase.sql) e tente de novo."
    : /column|schema cache/i.test(m) || c === "PGRST204" || c === "42703" ? "Falta atualizar a base de dados: rode o SQL da migração no Supabase (projeto certo) e tente de novo."
    : /relation .* does not exist|could not find the table/i.test(m) || c === "42P01" || c === "PGRST205" ? "Falta criar uma tabela no Supabase: rode o SQL da migração."
    : x && x.armaz && !(x.status >= 500) ? "Pode faltar permissão no armazenamento de arquivos do Supabase: rode o SQL permissoes-armazenamento.sql e tente de novo."
    : c === "42501" || (x && x.status === 403) ?"A regra de segurança recusou: confirme que a conta é de administrador."
    : "";
  alert("Não foi possível " + acao + "." + (dica ? "\n\n" + dica : "") + (x && (x.status || m) ? "\n\nDetalhe técnico: " + (x.status ? x.status + " " : "") + (c ? c + " " : "") + m + (x.detalhe ? " (" + x.detalhe + ")" : "") : ""));
};

async function google(){
  extra = [];
  if (!CONFIG.googleCalendarId) return;
  try {
    const r = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(CONFIG.googleCalendarId)}/events?key=${CONFIG.googleApiKey}&singleEvents=true&orderBy=startTime&maxResults=25&timeMin=${encodeURIComponent(new Date().toISOString())}`);
    if (!r.ok) return;
    extra = (await r.json()).items.map(g => { const s = g.start.dateTime || g.start.date, e = g.end && g.end.dateTime;
      return {id:"g:" + g.id, grupo:"geral", titulo:g.summary || "(sem título)", data:s.slice(0,10), inicio:g.start.dateTime ? s.slice(11,16) : "", fim:e ? e.slice(11,16) : "", local:g.location || "", descricao:g.description || ""}; });
  } catch {}   // se o Google falhar, o site segue normal
}
async function carregar(){
  try {
    if (demo) { eventos = dEv; reunioes = dRe; noticias = dNo; avisos = dAv; }
    else {
      // se a tabela "avisos" ainda não existir no Supabase, o resto do site continua a funcionar
      const [a, b, c, d] = await Promise.all([rest("eventos?select=*&order=data.asc"), rest("reunioes?select=*&order=data.asc"), rest("noticias?select=*&order=data.desc"), rest("avisos?select=*&order=publicar_em.desc").catch(() => [])]);
      eventos = a.map(e => ({...e, inicio:t5(e.inicio), fim:t5(e.fim)})); reunioes = b.map(r => ({...r, hora:t5(r.hora)})); noticias = c; avisos = d;
    }
  }
  catch { $("events").innerHTML = '<div class="ev"><div><h3>Não foi possível carregar a agenda</h3><p>Tente novamente em instantes.</p></div></div>'; return; }
  await google(); pronto = true; render();
  if (admin) painel();
}
function render(){ renderMais();
  if (!pronto) { $("events").innerHTML = '<div class="ev"><div><p>Carregando…</p></div></div>'; return; }
  const l = [...eventos, ...extra].filter(e => e.grupo === grupo && e.data >= hoje() && noAr(e)).sort((a,b) => (a.data + (a.inicio || "")).localeCompare(b.data + (b.inicio || "")));
  $("events").innerHTML = l.length ? l.map(e => { const [, m, d] = e.data.split("-");
    const info = [e.inicio && e.inicio + (e.fim ? "–" + e.fim : ""), esc(e.local)].filter(Boolean).join(" · ");
    return `<div class="ev"><time datetime="${e.data}">${d}<small>${meses[m-1]}</small></time><div><h3>${esc(e.titulo)}</h3><p>${info}</p>${e.descricao ? `<p>${esc(e.descricao)}</p>` : ""}</div></div>`;
  }).join("") : '<div class="ev"><div><h3>Sem eventos por enquanto</h3><p>Volte em breve para ver a nova agenda.</p></div></div>';
}

/* ---- abas dos grupos ---- */
$("tabs").innerHTML = GRUPOS.map(g => `<button role="tab" data-g="${g.id}">${esc(g.nome)}</button>`).join("");
$("fgrupo").innerHTML = GRUPOS.map(g => `<option value="${g.id}">${esc(g.nome)}</option>`).join("");
function irGrupo(id){
  grupo = id; const g = GRUPOS.find(x => x.id === id);
  document.querySelectorAll("#tabs button").forEach(b => b.setAttribute("aria-selected", b.dataset.g === id));
  document.querySelectorAll("[data-only=geral]").forEach(el => el.hidden = id !== "geral");
  $("grupoHead").hidden = id === "geral";
  $("gNome").textContent = g.nome;
  $("gDesc").textContent = g.desc || `Agenda, avisos e atividades do grupo ${g.nome}${g.completo ? " (" + g.completo + ")" : ""}.`;
  $("agTitulo").textContent = id === "geral" ? "Agenda da igreja" : "Agenda " + g.nome;
  $("fgrupo").value = id; render(); scrollTo({top:0});
}
$("tabs").onclick = e => { const b = e.target.closest("button"); if (b) irGrupo(b.dataset.g); };

/* ---- nota de boas-vindas: só na primeira visita (o navegador guarda que já foi vista).
   Para mostrá-la de novo a todos depois de mudar o texto, troque "bv1" por "bv2". ---- */
let bvVisto = false; try { bvVisto = !!localStorage.getItem("bv1"); } catch {}
$("dlgBV").addEventListener("close", () => { try { localStorage.setItem("bv1", "1"); } catch {} });
if (!bvVisto) $("dlgBV").showModal();

/* ---- login e painel ---- */
$("lnote").textContent = demo ? "Modo demonstração: qualquer e-mail e senha funcionam." : "";
$("login").onclick = () => { if (admin) return sair(); $("lerr").textContent = ""; $("dlgL").showModal(); };
$("lcancel").onclick = () => $("dlgL").close();
$("lf").onsubmit = async e => {
  e.preventDefault(); const v = Object.fromEntries(new FormData(e.target));
  try {
    if (demo) token = "demo";
    else {
      const r = await fetch(SB + "/auth/v1/token?grant_type=password", {method:"POST", headers:{apikey:KEY, "Content-Type":"application/json"}, body:JSON.stringify({email:v.email, password:v.senha})});
      if (!r.ok) {
        const j = await r.json().catch(() => ({})), m = String(j.error_description || j.msg || j.message || "");
        $("lerr").textContent = /invalid login/i.test(m) ? "E-mail ou senha incorretos."
          : /not confirmed/i.test(m) ? "Esta conta ainda não foi confirmada no Supabase."
          : /api key/i.test(m) ? "Chave do Supabase inválida: confira o config.js."
          : /disabled/i.test(m) ? "O login por e-mail está desligado no Supabase."
          : "Não foi possível entrar (" + (m || r.status) + ").";
        return;
      }
      token = (await r.json()).access_token;
      const ad = await fetch(SB + "/rest/v1/rpc/is_admin", {method:"POST", headers:H(), body:"{}"});
      if (!ad.ok || !(await ad.json())) { token = null; $("lerr").textContent = "Esta conta não é de administrador."; return; }
      try { sessionStorage.setItem("tk", token); } catch {}
    }
    $("dlgL").close(); e.target.reset(); entrou();
  } catch { $("lerr").textContent = "Sem ligação ao servidor. Verifique a internet e a URL no config.js."; }
};
async function entrou(quieto){
  admin = true; $("login").textContent = "Sair"; $("navPainel").hidden = false; $("painel").hidden = false;
  await painel(); if (!quieto) $("painel").scrollIntoView();
}
function sair(){
  admin = false; token = null; try { sessionStorage.removeItem("tk"); } catch {}
  $("login").textContent = "Entrar"; $("navPainel").hidden = true; $("painel").hidden = true;
}
$("sair").onclick = sair;
const tipoDe = d => { const t = d.tipo || ""; return t.startsWith("video") ? "Vídeo" : t.startsWith("image") ? "Imagem" : t.startsWith("audio") ? "Áudio" : t.includes("pdf") ? "PDF" : d.arquivo ? "Arquivo" : "Mensagem"; };
let reunioes = [], noticias = [], avisos = [], ps = "eventos", midiaAtual = [];
let dAv = [
  {id:"a1",grupo:"geral",titulo:"Cantata de Natal",texto:"Nosso coral prepara uma noite especial de músicas e leituras sobre o nascimento de Jesus. Convide amigos e vizinhos.",publicar_em:"2026-11-28T08:00:00Z"},
  {id:"a2",grupo:"geral",titulo:"Campanha do agasalho",texto:"Entregue roupas e cobertores na secretaria até o fim de dezembro.",publicar_em:"2026-11-27T08:00:00Z"},
  {id:"a3",grupo:"geral",titulo:"Atualização de cadastro",texto:"Envie seus dados e documentos pelo formulário abaixo.",publicar_em:"2026-11-26T08:00:00Z"}];
let dRe = [{id:"r1",grupo:"geral",titulo:"Reunião do conselho",data:"2026-12-02",hora:"18:00",local:"Sala do conselho",assuntos:["Abertura e oração","Balanço do ano","Preparação do Natal","Assuntos gerais"]}];
let dNo = [{id:"n1",grupo:"geral",titulo:"Exemplo de notícia: culto de ação de graças",data:"2026-11-22",texto:"Este é um texto de exemplo. Aqui o responsável escreve a notícia completa e adiciona fotos e vídeos do acontecimento.\n\nUse uma linha em branco para separar os parágrafos.",midia:[]}];
const dataBR = s => s.split("-").reverse().join("/");
const nomeG = id => (GRUPOS.find(g => g.id === id) || {}).nome || id;
const murl = m => m.u || `${SB}/storage/v1/object/public/noticias/${m.p}`;

/* ---- parte pública: reuniões e notícias ---- */
function renderMais(){
  if (!pronto) return;
  const R = reunioes.filter(r => r.grupo === grupo && r.data >= hoje() && noAr(r)).sort((a,b) => (a.data + (a.hora || "")).localeCompare(b.data + (b.hora || "")));
  $("reunioes").hidden = !R.length;
  $("rlist").innerHTML = R.map(r => { const [, m, d] = r.data.split("-"), as = r.assuntos || [];
    return `<article class="rc"><time>${d}<small>${meses[m-1]}</small></time><div><h3>${esc(r.titulo)}</h3><p class="meta">${[r.hora && "às " + r.hora, esc(r.local)].filter(Boolean).join(" · ")}</p>${as.length ? `<b class="at">Assuntos a tratar</b><ol>${as.map(a => `<li>${esc(a)}</li>`).join("")}</ol>` : ""}</div></article>`; }).join("");
  const A = avisos.filter(a => a.grupo === grupo && noAr(a)).sort((a,b) => (b.publicar_em || "").localeCompare(a.publicar_em || "")), [ft, ...resto] = A;
  $("avisos").hidden = !A.length; $("alist").classList.toggle("solo", A.length < 2);
  $("alist").innerHTML = A.length ? `<div class="feature"><h3>${esc(ft.titulo)}</h3><p>${esc(ft.texto)}</p></div>` +
    (resto.length ? `<div class="side">${resto.map(a => `<div><h3>${esc(a.titulo)}</h3><p>${esc(a.texto)}</p></div>`).join("")}</div>` : "") : "";
  const N = noticias.filter(n => n.grupo === grupo && noAr(n)).sort((a,b) => b.data.localeCompare(a.data));
  $("noticias").hidden = !N.length;
  $("nlist").innerHTML = N.map(n => { const c = (n.midia || []).find(m => m.t.startsWith("image")), tx = n.texto || "";
    return `<article class="nc" data-n="${esc(n.id)}" tabindex="0">${c ? `<img src="${esc(murl(c))}" alt="" loading="lazy">` : '<div class="nph"></div>'}<div class="nb"><small>${dataBR(n.data)}</small><h3>${esc(n.titulo)}</h3><p>${esc(tx.slice(0,110))}${tx.length > 110 ? "…" : ""}</p></div></article>`; }).join("");
}
function lerNoticia(id){
  const n = noticias.find(x => x.id === id); if (!n) return; const med = n.midia || [];
  $("nBody").innerHTML = `<small>${dataBR(n.data)} · ${esc(nomeG(n.grupo))}</small><h2>${esc(n.titulo)}</h2><div class="tx">${esc(n.texto)}</div>` +
    (med.length ? `<div class="gal">${med.map(m => m.t.startsWith("video") ? `<video controls preload="metadata" playsinline src="${esc(murl(m))}"></video>` : `<img src="${esc(murl(m))}" alt="" loading="lazy">`).join("")}</div>` : "");
  $("dlgN").showModal(); $("dlgN").scrollTop = 0;
}
$("nlist").onclick = e => { const a = e.target.closest("[data-n]"); if (a) lerNoticia(a.dataset.n); };
$("nlist").onkeydown = e => { if (e.key === "Enter") { const a = e.target.closest("[data-n]"); if (a) lerNoticia(a.dataset.n); } };
$("nx").onclick = () => $("dlgN").close();
$("dlgN").onclick = e => { if (e.target === $("dlgN") && !$("dlgN").classList.contains("cheio")) $("dlgN").close(); };   // em tela cheia não há "fora" para clicar
document.querySelectorAll("[data-fechar]").forEach(b => b.onclick = () => b.closest("dialog").close());

/* ---- botão de expandir / tela cheia nas janelas (leitor de notícias e editores) ----
   Expande a janela para ocupar o ecrã todo (e, onde o navegador deixa, esconde também as barras dele). */
const ICO_EXP = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>';
const ICO_RED = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/></svg>';
function expandir(d, ligar){
  d.classList.toggle("cheio", ligar);
  const b = d.querySelector(".dexp"), t = ligar ? "Reduzir janela" : "Expandir janela";
  b.innerHTML = ligar ? ICO_RED : ICO_EXP; b.title = t; b.setAttribute("aria-label", t);
  try {
    if (ligar && d.requestFullscreen && !document.fullscreenElement) d.requestFullscreen().catch(() => {});
    else if (!ligar && document.fullscreenElement === d) document.exitFullscreen().catch(() => {});
  } catch {}
}
["dlgN", "dlg", "dlgR", "dlgNw", "dlgAv"].forEach(id => {
  const d = $(id), b = document.createElement("button");
  b.type = "button"; b.className = "dexp"; d.prepend(b); expandir(d, false);
  b.onclick = () => expandir(d, !d.classList.contains("cheio"));
  d.addEventListener("close", () => expandir(d, false));   // abre sempre no tamanho normal
});
document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement) document.querySelectorAll("dialog.cheio").forEach(d => expandir(d, false)); });   // Esc / gesto de voltar

/* ---- painel do responsável ---- */
async function painel(){
  try { docs = demo ? dDoc : await rest("documentos?select=*&order=criado_em.desc"); }
  catch (x) { if (x && x.status === 401) { alert("Sessão expirada. Entre novamente."); return sair(); } docs = []; }
  const L = {eventos:eventos, reunioes:reunioes, noticias:noticias, avisos:avisos, docs:docs};
  for (const k in L) L[k] = L[k].filter(x => x.grupo === pg);
  const act = id => `<div class="act"><button data-a="editar" data-id="${esc(id)}">Editar</button><button data-a="apagar" data-id="${esc(id)}">Apagar</button></div>`;
  const tag = x => { const [c, t] = estado(x); return `<small class="st ${c}">${t}</small>`; };
  const R = {
    eventos: e => `<div class="it"><b>${esc(e.titulo)}</b><small>${dataBR(e.data)}${e.inicio ? " · " + e.inicio + (e.fim ? "–" + e.fim : "") : ""}${e.local ? " · " + esc(e.local) : ""}</small>${tag(e)}${act(e.id)}</div>`,
    reunioes: r => `<div class="it"><b>${esc(r.titulo)}</b><small>${dataBR(r.data)}${r.hora ? " · " + r.hora : ""}${r.local ? " · " + esc(r.local) : ""} · ${(r.assuntos || []).length} assunto(s)</small>${tag(r)}${act(r.id)}</div>`,
    noticias: n => `<div class="it"><b>${esc(n.titulo)}</b><small>${dataBR(n.data)} · ${(n.midia || []).length} foto(s)/vídeo(s)</small>${tag(n)}${act(n.id)}</div>`,
    avisos: a => `<div class="it"><b>${esc(a.titulo)}</b><small>${esc((a.texto || "").slice(0, 90))}${(a.texto || "").length > 90 ? "…" : ""}</small>${tag(a)}${act(a.id)}</div>`,
    docs: d => `<div class="it"><b>${esc(d.arquivo_nome || d.assunto || "Mensagem")}</b><small>${tipoDe(d)}${d.tamanho ? " · " + mb(d.tamanho) : ""} · ${new Date(d.criado_em).toLocaleDateString("pt-PT")}</small><small>De: ${esc(d.nome)}${d.contato ? " (" + esc(d.contato) + ")" : ""} · ${esc(d.assunto)}</small>${d.mensagem ? `<p>${esc(d.mensagem)}</p>` : ""}<div class="act">${d.arquivo ? `<button data-a="baixar" data-id="${esc(d.id)}">Baixar</button>` : ""}<button data-a="apagar" data-id="${esc(d.id)}">Apagar</button></div></div>`};
  $("pchips").innerHTML = GRUPOS.map(g => `<button data-p="${g.id}" aria-pressed="${g.id === pg}">${esc(g.nome)}</button>`).join("");
  $("ptabs").innerHTML = Object.entries({eventos:"Eventos", reunioes:"Reuniões", noticias:"Notícias", avisos:"Avisos", docs:"Documentos"}).map(([k, n]) => `<button data-s="${k}" aria-pressed="${k === ps}">${n}<i>${L[k].length}</i></button>`).join("");
  $("pTit").textContent = {eventos:"Eventos", reunioes:"Reuniões", noticias:"Notícias", avisos:"Avisos", docs:"Documentos recebidos"}[ps] + " · " + nomeG(pg);
  $("novo").hidden = ps === "docs"; $("novo").textContent = {eventos:"Novo evento", reunioes:"Nova reunião", noticias:"Nova notícia", avisos:"Novo aviso"}[ps] || "";
  const chave = x => x.data || x.publicar_em || "";
  const lista = L[ps].slice().sort((a,b) => chave(b).localeCompare(chave(a)));
  $("plist").innerHTML = lista.length ? lista.map(R[ps]).join("") : '<p class="lead">Nada por aqui ainda.</p>';
}
$("painel").onclick = e => {
  const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
  if (d.p) { pg = d.p; painel(); }
  else if (d.s) { ps = d.s; painel(); }
  else if (d.a === "editar") abrirK(ps, d.id);
  else if (d.a === "apagar") apagarItem(ps, d.id);
  else if (d.a === "baixar") baixar(docs.find(x => x.id === d.id));
};
const abrirK = (k, id) => k === "eventos" ? abrir(eventos.find(x => x.id === id)) : k === "reunioes" ? abrirR(reunioes.find(x => x.id === id)) : k === "avisos" ? abrirA(avisos.find(x => x.id === id)) : abrirN(noticias.find(x => x.id === id));
$("novo").onclick = () => abrirK(ps);
async function apagarItem(k, id){
  if (k === "docs") return apagarDoc(docs.find(x => x.id === id));
  if (k === "eventos") return apagarEv(id);
  if (!confirm("Apagar este item?")) return;
  try {
    if (demo) { if (k === "reunioes") dRe = dRe.filter(x => x.id !== id); else if (k === "avisos") dAv = dAv.filter(x => x.id !== id); else dNo = dNo.filter(x => x.id !== id); }
    else {
      if (k === "noticias") await apagarFicheiros("noticias", ((noticias.find(x => x.id === id) || {}).midia || []).filter(m => m.p).map(m => m.p)).catch(() => {});
      await rest(k + "?id=eq." + id, "DELETE");
    }
    await carregar();
  } catch (x) { erro(x, "apagar"); }
}

/* ---- datas de lançamento e expiração (comuns aos editores) ----
   Lançar: "Agora" por predefinição, ou uma data e hora à escolha.
   Expira em: por predefinição 1 dia depois do lançamento; vazio = nunca expira. */
function iniciarDatas(form, antes){
  form.insertBefore($("tplDatas").content.cloneNode(true), antes || form.lastElementChild);
  const E = form.elements;
  form.addEventListener("change", e => {
    if (e.target === E.expirar_em) { form.dataset.expManual = "1"; return; }   // a pessoa escolheu: não mexer mais
    if (e.target !== E.pub_modo && e.target !== E.publicar_em) return;
    if (E.pub_modo.value === "data" && !E.publicar_em.value) E.publicar_em.value = paraLocal(new Date());
    E.publicar_em.closest("label").hidden = E.pub_modo.value === "agora";
    if (!form.dataset.expManual) { const ini = E.pub_modo.value === "agora" ? new Date() : new Date(E.publicar_em.value); E.expirar_em.value = paraLocal(maisUmDia(isNaN(ini) ? new Date() : ini)); }
  });
}
function preencherDatas(form, it){
  const E = form.elements, ed = it && it.id;
  form.querySelector(".derr").textContent = "";
  if (ed && it.publicar_em) { E.pub_modo.value = "data"; E.publicar_em.value = paraLocal(it.publicar_em); }
  else { E.pub_modo.value = "agora"; E.publicar_em.value = ""; }
  E.publicar_em.closest("label").hidden = E.pub_modo.value === "agora";
  if (ed) { E.expirar_em.value = it.expirar_em ? paraLocal(it.expirar_em) : ""; form.dataset.expManual = "1"; }
  else { delete form.dataset.expManual; E.expirar_em.value = paraLocal(maisUmDia(new Date())); }
}
function lerDatas(form, v){   // troca pub_modo/datas do formulário por publicar_em/expirar_em (ISO); false = inválido
  const pub = v.pub_modo === "agora" ? new Date() : new Date(v.publicar_em), exp = v.expirar_em ? new Date(v.expirar_em) : null;
  const msg = isNaN(pub) ? "Escolha a data e a hora de lançamento." : exp && isNaN(exp) ? "Data de expiração inválida." : exp && exp <= pub ? "A expiração deve ser depois do lançamento." : "";
  form.querySelector(".derr").textContent = msg;
  if (msg) return false;
  delete v.pub_modo; v.publicar_em = pub.toISOString(); v.expirar_em = exp ? exp.toISOString() : null;
  return true;
}

/* ---- reuniões ---- */
const rf = $("rf"); rf.elements.grupo.innerHTML = $("fgrupo").innerHTML; iniciarDatas(rf);
function abrirR(r){
  r = r || {id:"", grupo:pg, hora:"18:00", assuntos:[]};
  rf.elements.eid.value = r.id || "";
  for (const k of ["grupo","titulo","data","hora","local"]) rf.elements[k].value = r[k] || "";
  rf.elements.assuntos.value = (r.assuntos || []).join("\n"); preencherDatas(rf, r);
  $("rT").textContent = r.id ? "Editar reunião" : "Nova reunião"; $("dlgR").showModal();
}
rf.onsubmit = async e => {
  e.preventDefault(); const v = Object.fromEntries(new FormData(rf)), id = v.eid; delete v.eid;
  if (!lerDatas(rf, v)) return;
  const r = {...v, assuntos:v.assuntos.split("\n").map(s => s.trim()).filter(Boolean)};
  try {
    if (demo) dRe = id ? dRe.map(x => x.id === id ? {...r, id} : x) : [...dRe, {...r, id:String(Date.now())}];
    else await rest(id ? "reunioes?id=eq." + id : "reunioes", id ? "PATCH" : "POST", r, {Prefer:"return=minimal"});
    $("dlgR").close(); await carregar();
  } catch (x) { erro(x, "salvar a reunião"); }
};

/* ---- notícias (fotos são reduzidas antes do envio para poupar espaço e dados) ---- */
async function comprimir(file){
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  try {
    const bmp = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    const b = await new Promise(r => c.toBlob(r, "image/jpeg", .82));
    return b && b.size < file.size ? new File([b], file.name.replace(/\.\w+$/, "") + ".jpg", {type:"image/jpeg"}) : file;
  } catch { return file; }
}
const nf = $("nf"); nf.elements.grupo.innerHTML = $("fgrupo").innerHTML; iniciarDatas(nf, $("nst"));
const medChips = () => $("nmed").innerHTML = midiaAtual.map((m, i) => `<button type="button" data-i="${i}">× ${esc(m.n)}</button>`).join("");
function abrirN(n){
  n = n || {id:"", grupo:pg, data:hoje(), midia:[]};
  nf.elements.eid.value = n.id || "";
  for (const k of ["grupo","titulo","data","texto"]) nf.elements[k].value = n[k] || "";
  midiaAtual = [...(n.midia || [])]; $("nfile").value = ""; $("nfiles").textContent = ""; $("nst").textContent = ""; preencherDatas(nf, n);
  $("nT").textContent = n.id ? "Editar notícia" : "Nova notícia"; $("nsave").textContent = n.id ? "Salvar" : "Publicar";
  medChips(); $("dlgNw").showModal();
}
$("nmed").onclick = e => { const b = e.target.closest("button"); if (b) { midiaAtual.splice(+b.dataset.i, 1); medChips(); } };
$("nfile").onchange = e => $("nfiles").textContent = [...e.target.files].map(x => x.name).join(", ");
nf.onsubmit = async e => {
  e.preventDefault(); const v = Object.fromEntries(new FormData(nf)), id = v.eid; delete v.eid;
  if (!lerDatas(nf, v)) return;   // valida as datas antes de enviar fotos e vídeos
  const fs =[...$("nfile").files], grande = fs.find(x => x.size > CONFIG.maxMB * 1048576);
  if (grande) { $("nst").textContent = `“${grande.name}” passa de ${CONFIG.maxMB} MB.`; return; }
  $("nsave").disabled = true;
  try {
    const novos = [];
    for (let i = 0; i < fs.length; i++) {
      $("nst").textContent = `Enviando ${i + 1} de ${fs.length}…`;
      const a = await comprimir(fs[i]), t = a.type || "application/octet-stream";
      if (demo) novos.push({n:a.name, t, u:URL.createObjectURL(a)});
      else {
        const p = `${v.grupo}/${Date.now()}-${i}-${a.name.normalize("NFD").replace(/[^\w.\-]+/g, "_")}`;
        const r = await fetch(`${SB}/storage/v1/object/noticias/${p}`, {method:"POST", headers:{apikey:KEY, Authorization:"Bearer " + token, "Content-Type":t}, body:a});
        if (!r.ok) throw await erroArmaz(r); novos.push({p, t, n:a.name});
      }
    }
    const n = {...v, midia:[...midiaAtual, ...novos]};
    if (demo) dNo = id ? dNo.map(x => x.id === id ? {...n, id} : x) : [{...n, id:String(Date.now())}, ...dNo];
    else {
      await rest(id ? "noticias?id=eq." + id : "noticias", id ? "PATCH" : "POST", n, {Prefer:"return=minimal"});
      const antes = (noticias.find(x => x.id === id) || {}).midia || [];
      apagarFicheiros("noticias", antes.filter(a => a.p && !midiaAtual.some(k => k.p === a.p)).map(a => a.p)).catch(() => {});
    }
    $("dlgNw").close(); await carregar();
  } catch (x) { erro(x, "publicar a notícia"); }
  $("nsave").disabled = false; $("nst").textContent = "";
};

/* ---- eventos (criar, editar, apagar) ---- */
const f = $("evf");
f.elements.grupo.innerHTML = $("fgrupo").innerHTML; iniciarDatas(f);
function abrir(ev){
  ev = ev || {id:"", grupo:pg, inicio:"19:00", fim:"20:30"};
  f.elements.eid.value = ev.id || "";
  for (const k of ["grupo","titulo","data","inicio","fim","local","descricao"]) f.elements[k].value = ev[k] || "";
  preencherDatas(f, ev);
  $("dlgT").textContent = ev.id ? "Editar evento" : "Novo evento"; $("dlg").showModal();
}
$("cancel").onclick = () => $("dlg").close();
f.onsubmit = async e => {
  e.preventDefault(); const v = Object.fromEntries(new FormData(f)), id = v.eid; delete v.eid;
  if (!lerDatas(f, v)) return;
  const ev = {...v, inicio:v.inicio || null, fim:v.fim || null};
  try {
    if (demo) { dEv = id ? dEv.map(x => x.id === id ? {...ev, id} : x) : [...dEv, {...ev, id:String(Date.now())}]; }
    else await rest(id ? "eventos?id=eq." + id : "eventos", id ? "PATCH" : "POST", ev, {Prefer:"return=minimal"});
    $("dlg").close(); await carregar();
  } catch (x) { erro(x, "salvar o evento"); }
};
async function apagarEv(id){
  if (!confirm("Apagar este evento?")) return;
  try { if (demo) dEv = dEv.filter(x => x.id !== id); else await rest("eventos?id=eq." + id, "DELETE"); await carregar(); }
  catch (x) { erro(x, "apagar o evento"); }
}

/* ---- avisos (criar, editar, apagar) ---- */
const avf = $("avf"); avf.elements.grupo.innerHTML = $("fgrupo").innerHTML; iniciarDatas(avf);
function abrirA(a){
  a = a || {id:"", grupo:pg};
  avf.elements.eid.value = a.id || "";
  for (const k of ["grupo","titulo","texto"]) avf.elements[k].value = a[k] || "";
  preencherDatas(avf, a);
  $("avT").textContent = a.id ? "Editar aviso" : "Novo aviso"; $("dlgAv").showModal();
}
avf.onsubmit = async e => {
  e.preventDefault(); const v = Object.fromEntries(new FormData(avf)), id = v.eid; delete v.eid;
  if (!lerDatas(avf, v)) return;
  try {
    if (demo) dAv = id ? dAv.map(x => x.id === id ? {...v, id} : x) : [{...v, id:String(Date.now())}, ...dAv];
    else await rest(id ? "avisos?id=eq." + id : "avisos", id ? "PATCH" : "POST", v, {Prefer:"return=minimal"});
    $("dlgAv").close(); await carregar();
  } catch (x) { erro(x, "salvar o aviso"); }
};

/* ---- documentos recebidos ---- */
async function baixar(d){
  try {
    const a = document.createElement("a");
    if (demo) { a.href = URL.createObjectURL(d._f); a.download = d.arquivo_nome; }
    else {
      const r = await fetch(`${SB}/storage/v1/object/sign/documentos/${d.arquivo}`, {method:"POST", headers:H(), body:JSON.stringify({expiresIn:300})});
      if (!r.ok) throw await erroArmaz(r);
      a.href =`${SB}/storage/v1${(await r.json()).signedURL}&download=${encodeURIComponent(d.arquivo_nome)}`;
    }
    a.click();
  } catch (x) { erro(x, "baixar o arquivo"); }
}
async function apagarDoc(d){
  if (!confirm("Apagar este documento?")) return;
  try {
    if (demo) dDoc = dDoc.filter(x => x.id !== d.id);
    else {
      if (d.arquivo) await apagarFicheiros("documentos", [d.arquivo]);
      await rest("documentos?id=eq." + d.id, "DELETE");
    }
    await painel();
  } catch (x) { erro(x, "apagar o documento"); }
}

/* ---- envio pelos membros ---- */
$("maxmb").textContent = CONFIG.maxMB;
$("file").onchange = e => $("files").textContent = [...e.target.files].map(x => x.name).join(", ");
const aviso = (m, bad) => { const o = $("ok"); o.textContent = m; o.className = bad ? "err" : ""; o.style.display = "block"; };
$("envio").onsubmit = async e => {
  e.preventDefault(); const form = e.target, v = Object.fromEntries(new FormData(form)), fs = [...$("file").files];
  if (!fs.length && !v.msg.trim()) return aviso("Escreva uma mensagem ou escolha um arquivo.", 1);
  const grande = fs.find(x => x.size > CONFIG.maxMB * 1048576);
  if (grande) return aviso(`“${grande.name}” passa de ${CONFIG.maxMB} MB. Envie um arquivo menor.`, 1);
  $("enviar").disabled = true;
  try {
    const lista = fs.length ? fs : [null];
    for (let i = 0; i < lista.length; i++) {
      const a = lista[i]; aviso(a ? `Enviando ${i + 1} de ${lista.length}: ${a.name}…` : "Enviando…");
      const row = {grupo:v.grupo, nome:v.nome, contato:v.contato, assunto:v.assunto, mensagem:v.msg};
      if (a) { row.arquivo_nome = a.name; row.tipo = a.type || "application/octet-stream"; row.tamanho = a.size;
        row.arquivo = `${v.grupo}/${Date.now()}-${i}-${a.name.normalize("NFD").replace(/[^\w.\-]+/g, "_")}`; }
      if (demo) { Object.assign(row, {id:String(Date.now() + i), criado_em:new Date().toISOString(), _f:a}); dDoc.unshift(row); }
      else {
        if (a) { const r = await fetch(`${SB}/storage/v1/object/documentos/${row.arquivo}`, {method:"POST", headers:{apikey:KEY, Authorization:"Bearer " + KEY, "Content-Type":row.tipo}, body:a}); if (!r.ok) throw await erroArmaz(r); }
        await rest("documentos", "POST", row, {Prefer:"return=minimal"});
      }
    }
    aviso("Recebemos o seu envio. Obrigado!"); form.reset(); $("files").textContent = ""; $("fgrupo").value = grupo;
    if (admin) painel();
  } catch { aviso("Não foi possível enviar agora. Verifique a internet e tente de novo.", 1); }
  $("enviar").disabled = false;
};

/* ---- menu e início ---- */
$("burger").onclick = () => $("burger").setAttribute("aria-expanded", $("nav").classList.toggle("open"));
$("nav").onclick = e => {
  const a = e.target.closest("a"); if (a && /#(cultos|avisos)$/.test(a.getAttribute("href")) && grupo !== "geral") irGrupo("geral");
  if (e.target.closest("a,button")) $("nav").classList.remove("open");
};
$("ano").textContent = new Date().getFullYear();
irGrupo("geral"); carregar();
setInterval(() => { if (pronto) render(); }, 6e4);   // o que agendou ou expirou entra/sai sem recarregar a página
if (!demo) { try { token = sessionStorage.getItem("tk"); } catch {} if (token) entrou(true); }
