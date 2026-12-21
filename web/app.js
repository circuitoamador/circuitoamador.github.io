import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";

const db=createClient("https://xlcsmqilzhflvuxvzfae.supabase.co","sb_publishable_GHGZqezX7YnT28hxR7BN8A_DoanFGM8",{auth:{persistSession:false,autoRefreshToken:false}});
const $=s=>document.querySelector(s);
const state={page:location.hash.slice(1)||"inicio",mod:"Todos",filter:"Todos",search:"",competitions:[],matches:[],teams:[],athletes:[],goals:[],table:[],ranking:[],cards:[],suspensions:[],champions:[],names:{},ready:false,loading:false,error:"",selected:null};
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const norm=v=>String(v||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const short=v=>{const a=String(v||"").trim().split(/\s+/),skip=["de","da","do","dos","das","e"];return a.length<2?(a[0]||"Atleta"):a[0]+" "+(a.find((x,i)=>i>0&&!skip.includes(x.toLowerCase()))||a[1]);};
const player=(n,id)=>short(state.names[id]||n);
const team=id=>state.teams.find(t=>Number(t.id)===Number(id));
const comp=id=>state.competitions.find(c=>Number(c.id)===Number(id));
const modality=m=>m.modalidade||(comp(m.campeonato_id)||{}).tipo_esporte||"Futebol";
const matchStatus=m=>String(m.status||"").trim().toUpperCase();
const isSpecialStatus=m=>["INTERROMPIDO","ADIADO","CANCELADO"].includes(matchStatus(m));
const isFinal=m=>/FINALIZ|ENCERR|FIM|WO/i.test(matchStatus(m))&&!isSpecialStatus(m);
const isLive=m=>!isFinal(m)&&!isSpecialStatus(m)&&(m.acompanhamento_ao_vivo||/AO VIVO|1T|2T|INTERVALO|PENALT|PRO/i.test(matchStatus(m)));
const fmtDate=v=>v?new Date(v+"T12:00:00").toLocaleDateString("pt-BR",{day:"2-digit",month:"short",year:"numeric"}):"Data a definir";
const fmtTime=v=>v?String(v).slice(0,5):"Horário a definir";
const toast=s=>{const t=$("#toast");t.textContent=s;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2400);};
async function rows(q,label){const {data,error}=await q;if(error){console.warn(label,error.message);throw new Error(label+": "+error.message);}return data||[];}
async function boot(){
 if(state.loading)return;state.loading=true;state.error="";status("Conectando ao Circuito Amador");
 try{
  const [competitions,matches,teams]=await Promise.all([
   rows(db.from("campeonatos").select("id,nome,tipo_esporte,formato_competicao,logo_url,edicao_id").eq("ambiente_teste",false).order("id",{ascending:false}).limit(250),"Competições"),
   rows(db.from("partidas").select("*").order("data_jogo",{ascending:false}).limit(600),"Partidas"),
   rows(db.from("equipes").select("id,nome,escudo_url,cidade,comunidade_povoado,ativo").order("nome").limit(500),"Equipes")
  ]);
  state.competitions=competitions;state.matches=matches;state.teams=teams;state.ready=true;render();
  status("Atualizado agora");
  await loadExtras().catch(e=>console.warn("Dados complementares:",e));
 }catch(e){state.error=e.message;showError();}
 finally{state.loading=false;}
}
async function loadExtras(){
 const specs=[
  ["athletes",db.from("v_atletas_por_competicao").select("inscricao_id,jogador_id,jogador_nome,foto_url,posicao,campeonato_id,campeonato_nome,modalidade,equipe_id,equipe_nome,numero_camisa,inscricao_ativa").eq("inscricao_ativa",true).limit(2000)],
  ["goals",db.from("v_gols_atribuidos").select("jogador_id,jogador_nome,jogador_foto_url,equipe_id,equipe_nome,tipo").limit(5000)],
  ["table",db.from("v_classificacao_fases_ao_vivo").select("*").limit(2000)],
  ["ranking",db.from("ranking_elo_classificacao").select("*").limit(1000)],
  ["suspensions",db.from("v_detalhes_suspensoes_app").select("*").limit(1500)],
  ["nameRows",db.from("v_jogadores_nomes_exibicao").select("jogador_id,nome_exibicao").limit(2500)],
  ["cards",db.from("eventos_partidas").select("id,partida_id,jogador_id,equipe_id,tipo,minuto,periodo,observacao").in("tipo",["CARTAO_AMARELO","CARTAO_VERMELHO","AMARELO","VERMELHO","cartao_amarelo","cartao_vermelho","amarelo","vermelho"]).limit(5000)],
  ["champions",db.from("titulos_equipes").select("id,equipe_id,titulo,ano,modalidade,torneio_nome,torneio_abreviacao,equipe:equipes(id,nome,escudo_url)").order("ano",{ascending:false}).limit(1000)]
 ];
 const out=await Promise.all(specs.map(async([k,q])=>[k,await rows(q,k)]));
 out.forEach(([k,v])=>state[k]=v);
 state.names={};(state.nameRows||[]).forEach(x=>state.names[x.jogador_id]=x.nome_exibicao);
 render();
}
function status(s){$("#connection").textContent=s;}
function showError(){status("Falha na conexão");$("#app").innerHTML='<section class="error-state"><div class="error-icon">!</div><h2>Não conseguimos carregar os dados</h2><p>'+esc(state.error||"Verifique sua conexão e tente novamente.")+'</p><button class="btn btn-primary" data-action="retry">Tentar novamente</button></section>';}
function ordered(list=state.matches){return [...list].sort((a,b)=>{if(isLive(a)!==isLive(b))return isLive(a)?-1:1;if(isFinal(a)!==isFinal(b))return isFinal(a)?1:-1;const x=(a.data_jogo||"0000")+" "+(a.horario||"00:00"),y=(b.data_jogo||"0000")+" "+(b.horario||"00:00");return isFinal(a)?y.localeCompare(x):x.localeCompare(y);});}
function crest(t){return t?.escudo_url?'<img src="'+esc(t.escudo_url)+'" alt="" loading="lazy">':'<span class="crest-fallback">CA</span>';}
function badge(m){const s=matchStatus(m);if(s==="INTERROMPIDO")return '<span class="tag interrupted">INTERROMPIDO</span>';if(s==="ADIADO")return '<span class="tag postponed">ADIADO</span>';if(s==="CANCELADO")return '<span class="tag cancelled">CANCELADO</span>';return isLive(m)?'<span class="tag live">● AO VIVO</span>':isFinal(m)?'<span class="tag">ENCERRADO</span>':'<span class="tag upcoming">AGENDADO</span>';}
function matchCard(m){const h=team(m.mandante_id),a=team(m.visitante_id),c=comp(m.campeonato_id);const score=isSpecialStatus(m)?matchStatus(m):(isFinal(m)||isLive(m)?(m.gols_mandante??0)+" — "+(m.gols_visitante??0):fmtTime(m.horario));const date=m.nova_data_prevista||m.data_jogo;const time=m.novo_horario_previsto||m.horario;return '<button class="match-card" data-action="match" data-id="'+m.id+'"><div class="match-meta"><span>'+esc(c?.nome||m.competicao_nome_livre||modality(m))+' · '+esc(m.fase_texto||"Partida")+'</span>'+badge(m)+'</div><div class="match-teams"><div class="match-side">'+crest(h)+'<strong>'+esc(h?.nome||m.mandante_referencia||"A definir")+'</strong></div><div class="match-score"><b>'+esc(score)+'</b><small>'+esc(fmtDate(date))+' · '+esc(fmtTime(time))+'</small></div><div class="match-side away">'+crest(a)+'<strong>'+esc(a?.nome||m.visitante_referencia||"A definir")+'</strong></div></div><div class="match-foot"><span>Jogo '+esc(m.numero_jogo||"—")+'</span><span>'+esc(m.local||"Local a definir")+'</span><span>Detalhes →</span></div></button>';}
function sectionTitle(title,sub="",link=""){return '<div class="section-title"><div><h2>'+title+'</h2>'+(sub?'<p>'+sub+'</p>':"")+'</div>'+(link?'<a href="#'+link+'">Ver todos →</a>':"")+'</div>';}
function empty(s){return '<div class="empty-state">'+esc(s)+'</div>';}
function modalities(){const available=[...new Set(state.competitions.map(c=>c.tipo_esporte).filter(Boolean))];const options=["Todos",...["Futebol","Futsal","Fut7","X1","X2"].filter(x=>available.some(y=>norm(y)===norm(x)))];return '<div class="chips">'+options.map(x=>'<button class="chip '+(state.mod===x?"active":"")+'" data-action="mod" data-value="'+esc(x)+'">'+x+'</button>').join("")+'</div>';}
function home(){const live=ordered().filter(isLive),up=ordered().filter(m=>!isFinal(m)&&!isLive(m)&&!isSpecialStatus(m)&&m.mandante_id&&m.visitante_id).slice(0,4),paused=ordered().filter(isSpecialStatus).slice(0,4),recent=ordered().filter(isFinal).slice(0,4);return '<section class="hero"><div class="hero-copy"><span class="eyebrow">SIMÃO DIAS · SERGIPE</span><h1>O esporte da nossa gente,<br><em>em um só lugar.</em></h1><p>Resultados, competições, atletas e histórias do esporte amador reunidos em uma só plataforma.</p><div class="hero-buttons"><a class="btn btn-primary" href="#partidas">Acompanhar partidas</a><a class="btn btn-outline" href="#competicoes">Ver competições</a></div></div><div class="hero-mark"><div class="hero-ball">CA</div><span>CIRCUITO<br><b>AMADOR</b></span></div></section><div class="home-content">'+(live.length?sectionTitle("Ao vivo","Acompanhe os jogos em andamento.")+'<div class="match-grid">'+live.map(matchCard).join("")+'</div>':"")+(paused.length?sectionTitle("Partidas com alteração de status","Jogos interrompidos, adiados ou cancelados.")+'<div class="match-grid">'+paused.map(matchCard).join("")+'</div>':"")+(up.length?sectionTitle("Próximos jogos","Confrontos com equipes definidas.","partidas")+'<div class="match-grid">'+up.map(matchCard).join("")+'</div>':"")+(recent.length?sectionTitle("Últimos resultados","Os jogos finalizados mais recentes.","partidas")+'<div class="match-grid">'+recent.map(matchCard).join("")+'</div>':empty("Ainda não há resultados finalizados."))+sectionTitle("Competições","Acompanhe as modalidades do Circuito.","competicoes")+'<div class="competition-grid">'+state.competitions.slice(0,6).map(compCard).join("")+'</div></div>';}
function compCard(c){return '<article class="competition-card"><span class="competition-symbol">🏆</span><div><small>'+esc(c.tipo_esporte||"Modalidade")+'</small><b>'+esc(c.nome)+'</b><span>'+esc(c.formato_competicao||"Competição")+'</span></div></article>';}
function competitions(){const list=state.competitions.filter(c=>state.mod==="Todos"||norm(c.tipo_esporte)===norm(state.mod));return '<div class="page-heading"><span class="eyebrow">CIRCUITO AMADOR</span><h1>Competições</h1><p>Campeonatos, modalidades e edições.</p></div>'+modalities()+'<div class="competition-grid">'+list.map(compCard).join("")+'</div>'+(list.length?"":empty("Nenhuma competição encontrada."));}
function matches(){let list=ordered().filter(m=>(state.mod==="Todos"||norm(modality(m))===norm(state.mod))&&(state.filter==="Todos"||(state.filter==="Ao vivo"&&isLive(m))||(state.filter==="Próximos"&&!isFinal(m)&&!isLive(m)&&!isSpecialStatus(m))||(state.filter==="Finalizados"&&isFinal(m))||(state.filter==="Interrompidos"&&matchStatus(m)==="INTERROMPIDO")||(state.filter==="Adiados"&&matchStatus(m)==="ADIADO")||(state.filter==="Cancelados"&&matchStatus(m)==="CANCELADO")));return '<div class="page-heading"><span class="eyebrow">CALENDÁRIO E RESULTADOS</span><h1>Partidas</h1><p>Consulte confrontos, placares e informações de cada jogo.</p></div>'+modalities()+'<div class="chips secondary-chips">'+["Todos","Ao vivo","Próximos","Interrompidos","Adiados","Cancelados","Finalizados"].map(x=>'<button class="chip '+(state.filter===x?"active":"")+'" data-action="filter" data-value="'+x+'">'+x+'</button>').join("")+'</div><div class="match-grid">'+list.map(matchCard).join("")+'</div>'+(list.length?"":empty("Nenhuma partida encontrada com esses filtros."));}
function teamsPage(){const list=state.teams.filter(t=>t.ativo!==false&&norm(t.nome).includes(norm(state.search)));return '<div class="page-heading"><span class="eyebrow">PARTICIPANTES</span><h1>Equipes</h1><p>As equipes que movimentam o esporte amador.</p></div>'+searchBox("Buscar equipe...")+'<div class="entity-grid">'+list.map(t=>'<article class="entity-card">'+crest(t)+'<div><b>'+esc(t.nome)+'</b><small>'+esc(t.cidade||t.comunidade_povoado||"Simão Dias/SE")+'</small></div></article>').join("")+'</div>'+(list.length?"":empty("Nenhuma equipe encontrada."));}
function searchBox(p){return '<div class="search-box"><span>⌕</span><input id="search" value="'+esc(state.search)+'" placeholder="'+p+'"></div>';}
function athletesPage(){let list=state.athletes.filter(a=>(state.mod==="Todos"||norm(a.modalidade)===norm(state.mod))&&norm(a.jogador_nome).includes(norm(state.search)));let unique={};list.forEach(a=>unique[a.jogador_id+"-"+a.campeonato_id]=a);list=Object.values(unique);return '<div class="page-heading"><span class="eyebrow">ELENCOS E INSCRIÇÕES</span><h1>Atletas</h1><p>Atletas inscritos nas competições por modalidade.</p></div>'+modalities()+searchBox("Buscar atleta...")+'<div class="entity-grid">'+list.map(a=>'<article class="entity-card">'+(a.foto_url?'<img src="'+esc(a.foto_url)+'" alt="">':'<span class="crest-fallback">CA</span>')+'<div><b>'+esc(player(a.jogador_nome,a.jogador_id))+'</b><small>'+esc(a.equipe_nome)+' · '+esc(a.modalidade)+'</small><small>'+esc(a.campeonato_nome)+'</small></div></article>').join("")+'</div>'+(list.length?"":empty("Nenhum atleta encontrado."));}
function scorerRows(){const g={};state.goals.forEach(x=>{if(norm(x.tipo).includes("contra"))return;const k=x.jogador_id||x.jogador_nome;if(!g[k])g[k]={name:player(x.jogador_nome,x.jogador_id),team:x.equipe_nome||"—",goals:0};g[k].goals++;});return Object.values(g).sort((a,b)=>b.goals-a.goals);}
function tableHTML(rows){return '<div class="table-scroll"><table><thead><tr><th>#</th><th>Equipe / Atleta</th><th>Dados</th></tr></thead><tbody>'+rows.map((r,i)=>'<tr><td>'+(i+1)+'</td><td><b>'+esc(r.name||r.equipe||r.nome||"—")+'</b><small>'+esc(r.team||r.modalidade||"")+'</small></td><td><b>'+esc(r.goals??r.pontos??r.pontos_elo??"—")+'</b></td></tr>').join("")+'</tbody></table></div>';}
function scorersPage(){return '<div class="page-heading"><span class="eyebrow">GOLEADORES</span><h1>Artilharia</h1><p>Gols atribuídos aos atletas nas partidas registradas.</p></div>'+modalities()+tableHTML(scorerRows().map(x=>({...x,team:x.team,goals:x.goals})))}
function rankingPage(){const rows=state.ranking.filter(x=>state.mod==="Todos"||norm(x.modalidade)===norm(state.mod)).sort((a,b)=>Number(a.posicao)-Number(b.posicao));return '<div class="page-heading"><span class="eyebrow">DESEMPENHO</span><h1>Ranking</h1><p>Pontuação das equipes por modalidade.</p></div>'+modalities()+'<div class="table-scroll"><table><thead><tr><th>Pos.</th><th>Equipe</th><th>Modalidade</th><th>Pontos</th></tr></thead><tbody>'+rows.map((x,i)=>'<tr><td>'+(x.posicao||i+1)+'</td><td><b>'+esc(x.equipe)+'</b></td><td>'+esc(x.modalidade)+'</td><td><b>'+Number(x.pontos||x.pontos_elo||0).toFixed(1)+'</b></td></tr>').join("")+'</tbody></table></div>'+(rows.length?"":empty("Ranking ainda não disponível."));}
function standingsPage(){const groups=[...new Set(state.table.map(x=>(x.fase||"Classificação")+(x.grupo?" · "+x.grupo:"")))];return '<div class="page-heading"><span class="eyebrow">COMPETIÇÕES</span><h1>Classificação</h1><p>Tabelas por fase e grupo.</p></div>'+modalities()+groups.map(g=>{const r=state.table.filter(x=>(x.fase||"Classificação")+(x.grupo?" · "+x.grupo:"")===g&&(state.mod==="Todos"||norm(x.modalidade)===norm(state.mod))).sort((a,b)=>Number(a.posicao_provisoria_sem_confronto_direto||a.posicao||99)-Number(b.posicao_provisoria_sem_confronto_direto||b.posicao||99));return sectionTitle(esc(g))+'<div class="table-scroll"><table><thead><tr><th>#</th><th>Equipe</th><th>J</th><th>V</th><th>E</th><th>D</th><th>GP</th><th>GC</th><th>SG</th><th>Pts</th></tr></thead><tbody>'+r.map((x,i)=>'<tr><td>'+(x.posicao_provisoria_sem_confronto_direto||x.posicao||i+1)+'</td><td><b>'+esc(x.equipe)+'</b></td><td>'+esc(x.jogos)+'</td><td>'+esc(x.vitorias)+'</td><td>'+esc(x.empates)+'</td><td>'+esc(x.derrotas)+'</td><td>'+esc(x.gols_pro)+'</td><td>'+esc(x.gols_contra)+'</td><td>'+esc(x.saldo_gols)+'</td><td><b>'+esc(x.pontos)+'</b></td></tr>').join("")+'</tbody></table></div>';}).join("")}
function isThirdPlaceMatch(m){
 const p=norm(m.fase_texto||"");
 return (p.includes("3")&&p.includes("lugar"))||p.includes("terceir");
}
function winnerId(m){
 if(!m)return null;
 const home=Number(m.mandante_id),away=Number(m.visitante_id);
 const gh=Number(m.gols_mandante??0),ga=Number(m.gols_visitante??0);
 if(gh!==ga)return gh>ga?home:away;
 const ph=m.penaltis_mandante,pa=m.penaltis_visitante;
 if(ph!=null&&pa!=null&&Number(ph)!==Number(pa))return Number(ph)>Number(pa)?home:away;
 if(m.equipe_vencedora_penaltis_id!=null)return Number(m.equipe_vencedora_penaltis_id);
 return null;
}
function tituloHistorico(c,ano,funcao){
 const modalidade=norm(c.tipo_esporte),nome=norm(c.nome);
 return state.champions.find(t=>{
  if(Number(t.ano)!==Number(ano)||norm(t.modalidade)!==modalidade)return false;
  const torneio=norm(t.torneio_nome||"");
  const abreviacao=norm(t.torneio_abreviacao||"");
  const nomeCompativel=!torneio||!nome||nome.includes(torneio)||torneio.includes(nome)||abreviacao.includes(modalidade);
  if(!nomeCompativel)return false;
  const titulo=norm(t.titulo);
  if(funcao==="campeao")return titulo.includes("campeao")&&!titulo.includes("vice");
  if(funcao==="vice")return titulo.includes("vice");
  return titulo.includes("3")||titulo.includes("terceiro");
 });
}
function completedPodiums(){
 return state.competitions.map(c=>{
  const games=state.matches.filter(m=>Number(m.campeonato_id)===Number(c.id)&&isFinal(m));
  const final=games.filter(m=>norm(m.fase_texto||"").includes("final")&&!isThirdPlaceMatch(m)).sort((a,b)=>String(b.data_jogo||"").localeCompare(String(a.data_jogo||"")))[0];
  if(!final)return null;
  const third=games.filter(isThirdPlaceMatch).sort((a,b)=>String(b.data_jogo||"").localeCompare(String(a.data_jogo||"")))[0]||null;
  const ano=final.data_jogo?new Date(final.data_jogo+"T12:00:00").getFullYear():null;
  const vencedorCalculado=winnerId(final);
  const viceCalculado=vencedorCalculado==null?null:(Number(final.mandante_id)===vencedorCalculado?Number(final.visitante_id):Number(final.mandante_id));
  const campeaoDB=ano?tituloHistorico(c,ano,"campeao"):null;
  const viceDB=ano?tituloHistorico(c,ano,"vice"):null;
  const terceiroDB=ano?tituloHistorico(c,ano,"terceiro"):null;
  return {competition:c,final,third,champion:campeaoDB?Number(campeaoDB.equipe_id):vencedorCalculado,runner:viceDB?Number(viceDB.equipe_id):viceCalculado,thirdPlace:terceiroDB?Number(terceiroDB.equipe_id):winnerId(third)};
 }).filter(Boolean);
}
function championsPage(){
 const podiums=completedPodiums();
 const types=[...new Set(podiums.map(x=>x.competition.tipo_esporte).filter(Boolean))];
 const selected=state.mod==="Todos"||types.some(x=>norm(x)===norm(state.mod))?state.mod:"Todos";
 if(selected!==state.mod)state.mod="Todos";
 const list=podiums.filter(x=>state.mod==="Todos"||norm(x.competition.tipo_esporte)===norm(state.mod));
 const chips='<div class="chips">'+types.map(x=>'<button class="chip '+(state.mod===x?"active":"")+'" data-action="mod" data-value="'+esc(x)+'">'+esc(x)+'</button>').join("")+'</div>';
 const place=(label,id)=>'<div class="podium-place"><small>'+label+'</small>'+crest(team(id))+'<b>'+esc(team(id)?.nome||(id==null?"A definir":"Equipe"))+'</b></div>';
 return '<div class="page-heading"><span class="eyebrow">HISTÓRIA</span><h1>Campeões</h1><p>Campeão, vice-campeão e terceiro lugar das competições concluídas.</p></div>'+chips+
 '<div class="champions-list">'+list.map(x=>'<article class="champion-card champion-podium"><header><span>🏆</span><div><b>'+esc(x.competition.nome)+'</b><small>'+esc(x.competition.tipo_esporte||"Modalidade")+' · '+esc(x.final.data_jogo?new Date(x.final.data_jogo+"T12:00:00").getFullYear():"")+'</small></div></header><div class="podium-places">'+place("1º · CAMPEÃO",x.champion)+place("2º · VICE-CAMPEÃO",x.runner)+place("3º LUGAR",x.thirdPlace)+'</div></article>').join("")+'</div>'+(list.length?"":empty("Nenhuma competição finalizada encontrada para esta modalidade."));
}
function disciplinePage(kind){const cards=kind==="cartoes"?state.cards:state.suspensions;return '<div class="page-heading"><span class="eyebrow">FAIR PLAY</span><h1>'+(kind==="cartoes"?"Cartões":"Suspensões")+'</h1><p>Registros disciplinares das competições.</p></div><div class="table-scroll"><table><thead><tr><th>Atleta</th><th>Equipe</th><th>Registro</th><th>Detalhe</th></tr></thead><tbody>'+cards.map(x=>'<tr><td>'+esc(player(x.jogador_nome||x.jogador||"Atleta",x.jogador_id))+'</td><td>'+esc(team(x.equipe_id)?.nome||x.equipe||"—")+'</td><td>'+esc(x.tipo||x.estado_penalidade||"Suspensão")+'</td><td>'+esc(x.minuto!=null?x.minuto+"′":x.motivo_resumido||x.campeonato||"—")+'</td></tr>').join("")+'</tbody></table></div>'+(cards.length?"":empty("Nenhum registro encontrado."));}
function render(){if(!state.ready)return;const pages={inicio:home,competicoes:competitions,partidas:matches,equipes:teamsPage,atletas:athletesPage,artilharia:scorersPage,ranking:rankingPage,classificacao:standingsPage,campeoes:championsPage,cartoes:()=>disciplinePage("cartoes"),suspensoes:()=>disciplinePage("suspensoes")};$("#app").innerHTML=(pages[state.page]||home)();document.querySelectorAll("[data-nav]").forEach(a=>a.classList.toggle("active",a.dataset.nav===state.page));$("#site-menu").classList.remove("open");}

function forecastMarkup(pred,stats,m){
 if(!pred)return "";
 const pct=v=>v==null?"":Number(v).toFixed(1).replace(".",",")+"%";
 const fmt=v=>v==null||!Number.isFinite(Number(v))?"—":Number(v).toFixed(2).replace(".",",");
 const result='<article class="forecast-card"><h3>Previsão da IA</h3><p class="forecast-sub">Probabilidades calculadas com o histórico da modalidade e janela máxima de 50 jogos por equipe.</p><div class="forecast-result"><div><b>'+pct(pred.prob_vitoria_mandante)+'</b><small>'+esc(team(m.mandante_id)?.nome||"Mandante")+'</small></div><div><b>'+pct(pred.prob_empate)+'</b><small>Empate</small></div><div><b>'+pct(pred.prob_vitoria_visitante)+'</b><small>'+esc(team(m.visitante_id)?.nome||"Visitante")+'</small></div></div><div class="forecast-meta">Amostra coletiva: '+esc(pred.jogos_coletivos_mandante??"—")+' jogos do mandante e '+esc(pred.jogos_coletivos_visitante??"—")+' do visitante · Confiança: <b>'+esc(pred.nivel_confianca||"—")+'</b></div>'+(pred.usa_futebol_auxiliar?'<p class="forecast-detail">Primeira competição de Fut7: histórico do Futebol utilizado como apoio.</p>':"")+'</article>';
 const views=stats?.visoes||{},extra=[];
 const total=views.GOLS?.GERAL,homeGoals=views.GOLS?.MANDANTE,awayGoals=views.GOLS?.VISITANTE;
 if(total&&Number(total.jogos_com_registro)>0&&total.projecao_por_jogo!=null){
  const sample=Math.floor(Number(total.jogos_com_registro)/2);
  const lines=(total.over_under||[]).filter(x=>x.over_pct!=null||x.under_pct!=null);
  const lineTable=lines.length?'<div class="table-scroll"><table class="forecast-table"><thead><tr><th>Linha de gols</th><th>Acima</th><th>Abaixo</th></tr></thead><tbody>'+lines.map(x=>'<tr><td>'+fmt(x.linha)+'</td><td>'+pct(x.over_pct)+'</td><td>'+pct(x.under_pct)+'</td></tr>').join("")+'</tbody></table></div>':"";
  extra.push('<article class="forecast-card"><h3>Possíveis gols totais</h3><div class="forecast-value">'+fmt(total.projecao_por_jogo)+'</div><p class="forecast-detail">Média estimada por partida · Amostra: '+sample+' jogos · Confiança '+esc(total.confianca||"—")+'</p>'+lineTable+'</article>');
 }
 if(homeGoals&&awayGoals&&homeGoals.media_gols_marcados!=null&&awayGoals.media_gols_marcados!=null){
  const sample=Math.min(Number(homeGoals.jogos_com_registro||0),Number(awayGoals.jogos_com_registro||0));
  extra.push('<article class="forecast-card"><h3>Possíveis gols por equipe</h3><div class="forecast-sides"><div><small>'+esc(team(m.mandante_id)?.nome||"Mandante")+'</small><b>'+fmt(homeGoals.media_gols_marcados)+'</b></div><div><small>'+esc(team(m.visitante_id)?.nome||"Visitante")+'</small><b>'+fmt(awayGoals.media_gols_marcados)+'</b></div></div><p class="forecast-detail">Média estimada de gols marcados · Amostra: '+sample+' jogos por equipe.</p></article>');
 }
 const cornersHome=views.ESCANTEIOS?.MANDANTE,cornersAway=views.ESCANTEIOS?.VISITANTE;
 if(cornersHome&&cornersAway&&Number(cornersHome.jogos_com_registro)>0&&Number(cornersAway.jogos_com_registro)>0&&cornersHome.projecao_por_jogo!=null&&cornersAway.projecao_por_jogo!=null){
  const sample=Math.min(Number(cornersHome.jogos_com_registro),Number(cornersAway.jogos_com_registro));
  extra.push('<article class="forecast-card"><h3>Possíveis escanteios</h3><div class="forecast-value">'+fmt(Number(cornersHome.projecao_por_jogo)+Number(cornersAway.projecao_por_jogo))+'</div><p class="forecast-detail">Estimativa total das duas equipes · Amostra: '+sample+' jogos por equipe.</p></article>');
 }
 const cardsHome=views.CARTOES?.MANDANTE,cardsAway=views.CARTOES?.VISITANTE;
 if(cardsHome&&cardsAway&&Number(cardsHome.jogos_com_registro)>0&&Number(cardsAway.jogos_com_registro)>0){
  const sample=Math.min(Number(cardsHome.jogos_com_registro),Number(cardsAway.jogos_com_registro));
  if(cardsHome.media_amarelos!=null&&cardsAway.media_amarelos!=null)extra.push('<article class="forecast-card"><h3>Possíveis cartões amarelos</h3><div class="forecast-value">'+fmt(Number(cardsHome.media_amarelos)+Number(cardsAway.media_amarelos))+'</div><p class="forecast-detail">Estimativa total das duas equipes · Amostra: '+sample+' jogos por equipe.</p></article>');
  if(cardsHome.media_vermelhos!=null&&cardsAway.media_vermelhos!=null)extra.push('<article class="forecast-card"><h3>Possíveis cartões vermelhos</h3><div class="forecast-value">'+fmt(Number(cardsHome.media_vermelhos)+Number(cardsAway.media_vermelhos))+'</div><p class="forecast-detail">Estimativa total das duas equipes · Amostra: '+sample+' jogos por equipe.</p></article>');
 }
 const other=extra.length?'<details class="forecast-extra"><summary>Outras previsões</summary>'+extra.join("")+'<p class="forecast-footnote">Estatísticas sem registros suficientes não são exibidas. Escanteios dependem do cadastro das estatísticas avançadas.</p></details>':"";
 return result+other;
}

async function openMatch(id){let m=state.matches.find(x=>Number(x.id)===Number(id));if(!m)return;
 try{const {data:latest,error}=await db.from("partidas").select("*").eq("id",Number(id)).maybeSingle();if(!error&&latest){m=latest;const ix=state.matches.findIndex(x=>Number(x.id)===Number(id));if(ix>=0)state.matches[ix]=latest;}}catch(e){console.warn("Atualização da partida:",e);}
 state.selected=m;const h=team(m.mandante_id),a=team(m.visitante_id),c=comp(m.campeonato_id);$("#modal-root").innerHTML='<div class="modal-backdrop"><section class="match-sheet" role="dialog" aria-modal="true"><header class="sheet-head"><b>'+esc(c?.nome||modality(m))+'</b><button data-action="close" aria-label="Fechar">×</button></header><div class="sheet-score"><span>'+esc(fmtDate(m.data_jogo))+' · '+esc(fmtTime(m.horario))+'</span><div class="score-clubs"><div>'+crest(h)+'<b>'+esc(h?.nome||m.mandante_referencia||"Mandante")+'</b></div><strong>'+(isFinal(m)||isLive(m)?esc(m.gols_mandante??0)+" : "+esc(m.gols_visitante??0):"VS")+'</strong><div>'+crest(a)+'<b>'+esc(a?.nome||m.visitante_referencia||"Visitante")+'</b></div></div>'+badge(m)+'<small>'+esc(m.local||"Local a definir")+' · '+esc(m.fase_texto||"Partida")+'</small></div><nav class="sheet-tabs"><button class="active" data-tab="timeline">Linha do tempo</button><button data-tab="info">Informações</button><button data-tab="recent">Confrontos</button></nav><div class="sheet-body" id="sheet-content"><div class="loading-inline">Carregando eventos...</div></div></section></div>';
 let ev=[];try{ev=await rows(db.from("eventos_partidas").select("*").eq("partida_id",m.id).order("id"),"Eventos da partida");}catch(e){ev=[];}
 let prediction=null,forecastStats=null;
 if(m.mandante_id&&m.visitante_id&&!isLive(m)&&!isSpecialStatus(m)){
  try{
   const [pr,st]=await Promise.all([
    db.rpc("api_previsao_partida",{p_partida_id:Number(m.id)}),
    db.rpc("api_previsao_estatisticas_partida",{p_partida_id:Number(m.id)})
   ]);
   if(pr.error)console.warn("Previsão de resultado:",pr.error.message);else prediction=Array.isArray(pr.data)?pr.data[0]:pr.data;
   if(st.error)console.warn("Previsões estatísticas:",st.error.message);else forecastStats=st.data;
  }catch(e){console.warn("Previsões:",e);}
 }
 const timeline=ev.map(x=>({x,side:Number(x.equipe_id)===Number(m.mandante_id)?"home":"away"}));const order=["1T","INT","2T","1T PRO","INT PRO","2T PRO","PENALTIS"];const label=p=>({"1T":"1º TEMPO",INT:"INTERVALO","2T":"2º TEMPO","1T PRO":"1º TEMPO DA PRORROGAÇÃO","INT PRO":"INTERVALO DA PRORROGAÇÃO","2T PRO":"2º TEMPO DA PRORROGAÇÃO",PENALTIS:"DISPUTA DE PÊNALTIS"}[p]||p||"EVENTOS");const icon=x=>{const t=norm(x.tipo);if(t.includes("gol"))return "⚽";if(t.includes("amarelo"))return "🟨";if(t.includes("vermelho"))return "🟥";if(t.includes("substit"))return "🔁";return "•";};
 $("#sheet-content").innerHTML='<section data-panel="timeline">'+forecastMarkup(prediction,forecastStats,m)+(timeline.length?order.map(p=>{const group=timeline.filter(z=>(z.x.periodo||"1T")===p);return group.length?'<div class="timeline-period"><h3>'+label(p)+'</h3>'+group.map(({x,side})=>'<div class="timeline-event '+side+'"><span>'+icon(x)+'</span><div><b>'+esc(player(x.jogador_nome||x.nome_jogador||x.observacao||"Evento",x.jogador_id))+'</b><small>'+esc(x.tipo?.replaceAll("_"," ")||"Evento")+'</small></div><time>'+esc(x.minuto!=null?x.minuto+"′":"")+'</time></div>').join("")+'</div>':""}).join(""):empty("Não há eventos detalhados registrados para esta partida."))+'</section><section data-panel="info" hidden><div class="info-list"><p><span>Competição</span><b>'+esc(c?.nome||"—")+'</b></p><p><span>Modalidade</span><b>'+esc(modality(m))+'</b></p><p><span>Fase</span><b>'+esc(m.fase_texto||"—")+'</b></p><p><span>Jogo</span><b>'+esc(m.numero_jogo||"—")+'</b></p><p><span>Data e horário</span><b>'+esc(fmtDate(m.data_jogo))+' · '+esc(fmtTime(m.horario))+'</b></p><p><span>Local</span><b>'+esc(m.local||"A definir")+'</b></p><p><span>Status</span><b>'+esc(m.status||"—")+'</b></p><p><span>Período atual</span><b>'+esc(m.periodo_atual||"—")+'</b></p><p><span>Minuto da interrupção/andamento</span><b>'+esc(m.minuto_atual!=null?m.minuto_atual+"′":"—")+'</b></p><p><span>Motivo</span><b>'+esc(m.motivo_interrupcao||m.motivo_status||"—")+'</b></p><p><span>Retorno previsto</span><b>'+esc(m.nova_data_prevista?fmtDate(m.nova_data_prevista):"—")+' · '+esc(m.novo_horario_previsto?fmtTime(m.novo_horario_previsto):"")+'</b></p></div></section><section data-panel="recent" hidden>'+recentMeetings(m)+'</section>';
 $("#modal-root").querySelectorAll("[data-tab]").forEach(b=>b.addEventListener("click",()=>{$("#modal-root").querySelectorAll("[data-tab]").forEach(t=>t.classList.toggle("active",t===b));$("#sheet-content").querySelectorAll("[data-panel]").forEach(p=>p.hidden=p.dataset.panel!==b.dataset.tab);}));
}
function recentMeetings(m){const ids=[Number(m.mandante_id),Number(m.visitante_id)];const list=state.matches.filter(x=>Number(x.id)!==Number(m.id)&&ids.includes(Number(x.mandante_id))&&ids.includes(Number(x.visitante_id))).sort((a,b)=>String(b.data_jogo||"").localeCompare(String(a.data_jogo||""))).slice(0,12);return list.length?list.map(x=>'<div class="recent-row"><span>'+esc(fmtDate(x.data_jogo))+'</span><b>'+esc(team(x.mandante_id)?.nome||"—")+' '+esc(x.gols_mandante??"–")+' × '+esc(x.gols_visitante??"–")+' '+esc(team(x.visitante_id)?.nome||"—")+'</b></div>').join(""):empty("Não há confrontos anteriores registrados.");}
document.addEventListener("click",e=>{const action=e.target.closest("[data-action]");if(!action){if(e.target.classList.contains("modal-backdrop"))$("#modal-root").innerHTML="";return;}const a=action.dataset.action;if(a==="retry")boot();if(a==="mod"){state.mod=action.dataset.value;render();}if(a==="filter"){state.filter=action.dataset.value;render();}if(a==="match")openMatch(action.dataset.id);if(a==="close")$("#modal-root").innerHTML="";});
document.addEventListener("input",e=>{if(e.target.id==="search"){state.search=e.target.value;const p=e.target.selectionStart;render();const n=$("#search");if(n){n.focus();n.setSelectionRange(p,p);}}});
window.addEventListener("hashchange",()=>{state.page=location.hash.slice(1)||"inicio";state.search="";render();});
$("#menu-toggle").addEventListener("click",()=>{$("#site-menu").classList.toggle("open");});
function aplicarTemaSite(tema){
 const root=document.documentElement;
 root.classList.remove("light","dark");
 if(tema==="light"||tema==="dark")root.classList.add(tema);
 localStorage.setItem("ca-theme",tema);
 const meta=document.querySelector('meta[name="theme-color"]');
 if(meta)meta.content=tema==="light"?"#f2f5f9":tema==="dark"?"#090b0d":"#07182b";
}
const temaSalvo=localStorage.getItem("ca-theme");
if(["light","dark","navy"].includes(temaSalvo)){
 document.documentElement.classList.toggle("light",temaSalvo==="light");
 document.documentElement.classList.toggle("dark",temaSalvo==="dark");
}
$("#theme-toggle").addEventListener("click",()=>{
 const atual=document.documentElement.classList.contains("light")?"light":document.documentElement.classList.contains("dark")?"dark":"navy";
 aplicarTemaSite(atual==="light"?"dark":atual==="dark"?"navy":"light");
});
document.addEventListener("click",e=>{if(!e.target.closest("#site-menu")&&!e.target.closest("#menu-toggle"))$("#site-menu").classList.remove("open");});
document.addEventListener("keydown",e=>{if(e.key==="Escape")$("#modal-root").innerHTML="";});
let siteRefreshTimer=null;
function scheduleSiteRefresh(){
 if(siteRefreshTimer)return;
 siteRefreshTimer=setTimeout(()=>{siteRefreshTimer=null;if(document.visibilityState==="visible")boot();},900);
}
try{
 const channel=db.channel("circuito-amador-site-public-sync");
 ["partidas","eventos_partidas","estatisticas_jogadores","elencos_campeonatos","titulos_equipes","notas_participantes_confirmados","escalacoes_partidas","estatisticas_avancadas_partidas"].forEach(table=>{
  channel.on("postgres_changes",{event:"*",schema:"public",table},scheduleSiteRefresh);
 });
 channel.subscribe();
}catch(e){console.warn("Sincronização em tempo real indisponível:",e);}
setInterval(()=>{if(document.visibilityState==="visible")boot();},60000);
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")boot();});

boot();
