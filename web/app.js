import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";
const supabase=createClient("https://xlcsmqilzhflvuxvzfae.supabase.co","sb_publishable_GHGZqezX7YnT28hxR7BN8A_DoanFGM8",{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
const $=s=>document.querySelector(s), app=$("#app"), state={page:location.hash.slice(1)||"inicio",modality:"Todos",filter:"Todos",search:"",competitions:[],matches:[],teams:[],athletes:[],goals:[],standings:[],ranking:[],suspensions:[],cards:[],champions:[],names:{},session:null,isAdmin:false,adminTab:"partidas",loaded:false};
const esc=v=>String(v==null?"":v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const norm=v=>String(v||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase();
const short=v=>{let a=String(v||"").trim().split(/\s+/),p=["de","da","do","dos","das","e"];return a.length<2?a[0]||"Atleta":a[0]+" "+(a.find((x,i)=>i>0&&!p.includes(x.toLowerCase()))||a[1]);};
const playerName=(name,id)=>short(state.names[id]||name);
const date=v=>v?new Date(v+"T12:00:00").toLocaleDateString("pt-BR",{day:"2-digit",month:"short"}):"Data a definir";
const time=v=>v?String(v).slice(0,5):"Horário a definir";
const final=m=>/FINALIZ|ENCERR|FIM|WO/i.test(m.status||"");
const live=m=>!final(m)&&(m.acompanhamento_ao_vivo||/AO VIVO|1T|2T|INTERVALO|PENALT/i.test(m.status||""));
const comp=id=>state.competitions.find(x=>Number(x.id)===Number(id)),team=id=>state.teams.find(x=>Number(x.id)===Number(id));
const modality=m=>m.modalidade||(comp(m.campeonato_id)||{}).tipo_esporte||"Futebol";
let modalRequest=0;
const notify=s=>{let t=$("#toast");t.textContent=s;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2600);};
async function query(q){let r=await q;if(r.error){console.warn(r.error.message);return [];}return r.data||[];}
function connection(ok,msg){let e=$("#connection");if(!e)return;e.classList.toggle("offline",!ok);e.innerHTML="<i></i>"+esc(msg);}
async function load(){
 connection(true,"Atualizando");
 let r=await Promise.all([
 query(supabase.from("campeonatos").select("id,nome,tipo_esporte,formato_competicao,logo_url,edicao_id").eq("ambiente_teste",false).order("id",{ascending:false})),
 query(supabase.from("partidas").select("*").order("data_jogo",{ascending:false}).limit(400)),
 query(supabase.from("equipes").select("id,nome,escudo_url,cidade,comunidade_povoado,ativo").order("nome")),
 query(supabase.from("v_atletas_por_competicao").select("inscricao_id,jogador_id,jogador_nome,foto_url,posicao,campeonato_id,campeonato_nome,modalidade,equipe_id,equipe_nome,numero_camisa,inscricao_ativa").eq("inscricao_ativa",true).limit(1500)),
 query(supabase.from("v_gols_atribuidos").select("jogador_id,jogador_nome,jogador_foto_url,equipe_id,equipe_nome,tipo").limit(3000)),
 query(supabase.from("v_classificacao_fases_ao_vivo").select("*").limit(1500)),
 query(supabase.from("ranking_elo_classificacao").select("*").limit(500)),
 query(supabase.from("v_detalhes_suspensoes_app").select("*").limit(1000)),
 query(supabase.from("v_jogadores_nomes_exibicao").select("jogador_id,nome_exibicao").limit(1500)),
 query(supabase.from("eventos_partidas").select("id,partida_id,jogador_id,equipe_id,tipo,minuto,periodo,observacao").in("tipo",["CARTAO_AMARELO","CARTAO_VERMELHO","AMARELO","VERMELHO","cartao_amarelo","cartao_vermelho","amarelo","vermelho"]).limit(3000)),
 query(supabase.from("titulos_equipes").select("id,equipe_id,titulo,ano,modalidade,torneio_nome,torneio_abreviacao,equipe:equipes(id,nome,escudo_url)").order("ano",{ascending:false}).order("id",{ascending:false}))
 ]);
 [state.competitions,state.matches,state.teams,state.athletes,state.goals,state.standings,state.ranking,state.suspensions]=r;
 state.cards=r[9];state.champions=r[10];
 state.names={};r[8].forEach(x=>state.names[x.jogador_id]=x.nome_exibicao);
 
 state.loaded=true;connection(true,"Dados conectados");render();
}
function ordered(){return state.matches.slice().sort((a,b)=>{let al=live(a),bl=live(b);if(al!==bl)return al?-1:1;let af=final(a),bf=final(b);if(af!==bf)return af?1:-1;let ad=(a.data_jogo||"0000")+" "+(a.horario||"00:00"),bd=(b.data_jogo||"0000")+" "+(b.horario||"00:00");let byDate=ad.localeCompare(bd);if(byDate!==0)return af?-byDate:byDate;return af?Number(b.id||0)-Number(a.id||0):Number(a.id||0)-Number(b.id||0);});}
function logo(t){return t&&t.escudo_url?'<img src="'+esc(t.escudo_url)+'" alt="" loading="lazy">':'<span class="team-logo"></span>';}
function matchCard(m){
 let h=team(m.mandante_id),a=team(m.visitante_id),c=comp(m.campeonato_id),l=live(m),f=final(m);
 let center=l||f?esc(m.gols_mandante==null?"–":m.gols_mandante)+" : "+esc(m.gols_visitante==null?"–":m.gols_visitante):esc(time(m.horario));
 return '<article class="panel match" data-action="match" data-id="'+m.id+'"><div class="match-top"><span>'+esc(c?c.nome:m.competicao_nome_livre||modality(m))+' · '+esc(m.fase_texto||"Partida")+'</span>'+(l?'<b class="live">● AO VIVO</b>':'<span>'+esc(f?"FIM":m.status||"Agendada")+'</span>')+'</div><div class="match-body"><div class="club">'+logo(h)+'<span class="club-name">'+esc(h?h.nome:m.mandante_referencia||"A definir")+'</span></div><div class="score">'+center+'<small>'+esc(date(m.data_jogo))+'</small></div><div class="club away">'+logo(a)+'<span class="club-name">'+esc(a?a.nome:m.visitante_referencia||"A definir")+'</span></div></div><div class="match-bottom"><span>Jogo '+esc(m.numero_jogo||"—")+'</span><span>'+esc(time(m.horario))+' · '+esc(m.local||"Local a definir")+'</span></div></article>';
}
function head(t,p,l){return '<div class="head"><div><h2>'+t+'</h2>'+(p?'<p>'+p+'</p>':"")+'</div>'+(l?'<a class="text-link" href="#'+l+'">Ver todos →</a>':"")+'</div>';}
function empty(s){return '<div class="empty">'+esc(s)+'</div>';}
function modButtons(){return '<div class="toolbar">'+["Todos","Futebol","Futsal","Fut7","X1"].map(x=>'<button class="filter '+(state.modality===x?"active":"")+'" data-action="mod" data-value="'+x+'">'+x+'</button>').join("")+'</div>';}
function home(){
 let liveM=ordered().filter(live),next=ordered().filter(m=>!final(m)&&!live(m)).slice(0,6),recent=ordered().filter(final).slice(0,4);
 let recentSection=head("Últimos resultados","Partidas finalizadas recentemente.","partidas")+(recent.length?'<div class="grid">'+recent.map(matchCard).join("")+'</div>':empty("Ainda não há resultados finalizados."));
 let liveSection=head("Partidas ao vivo","Acompanhe os placares em andamento.","partidas")+(liveM.length?'<div class="grid">'+liveM.map(matchCard).join("")+'</div>':empty("Não há partidas ao vivo neste momento."));
 let nextSection=next.length?head("Próximas partidas","Próximos confrontos cadastrados.","partidas")+'<div class="grid">'+next.map(matchCard).join("")+'</div>':"";
 let competitionsSection=head("Competições","Modalidades e edições do Circuito Amador.","competicoes")+'<div class="competition-grid">'+state.competitions.slice(0,4).map(c=>'<article class="competition-card"><span class="competition-icon">🏆</span><span><strong>'+esc(c.nome)+'</strong><small>'+esc(c.tipo_esporte)+' · '+esc(c.formato_competicao||"Competição")+'</small></span></article>').join("")+'</div>';
 return '<section class="hero"><div class="eyebrow">Esporte amador · Simão Dias/SE</div><h1>O esporte da nossa gente, <span style="color:var(--yellow)">em um só lugar.</span></h1><p>Acompanhe partidas, competições, equipes, atletas e estatísticas do Circuito Amador. Informação esportiva conectada ao mesmo banco de dados do aplicativo.</p><div class="hero-actions"><a class="primary" href="#partidas">Acompanhar partidas</a><a class="secondary" href="#competicoes">Explorar competições</a></div></section><div class="stats">'+[[''+state.competitions.length,'Competições'],[''+state.matches.length,'Partidas registradas'],[''+state.teams.length,'Equipes'],[''+new Set(state.athletes.map(x=>x.jogador_id)).size,'Atletas inscritos']].map(x=>'<div class="stat"><strong>'+x[0]+'</strong><span>'+x[1]+'</span></div>').join("")+'</div>'+(next.length?liveSection+nextSection+competitionsSection+recentSection:recentSection+liveSection+competitionsSection);
}
function competitions(){let a=state.competitions.filter(c=>state.modality==="Todos"||norm(c.tipo_esporte)===norm(state.modality));return '<h1 class="page-title">Competições registradas</h1><p class="subtitle">Campeonatos, modalidades e fases cadastradas no Circuito Amador.</p>'+modButtons()+'<div class="competition-grid">'+a.map(c=>'<article class="competition-card"><span class="competition-icon">🏆</span><span><strong>'+esc(c.nome)+'</strong><small>'+esc(c.tipo_esporte)+' · '+esc(c.formato_competicao||"Formato não informado")+'</small><small>'+state.matches.filter(m=>m.campeonato_id===c.id).length+' partidas</small></span></article>').join("")+'</div>'+(a.length?"":empty("Nenhuma competição encontrada."));}
function matches(){let a=ordered().filter(m=>(state.modality==="Todos"||norm(modality(m))===norm(state.modality))&&(state.filter==="Todos"||(state.filter==="Ao vivo"&&live(m))||(state.filter==="Hoje"&&m.data_jogo===new Date().toLocaleDateString("en-CA"))||(state.filter==="Próximos"&&!final(m)&&!live(m))||(state.filter==="Finalizados"&&final(m))));return '<h1 class="page-title">Partidas</h1><p class="subtitle">Calendário, placares, eventos e resultados oficiais.</p>'+modButtons()+'<div class="toolbar">'+["Todos","Ao vivo","Hoje","Próximos","Finalizados"].map(x=>'<button class="filter '+(state.filter===x?"active":"")+'" data-action="filter" data-value="'+x+'">'+x+'</button>').join("")+'</div>'+(a.length?'<div class="grid">'+a.map(matchCard).join("")+'</div>':empty("Nenhuma partida encontrada com esses filtros."));}
function teams(){let a=state.teams.filter(t=>t.ativo!==false&&norm(t.nome).includes(norm(state.search)));return '<h1 class="page-title">Equipes</h1><p class="subtitle">Clubes e equipes participantes das competições.</p><div class="search-row"><input class="search" id="search" placeholder="Buscar equipe…" value="'+esc(state.search)+'"></div><div class="team-grid">'+a.map(t=>'<article class="team-card">'+logo(t)+'<span><strong>'+esc(t.nome)+'</strong><small>'+esc(t.cidade||t.comunidade_povoado||"Circuito Amador")+'</small></span></article>').join("")+'</div>'+(a.length?"":empty("Nenhuma equipe encontrada."));}
function athletes(){let a=state.athletes.filter(x=>(state.modality==="Todos"||norm(x.modalidade)===norm(state.modality))&&norm(x.jogador_nome).includes(norm(state.search)));let unique={};a.forEach(x=>unique[x.jogador_id+"-"+x.campeonato_id]=x);let list=Object.values(unique);return '<h1 class="page-title">Atletas</h1><p class="subtitle">Inscrições organizadas por competição e modalidade.</p>'+modButtons()+'<div class="search-row"><input class="search" id="search" placeholder="Buscar atleta…" value="'+esc(state.search)+'"></div><div class="athlete-grid">'+list.map(a=>'<article class="athlete-card">'+(a.foto_url?'<img src="'+esc(a.foto_url)+'" alt="">':'<span class="team-logo"></span>')+'<span><strong>'+esc(playerName(a.jogador_nome,a.jogador_id))+'</strong><small>'+esc(a.equipe_nome)+' · '+esc(a.modalidade)+'</small><small>'+esc(a.campeonato_nome)+'</small></span></article>').join("")+'</div>'+(list.length?"":empty("Nenhum atleta encontrado."));}
function stats(){
 let goals={};state.goals.forEach(g=>{if(norm(g.tipo).includes("CONTRA"))return;let k=g.jogador_id||g.jogador_nome;if(!goals[k])goals[k]={name:playerName(g.jogador_nome,g.jogador_id),team:g.equipe_nome||"",count:0};goals[k].count++;});
 let scorers=Object.values(goals).sort((a,b)=>b.count-a.count),rank=state.ranking.filter(x=>state.modality==="Todos"||norm(x.modalidade)===norm(state.modality)).sort((a,b)=>Number(a.posicao)-Number(b.posicao));
 return '<h1 class="page-title">Estatísticas</h1><p class="subtitle">Artilharia, ranking de equipes e situação disciplinar.</p>'+modButtons()+'<div class="detail-grid"><section>'+head("Artilharia","Gols atribuídos aos atletas")+'<div class="table-wrap"><table><thead><tr><th>#</th><th>Atleta</th><th>Equipe</th><th>Gols</th></tr></thead><tbody>'+scorers.slice(0,30).map((x,i)=>'<tr><td class="rank">'+(i+1)+'</td><td><b>'+esc(x.name)+'</b></td><td>'+esc(x.team)+'</td><td><b>'+x.count+'</b></td></tr>').join("")+'</tbody></table></div></section><section>'+head("Ranking","Pontuação Elo por modalidade")+'<div class="table-wrap"><table><thead><tr><th>#</th><th>Equipe</th><th>Pontos</th></tr></thead><tbody>'+rank.slice(0,30).map((x,i)=>'<tr><td class="rank">'+esc(x.posicao||i+1)+'</td><td><b>'+esc(x.equipe)+'</b><small style="display:block;color:var(--muted)">'+esc(x.modalidade)+'</small></td><td>'+Number(x.pontos||x.pontos_elo||0).toFixed(1)+'</td></tr>').join("")+'</tbody></table></div></section></div>'+head("Situação disciplinar","Suspensões registradas")+'<div class="table-wrap"><table><thead><tr><th>Atleta</th><th>Equipe</th><th>Competição</th><th>Situação</th><th>Restantes</th></tr></thead><tbody>'+state.suspensions.slice(0,60).map(x=>'<tr><td>'+esc(playerName(x.jogador,x.jogador_id))+'</td><td>'+esc(x.equipe)+'</td><td>'+esc(x.campeonato)+'</td><td>'+esc(x.estado_penalidade||"Suspenso")+'</td><td>'+esc(x.jogos_restantes||0)+'</td></tr>').join("")+'</tbody></table></div>';
}
function artilharia(){let g={};state.goals.forEach(x=>{if(norm(x.tipo).includes("CONTRA"))return;let k=x.jogador_id||x.jogador_nome;if(!g[k])g[k]={nome:playerName(x.jogador_nome,x.jogador_id),equipe:x.equipe_nome||"",qtd:0};g[k].qtd++;});let rows=Object.values(g).sort((a,b)=>b.qtd-a.qtd);return '<h1 class="page-title">Artilharia</h1><p class="subtitle">Gols atribuídos por atleta nas competições.</p><div class="table-wrap"><table><thead><tr><th>#</th><th>Atleta</th><th>Equipe</th><th>Gols</th></tr></thead><tbody>'+rows.map((x,i)=>'<tr><td class="rank">'+(i+1)+'</td><td>'+esc(x.nome)+'</td><td>'+esc(x.equipe)+'</td><td><b>'+x.qtd+'</b></td></tr>').join("")+'</tbody></table></div>';}
function championsPage(){
 let rows=state.champions.filter(x=>state.modality==="Todos"||norm(x.modalidade||"")===norm(state.modality));
 return '<h1 class="page-title">Equipes campeãs</h1><p class="subtitle">Histórico de títulos conquistados nas competições do Circuito Amador.</p>'+modButtons()+(rows.length?'<div class="champion-grid">'+rows.map(x=>'<article class="panel champion-card"><div class="champion-mark">🏆</div><div class="champion-team">'+logo(x.equipe)+'<div><strong>'+esc(x.equipe?.nome||"Equipe")+'</strong><small>'+esc(x.modalidade||"Modalidade não informada")+' · '+esc(x.ano||"Ano não informado")+'</small></div></div><div class="champion-tournament"><strong>'+esc(x.torneio_nome)+'</strong><span>'+esc(x.torneio_abreviacao)+'</span></div><small class="champion-label">'+esc(x.titulo||"Campeão")+'</small></article>').join("")+'</div>':empty("Nenhuma equipe campeã cadastrada para este filtro."));
}
function rankingPage(){let rows=state.ranking.filter(x=>state.modality==="Todos"||norm(x.modalidade)===norm(state.modality)).sort((a,b)=>Number(a.posicao)-Number(b.posicao));return '<h1 class="page-title">Ranking de equipes</h1><p class="subtitle">Pontuação e colocação do ranking Elo por modalidade.</p>'+modButtons()+'<div class="table-wrap"><table><thead><tr><th>#</th><th>Equipe</th><th>Modalidade</th><th>Pontos Elo</th><th>Pontos</th></tr></thead><tbody>'+rows.map((x,i)=>'<tr><td class="rank">'+esc(x.posicao||i+1)+'</td><td>'+esc(x.equipe)+'</td><td>'+esc(x.modalidade)+'</td><td>'+Number(x.pontos_elo||0).toFixed(1)+'</td><td><b>'+Number(x.pontos||0).toFixed(1)+'</b></td></tr>').join("")+'</tbody></table></div>'+(rows.length?"":empty("Ranking ainda não disponível."));}
function cartoesPage(){let rows=state.cards.map(x=>({...x,partida:state.matches.find(m=>Number(m.id)===Number(x.partida_id)),atleta:state.athletes.find(a=>Number(a.jogador_id)===Number(x.jogador_id))})).sort((a,b)=>Number(b.partida?.data_jogo?.replaceAll("-","")||0)-Number(a.partida?.data_jogo?.replaceAll("-","")||0));return '<h1 class="page-title">Cartões</h1><p class="subtitle">Registros disciplinares por partida e atleta.</p><div class="table-wrap"><table><thead><tr><th>Cartão</th><th>Atleta</th><th>Equipe</th><th>Partida</th><th>Minuto</th><th>Data</th></tr></thead><tbody>'+rows.map(x=>'<tr><td><span class="badge '+(norm(x.tipo).includes("VERMELHO")?"live":"")+'">'+(norm(x.tipo).includes("VERMELHO")?"Vermelho":"Amarelo")+'</span></td><td>'+esc(playerName(x.atleta?.jogador_nome||"Atleta",x.jogador_id))+'</td><td>'+esc((team(x.equipe_id)||{}).nome||"—")+'</td><td>Jogo '+esc(x.partida?.numero_jogo||x.partida_id)+'</td><td>'+esc(x.minuto==null?"—":x.minuto+"'")+'</td><td>'+date(x.partida?.data_jogo)+'</td></tr>').join("")+'</tbody></table></div>'+(rows.length?"":empty("Nenhum cartão registrado."));}
function suspensoesPage(){let rows=state.suspensions.filter(x=>state.modality==="Todos"||norm(x.campeonato||"").includes(norm(state.modality)));return '<h1 class="page-title">Suspensões</h1><p class="subtitle">Situação disciplinar e cumprimento de penalidades.</p>'+modButtons()+'<div class="table-wrap"><table><thead><tr><th>Atleta</th><th>Equipe</th><th>Competição</th><th>Motivo</th><th>Jogos</th><th>Situação</th></tr></thead><tbody>'+rows.map(x=>'<tr><td>'+esc(playerName(x.jogador,x.jogador_id))+'</td><td>'+esc(x.equipe)+'</td><td>'+esc(x.campeonato)+'</td><td>'+esc(x.motivo_resumido||x.tipo_suspensao||"—")+'</td><td>'+esc(x.jogos_cumpridos||0)+' / '+esc(x.jogos_pena||0)+'</td><td><span class="badge '+(x.suspenso?"live":"good")+'">'+esc(x.estado_penalidade|| (x.suspenso?"Suspenso":"Regular"))+'</span></td></tr>').join("")+'</tbody></table></div>'+(rows.length?"":empty("Nenhuma suspensão para este filtro."));}
function standings(){let groups=[...new Set(state.standings.map(x=>(x.fase||"Classificação")+(x.grupo?" · "+x.grupo:"")))];return '<h1 class="page-title">Classificação</h1><p class="subtitle">Tabela por fase e grupo, com dados provisórios durante jogos ao vivo.</p>'+modButtons()+groups.map(g=>{let rows=state.standings.filter(x=>(x.fase||"Classificação")+(x.grupo?" · "+x.grupo:"")===g&&(state.modality==="Todos"||norm(x.modalidade)===norm(state.modality))).sort((a,b)=>Number(a.posicao_provisoria_sem_confronto_direto||a.posicao||99)-Number(b.posicao_provisoria_sem_confronto_direto||b.posicao||99));return head(esc(g))+'<div class="table-wrap"><table><thead><tr><th>#</th><th>Equipe</th><th>J</th><th>V</th><th>E</th><th>D</th><th>GP</th><th>GC</th><th>SG</th><th>Pts</th></tr></thead><tbody>'+rows.map((x,i)=>'<tr><td class="rank">'+esc(x.posicao_provisoria_sem_confronto_direto||x.posicao||i+1)+'</td><td>'+esc(x.equipe)+(x.provisorio?' <span class="badge">Provisório</span>':"")+'</td><td>'+x.jogos+'</td><td>'+x.vitorias+'</td><td>'+x.empates+'</td><td>'+x.derrotas+'</td><td>'+x.gols_pro+'</td><td>'+x.gols_contra+'</td><td>'+x.saldo_gols+'</td><td><b>'+x.pontos+'</b></td></tr>').join("")+'</tbody></table></div>';}).join("")||empty("Classificação ainda não disponível.");}
async function getPrediction(match){
 if(!match||!match.data_jogo)return null;
 try{
  const response=await fetch("https://xlcsmqilzhflvuxvzfae.supabase.co/functions/v1/previsoes-partidas",{
   method:"POST",
   headers:{"Content-Type":"application/json","apikey":"sb_publishable_GHGZqezX7YnT28hxR7BN8A_DoanFGM8"},
   body:JSON.stringify({match_ids:[Number(match.id)]})
  });
  if(!response.ok)return null;
  const data=await response.json();
  return (data.predictions||[]).find(x=>Number(x.partida_id)===Number(match.id))||null;
 }catch(error){console.warn("Previsão indisponível:",error);return null;}
}
function predictionCard(p){
 if(!p)return "";
 const home=Number(p.prob_vitoria_mandante||0),draw=Number(p.prob_empate||0),away=Number(p.prob_vitoria_visitante||0);
 const confidence=Number(p.confianca_pct||0),confidenceLabel=p.nivel_confianca==="ALTA"?"Alta":p.nivel_confianca==="MEDIA"?"Média":"Baixa";
 const composition=p.composicao_x?'<small>Composição '+esc(p.modalidade)+': '+esc(p.composicao_x.jogadores_linha)+' jogador(es) de linha + '+esc(p.composicao_x.goleiros)+' goleiro(s)</small>':"";
 return '<section class="prediction-panel"><div class="prediction-head"><div><strong>Probabilidades estimadas</strong><small>Estimativa estatística; não representa garantia de resultado.</small></div><span class="prediction-confidence">Confiança '+confidenceLabel+' · '+confidence.toFixed(0)+'%</span></div><div class="prediction-values"><div><b>'+home.toFixed(1)+'%</b><small>Vitória mandante</small></div><div><b>'+draw.toFixed(1)+'%</b><small>Empate</small></div><div><b>'+away.toFixed(1)+'%</b><small>Vitória visitante</small></div></div><div class="prediction-bar"><i style="width:'+home+'%"></i><i style="width:'+draw+'%"></i><i style="width:'+away+'%"></i></div>'+composition+(p.usa_futebol_auxiliar?'<small>Histórico do Futebol utilizado como referência auxiliar para esta previsão de Fut7.</small>':"")+'</section>';
}
function voteLabel(value){
 const labels={MANDANTE:"Vitória do mandante",EMPATE:"Empate",VISITANTE:"Vitória do visitante"};
 return labels[String(value||"").toUpperCase()]||String(value||"Voto");
}
function playerMatchStats(rows){
 if(!rows.length)return empty("Estatísticas individuais ainda não disponíveis.");
 return '<div class="table-wrap"><table><thead><tr><th>Atleta</th><th>Participação</th><th>Gols</th><th>CA</th><th>CV</th><th>Nota</th></tr></thead><tbody>'+
 rows.map(x=>{
  const note=x.nota_exibida!=null?x.nota_exibida:x.nota_real;
  const played=x.participa===true?"Participou":x.entrou===true?"Entrou":x.titular===false?"Não entrou":"Relacionado";
  return '<tr><td><b>'+esc(playerName(state.names[x.jogador_id]||"Atleta",x.jogador_id))+'</b>'+(x.goleiro_confirmado?' <span class="badge">Goleiro</span>':"")+'</td><td>'+played+'</td><td>'+Number(x.gols||0)+'</td><td>'+Number(x.amarelos||0)+'</td><td>'+Number(x.vermelhos||0)+'</td><td><b>'+(note==null?"—":Number(note).toFixed(1))+'</b></td></tr>';
 }).join("")+'</tbody></table></div>';
}
function rosterTeamMarkup(rows,teamId,teamName,isFutsal){
 const teamRows=rows.filter(x=>Number(x.equipe_id)===Number(teamId));
 if(!teamRows.length)return '<section class="panel"><h3>'+esc(teamName)+'</h3>'+empty("Relação de atletas não cadastrada para esta partida.")+'</section>';
 const groups=isFutsal?[["Relacionados",teamRows]]:[
  ["Titulares",teamRows.filter(x=>x.titular===true||String(x.tipo_relacao||"").toUpperCase()==="TITULAR")],
  ["Reservas",teamRows.filter(x=>x.titular===false||String(x.tipo_relacao||"").toUpperCase()==="RESERVA")]
 ];
 return '<section class="panel roster-team"><h3>'+esc(teamName)+'</h3>'+groups.filter(g=>g[1].length).map(g=>'<div class="roster-group"><h4>'+g[0]+' <span>'+g[1].length+'</span></h4><div class="roster-list">'+g[1].sort((a,b)=>Number(a.numero_camisa||999)-Number(b.numero_camisa||999)).map(x=>'<div class="roster-player"><span class="roster-number">'+esc(x.numero_camisa==null?"—":x.numero_camisa)+'</span><span><b>'+esc(playerName(x.jogador,x.jogador_id))+'</b><small>'+(x.is_goleiro?"Goleiro":esc(x.identificacao_posicao||x.tipo_relacao||"Atleta"))+'</small></span></div>').join("")+'</div></div>').join("")+'</section>';
}
function teamMatchStats(rows,home,away){
 if(!rows.length)return empty("Estatísticas coletivas não cadastradas para esta partida.");
 const fields=[["Posse de bola","posse_bola","%"],["Finalizações","finalizacoes",""],["No alvo","finalizacoes_no_alvo",""],["Defesas","defesas",""],["Escanteios","escanteios",""],["Faltas","faltas",""]];
 return '<div class="table-wrap"><table><thead><tr><th>Indicador</th><th>'+esc(home?home.nome:"Mandante")+'</th><th>'+esc(away?away.nome:"Visitante")+'</th></tr></thead><tbody>'+fields.map(([label,key,suffix])=>{const h=rows.find(x=>Number(x.equipe_id)===Number(home?.id)),a=rows.find(x=>Number(x.equipe_id)===Number(away?.id));if((h?.[key]==null)&&(a?.[key]==null))return "";return '<tr><td>'+label+'</td><td><b>'+(h?.[key]==null?"—":esc(h[key])+suffix)+'</b></td><td><b>'+(a?.[key]==null?"—":esc(a[key])+suffix)+'</b></td></tr>';}).join("")+'</tbody></table></div>';
}
function voteInstallationId(){
 let id=localStorage.getItem("ca-vote-installation");
 if(!id){id="ca-web-"+(window.crypto?.randomUUID?window.crypto.randomUUID():Date.now().toString(36)+"-"+Math.random().toString(36).slice(2));localStorage.setItem("ca-vote-installation",id);}
 return id;
}
function pollOptionLabel(key,value,home,away,roster){
 if(key==="vencedor")return value==="MANDANTE"?(home?.nome||"Mandante"):value==="VISITANTE"?(away?.nome||"Visitante"):"Empate";
 if(key==="ambas")return value==="SIM"?"Sim":"Não";
 if(key==="primeiro")return value==="MANDANTE"?(home?.nome||"Mandante"):value==="VISITANTE"?(away?.nome||"Visitante"):"Nenhum gol";
 const player=roster.find(x=>String(x.jogador_id)===String(value));
 return player?playerName(player.jogador,player.jogador_id):"Atleta";
}
function pollCard(key,title,poll,options,home,away,roster,matchId){
 if(!poll)return "";
 const votes=poll.votos||{},total=Object.values(votes).reduce((n,x)=>n+Number(x||0),0);
 const results=options.map(value=>{const n=Number(votes[value]||0),pct=total?n/total*100:0;return '<div class="vote-row"><div><b>'+esc(pollOptionLabel(key,value,home,away,roster))+'</b><span>'+n+' · '+pct.toFixed(1)+'%</span></div><div class="vote-track"><i style="width:'+pct+'%"></i></div></div>';}).join("");
 let controls="";
 if(poll.aberta&&!poll.meu_voto&&!poll.ip_ja_votou){
  if(key==="fa"){
   controls='<div class="poll-vote-control"><select class="control" id="fa-player-select"><option value="">Escolha um atleta</option>'+roster.map(x=>'<option value="'+esc(x.jogador_id)+'">'+esc(playerName(x.jogador,x.jogador_id))+' · '+esc((team(x.equipe_id)||{}).nome||"Equipe")+'</option>').join("")+'</select><button class="primary" data-action="vote-fa" data-id="'+matchId+'">Votar</button></div>';
  }else{
   controls='<div class="poll-vote-options">'+options.map(value=>'<button class="secondary" data-action="vote-match" data-id="'+matchId+'" data-value="'+key+'|'+value+'">'+esc(pollOptionLabel(key,value,home,away,roster))+'</button>').join("")+'</div>';
  }
 }else if(poll.meu_voto){
  controls='<p class="poll-feedback">Seu voto: <b>'+esc(pollOptionLabel(key,poll.meu_voto,home,away,roster))+'</b></p>';
 }else if(poll.ip_ja_votou){
  controls='<p class="poll-feedback">Já existe um voto registrado nesta conexão.</p>';
 }else{
  controls='<p class="poll-feedback">Votação encerrada.</p>';
 }
 return '<article class="poll-card"><div class="poll-card-head"><strong>'+title+'</strong><span>'+total+' voto(s)</span></div>'+(total?'<div class="vote-summary">'+results+'</div>':'<p class="poll-feedback">Seja o primeiro a votar.</p>')+controls+'</article>';
}
function votesMarkup(polls,home,away,roster,matchId){
 if(!polls||typeof polls!=="object")return empty("Votações indisponíveis no momento.");
 return '<div class="poll-grid">'+
 pollCard("vencedor","Quem vence a partida?",polls.vencedor,["MANDANTE","EMPATE","VISITANTE"],home,away,roster,matchId)+
 pollCard("ambas","As duas equipes marcam?",polls.ambas,["SIM","NAO"],home,away,roster,matchId)+
 pollCard("primeiro","Quem marca primeiro?",polls.primeiro,["MANDANTE","NENHUMA","VISITANTE"],home,away,roster,matchId)+
 pollCard("fa","Craque da partida",polls.fa,[...new Set(roster.map(x=>String(x.jogador_id)))],home,away,roster,matchId)+
 '</div>';
}
async function castMatchVote(matchId,poll,choice){
 const response=await supabase.rpc("votar_enquete_partida",{p_partida_id:Number(matchId),p_enquete:poll,p_escolha:String(choice),p_instalacao:voteInstallationId()});
 if(response.error){notify("Não foi possível registrar o voto: "+response.error.message);return;}
 if(response.data!==true){notify("Votação encerrada ou já existe um voto registrado.");return;}
 notify("Voto registrado com sucesso.");
 await matchDetail(matchId);
}
async function matchDetail(id){
 let m=state.matches.find(x=>Number(x.id)===Number(id));if(!m)return;
 const request=++modalRequest,root=$("#modal-root");
 root.innerHTML='<div class="backdrop"><section class="modal match-detail-modal"><div class="modal-head"><h2>Carregando ficha da partida…</h2><button class="close-button" data-action="close">×</button></div><div class="loading-screen"><div class="loader"></div><p>Buscando escalações, estatísticas, avaliações e votos.</p></div></section></div>';
 const [events,prediction,roster,playerNotes,teamNotes,advanced,votes,penalties]=await Promise.all([
  query(supabase.from("v_linha_tempo_partidas_v2").select("*").eq("partida_id",m.id).order("ordem_relativa")),
  getPrediction(m),
  query(supabase.from("v_relacionados_partidas_app").select("id,partida_id,equipe_id,jogador_id,jogador,numero_camisa,modalidade,tipo_relacao,titular,is_goleiro,tipo_goleiro,identificacao_posicao,posicao_campinho").eq("partida_id",m.id)),
  query(supabase.from("notas_jogadores_partidas_v4").select("partida_id,jogador_id,equipe_id,titular,entrou,participa,gols,amarelos,vermelhos,goleiro_confirmado,nota_real,nota_exibida").eq("partida_id",m.id)),
  query(supabase.from("notas_equipes_partidas_v4").select("partida_id,equipe_id,jogadores_pontuaram,nota_real,nota_exibida").eq("partida_id",m.id)),
  query(supabase.from("estatisticas_avancadas_partidas").select("partida_id,equipe_id,finalizacoes,finalizacoes_no_alvo,defesas,escanteios,faltas,posse_bola").eq("partida_id",m.id)),
  query(supabase.rpc("enquetes_da_partida",{p_partida_id:Number(m.id),p_instalacao:voteInstallationId()})),
  query(supabase.from("cobrancas_penaltis").select("id,partida_id,equipe_id,ordem,convertida,jogador_id,jogador_nome").eq("partida_id",m.id).order("ordem"))
 ]);
 if(request!==modalRequest)return;
 const noteIds=[...new Set(playerNotes.map(x=>Number(x.jogador_id)).filter(Boolean))],missingNames=noteIds.filter(id=>!state.names[id]);
 if(missingNames.length){const extraNames=await query(supabase.from("v_jogadores_nomes_exibicao").select("jogador_id,nome_exibicao").in("jogador_id",missingNames));extraNames.forEach(x=>state.names[x.jogador_id]=x.nome_exibicao);}
 if(request!==modalRequest)return;
 const h=team(m.mandante_id),a=team(m.visitante_id),c=comp(m.campeonato_id),isFutsal=norm(modality(m)).includes("FUTSAL"),pollData=Array.isArray(votes)?votes[0]:votes;
 const ratingRows=playerNotes.filter(x=>x.participa===true||x.entrou===true||x.nota_exibida!=null||x.nota_real!=null||Number(x.gols||0)>0||Number(x.amarelos||0)>0||Number(x.vermelhos||0)>0);
  const phaseEvents=(phase)=>events.filter(e=>{const p=norm(e.periodo_original||e.periodo_exibicao||"");return phase==="INT"?p==="INT"||p==="INTERVALO":p===phase;});
  const scoreText=(h,a)=>String(h)+" x "+String(a);
  const goalsFor=(phase,teamId)=>{
   let total=0;
   events.filter(e=>{const p=norm(e.periodo_original||e.periodo_exibicao||"");return (phase==="2T"?p==="1T"||p==="2T":p==="1T");}).forEach(e=>{
    const k=norm(e.tipo_evento||"");if(!(k==="GOL"||k.includes("GOL_")||k.includes("CONTRA")))return;
    let scoringTeam=Number(e.equipe_id);if(k.includes("CONTRA"))scoringTeam=scoringTeam===Number(m.mandante_id)?Number(m.visitante_id):Number(m.mandante_id);
    if(scoringTeam===Number(teamId))total++;
   });return total;
  };
  const scoreForPhase=(phase)=>{
   if(phase==="INT"&&m.placar_intervalo_mandante!=null&&m.placar_intervalo_visitante!=null)return scoreText(m.placar_intervalo_mandante,m.placar_intervalo_visitante);
   if(phase==="2T"&&m.placar_tempo_normal_mandante!=null&&m.placar_tempo_normal_visitante!=null)return scoreText(m.placar_tempo_normal_mandante,m.placar_tempo_normal_visitante);
   return scoreText(goalsFor(phase,m.mandante_id),goalsFor(phase,m.visitante_id));
  };
  const eventIcon=e=>{
   const k=norm(e.tipo_evento||"");
   if(k.includes("AMARELO"))return '<span class="card-event-icon yellow" title="Cartão amarelo"></span>';
   if(k.includes("VERMELHO"))return '<span class="card-event-icon red" title="Cartão vermelho"></span>';
   if(k.includes("CONTRA"))return '<span class="timeline-symbol own-goal" title="Gol contra">⚽</span>';
   if(k==="GOL"||k.includes("GOL_"))return '<span class="timeline-symbol goal" title="Gol">⚽</span>';
   if(k.includes("SUBSTITU"))return '<span class="timeline-symbol substitution" title="Substituição">⇄</span>';
   return '<span class="event-type-icon">'+esc(String(e.tipo_evento||"Evento").replace(/_/g," "))+'</span>';
  };
  const phaseMarkup=(phase,label,score,rows)=>{
   const content=rows.map(e=>{
    const away=Number(e.equipe_id)===Number(m.visitante_id);
    const athlete=e.envolvido&&e.envolvido!=="Atleta não identificado"?playerName(e.envolvido,e.jogador_id):"Atleta não identificado";
    const isSub=norm(e.tipo_evento||"").includes("SUBSTITU");
    const names=isSub?'<div class="timeline-event-players"><div class="timeline-player-in"><b>ENTRA:</b> <span>'+esc(e.jogador_entrada?short(e.jogador_entrada):"Não identificado")+'</span></div><div class="timeline-player-out"><b>SAI:</b> <span>'+esc(athlete)+'</span></div></div>':'<small>'+esc(athlete)+'</small>';
    return '<div class="timeline-phase-event '+(away?"away-event":"home-event")+'"><div class="timeline-phase-athlete">'+names+'</div><div class="timeline-phase-icon">'+eventIcon(e)+'</div><time>'+(e.minuto!=null?esc(e.minuto)+"’":"")+'</time></div>';
   }).join("");
   return '<section class="timeline-phase"><h3>'+label+'</h3><strong class="timeline-phase-score">'+score+'</strong>'+(content?'<div class="timeline-phase-events">'+content+'</div>':'<div class="timeline-phase-empty">—</div>')+'</section>';
  };
  const hasPenalties=m.penaltis_mandante!=null||m.penaltis_visitante!=null;
  const phases=phaseMarkup("1T","1T",scoreForPhase("1T"),phaseEvents("1T"))+
   phaseMarkup("INT","Intervalo",scoreForPhase("INT"),phaseEvents("INT"))+
   phaseMarkup("2T","2T",scoreForPhase("2T"),phaseEvents("2T"));
  const penaltyLoser=team(m.equipe_derrotada_penaltis_id);
  const penaltyMarkup=hasPenalties?'<section class="timeline-phase penalty-phase"><h3>Disputa de Pênaltis</h3><strong class="timeline-phase-score">'+scoreText(m.penaltis_mandante??0,m.penaltis_visitante??0)+'</strong>'+(penalties.length?'<div class="penalty-kicks">'+penalties.map(p=>{const registeredName=p.jogador_nome||roster.find(r=>Number(r.jogador_id)===Number(p.jogador_id))?.jogador||state.names[p.jogador_id]||"";const displayName=registeredName?short(registeredName):"";return '<div class="penalty-kick '+(Number(p.equipe_id)===Number(m.visitante_id)?"away-event":"home-event")+(displayName?"":" no-player")+'">'+(displayName?'<span class="penalty-player">'+esc(displayName)+'</span>':'')+'<span class="penalty-result '+(p.convertida?"converted":"missed")+'">'+(p.convertida?"⚽":"✕")+'</span></div>';}).join("")+'</div>':'<p class="timeline-phase-empty">Placar das penalidades registrado; as cobranças individuais ainda não estão cadastradas.</p>')+(penaltyLoser?'<p class="penalty-loser-label">Equipe derrotada nos pênaltis: <strong>'+esc(penaltyLoser.nome)+'</strong></p>':'')+'</section>':'';
  const timelineMarkup=phases+penaltyMarkup+(final(m)?(hasPenalties?'<section class="timeline-phase final-phase"><h3>Finalizado</h3><strong class="timeline-phase-score">'+scoreText(m.gols_mandante??0,m.gols_visitante??0)+'</strong></section>':'<section class="timeline-phase final-phase"><h3>Finalizado</h3></section>'):'');
 const teamRatingMarkup=teamNotes.length?'<div class="team-rating-grid">'+teamNotes.map(x=>{const t=team(x.equipe_id),n=x.nota_exibida!=null?x.nota_exibida:x.nota_real;return '<div class="team-rating-card"><span>'+esc(t?.nome||"Equipe")+'</span><strong>'+(n==null?"—":Number(n).toFixed(2))+'</strong><small>'+Number(x.jogadores_pontuaram||0)+' atletas avaliados</small></div>';}).join("")+'</div>':empty("Avaliações coletivas ainda não disponíveis.");
 root.innerHTML='<div class="backdrop"><section class="modal match-detail-modal"><div class="modal-head"><div><div class="eyebrow">'+esc(c?c.nome:modality(m))+'</div><h2>Jogo '+esc(m.numero_jogo||"—")+' · '+esc(m.fase_texto||"Partida")+'</h2></div><button class="close-button" data-action="close">×</button></div>'+
 '<div class="match-detail-score"><div class="club">'+logo(h)+'<span class="club-name">'+esc(h?h.nome:m.mandante_referencia||"A definir")+'</span></div><div class="score">'+esc(m.gols_mandante==null?"–":m.gols_mandante)+' : '+esc(m.gols_visitante==null?"–":m.gols_visitante)+'<small>'+esc(m.status||"Agendada")+'</small></div><div class="club away">'+logo(a)+'<span class="club-name">'+esc(a?a.nome:m.visitante_referencia||"A definir")+'</span></div></div>'+
 '<p class="subtitle match-meta">'+date(m.data_jogo)+' · '+time(m.horario)+' · '+esc(m.local||"Local a definir")+'</p>'+ '<nav class="match-detail-tabs" aria-label="Navegação da partida"><a href="#match-resumo">Resumo</a><a href="#match-eventos">Eventos</a><a href="#match-escalacoes">Escalações</a><a href="#match-estatisticas">Estatísticas</a><a href="#match-atletas">Atletas</a><a href="#match-avaliacoes">Avaliações</a><a href="#match-votacao">Votação</a></nav>'+
 '<section id="match-resumo" class="detail-section">'+head("Probabilidades estimadas","Projeção estatística para esta partida.")+predictionCard(prediction)+'</section>'+ (live(m)||final(m)?'<section id="match-eventos" class="detail-section">'+head("Linha do tempo","Eventos organizados por etapa da partida.")+'<div class="timeline-list timeline-stages">'+timelineMarkup+'</div></section>':"")+
 '<section id="match-escalacoes" class="detail-section">'+head("Escalações e relacionados",isFutsal?"Atletas relacionados para a partida.":"Titulares e reservas registrados na súmula.")+'<div class="roster-grid">'+rosterTeamMarkup(roster,m.mandante_id,h?.nome||"Mandante",isFutsal)+rosterTeamMarkup(roster,m.visitante_id,a?.nome||"Visitante",isFutsal)+'</div></section>'+
 '<section id="match-estatisticas" class="detail-section">'+head("Estatísticas da partida","Números coletivos registrados para cada equipe.")+teamMatchStats(advanced,h,a)+'</section>'+
 '<section id="match-atletas" class="detail-section">'+head("Desempenho dos atletas","Participação, gols, cartões e notas calculadas.")+playerMatchStats(ratingRows)+'</section>'+
 '<section id="match-avaliacoes" class="detail-section">'+head("Avaliação das equipes","Média das notas dos atletas que pontuaram.")+teamRatingMarkup+'</section>'+
 '<section id="match-votacao" class="detail-section">'+head("Votação da partida","Distribuição dos votos registrados.")+votesMarkup(pollData,h,a,roster,m.id)+'</section>'+

 (state.isAdmin?'<div class="form-actions"><button class="primary" data-action="event" data-id="'+m.id+'">Registrar evento</button><button class="secondary" data-action="edit-match" data-id="'+m.id+'">Editar partida</button></div>':"")+'</section></div>';
}
function login(){return '<section class="panel" style="max-width:470px;margin:35px auto"><div class="eyebrow">Acesso restrito</div><h1 class="page-title" style="margin:10px 0">Painel administrativo</h1><p class="subtitle" style="margin-bottom:18px">Entre com sua conta administrativa cadastrada no Supabase.</p><form id="login" class="form-grid"><div class="field full"><label>E-mail</label><input class="control" name="email" type="email" autocomplete="username" required></div><div class="field full"><label>Senha</label><input class="control" name="password" type="password" autocomplete="current-password" required></div><div class="field full"><button class="primary">Entrar no painel</button></div></form><p class="subtitle">Sua senha não é armazenada pelo site.</p></section>';}
function championsAdmin(){
 return '<div class="head"><div><h2>Gerenciar equipes campeãs</h2><p>Registre equipe, torneio, abreviação, modalidade e ano.</p></div><button class="primary" data-action="new-champion">+ Novo campeão</button></div><div class="table-wrap"><table><thead><tr><th>Equipe</th><th>Torneio</th><th>Sigla</th><th>Modalidade</th><th>Ano</th><th></th></tr></thead><tbody>'+state.champions.map(x=>'<tr><td>'+esc(x.equipe?.nome||"—")+'</td><td>'+esc(x.torneio_nome)+'</td><td>'+esc(x.torneio_abreviacao)+'</td><td>'+esc(x.modalidade)+'</td><td>'+esc(x.ano||"—")+'</td><td><button class="quiet" data-action="edit-champion" data-id="'+x.id+'">Editar</button> <button class="quiet danger" data-action="delete-champion" data-id="'+x.id+'">Excluir</button></td></tr>').join("")+'</tbody></table></div>'+(state.champions.length?"":empty("Nenhum título cadastrado."));
}
function editChampion(id){
 let c=state.champions.find(x=>Number(x.id)===Number(id))||null;
 formModal(c?"Editar equipe campeã":"Cadastrar equipe campeã",[{name:"equipe_id",label:"Equipe campeã",required:true,options:state.teams.map(x=>({value:x.id,label:x.nome}))},{name:"titulo",label:"Título",def:"Campeão",required:true},{name:"torneio_nome",label:"Nome do torneio",required:true,full:true},{name:"torneio_abreviacao",label:"Abreviação do torneio",required:true},{name:"modalidade",label:"Modalidade",required:true,options:["Futebol","Futsal","Fut7","X1"].map(x=>({value:x,label:x})),def:"Futebol"},{name:"ano",label:"Ano",type:"number",required:true}],c,"titulos_equipes");
}
function admin(){
 if(!state.session)return login();
 if(!state.isAdmin)return '<section class="panel"><h1 class="page-title">Acesso não autorizado</h1><button class="secondary" data-action="logout">Sair</button></section>';
 let tabs=[["partidas","Partidas"],["equipes","Equipes"],["atletas","Atletas"],["competicoes","Competições"],["campeoes","Campeões"]],content="";
 if(state.adminTab==="partidas")content='<div class="head"><div><h2>Gerenciar partidas</h2><p>Cadastre e atualize horários, placares e status.</p></div><button class="primary" data-action="new-match">+ Nova partida</button></div><div class="table-wrap"><table><thead><tr><th>Jogo</th><th>Confronto</th><th>Data</th><th>Status</th><th></th></tr></thead><tbody>'+ordered().map(m=>'<tr><td>'+esc(m.numero_jogo||m.id)+'</td><td>'+esc((team(m.mandante_id)||{}).nome||"A definir")+' × '+esc((team(m.visitante_id)||{}).nome||"A definir")+'</td><td>'+date(m.data_jogo)+'</td><td>'+esc(m.status)+'</td><td><button class="quiet" data-action="edit-match" data-id="'+m.id+'">Editar</button></td></tr>').join("")+'</tbody></table></div>';
 if(state.adminTab==="equipes")content='<div class="head"><div><h2>Gerenciar equipes</h2><p>Cadastro de equipes e escudos.</p></div><button class="primary" data-action="new-team">+ Nova equipe</button></div><div class="table-wrap"><table><thead><tr><th>Equipe</th><th>Cidade</th><th></th></tr></thead><tbody>'+state.teams.map(t=>'<tr><td>'+esc(t.nome)+'</td><td>'+esc(t.cidade||"—")+'</td><td><button class="quiet" data-action="edit-team" data-id="'+t.id+'">Editar</button></td></tr>').join("")+'</tbody></table></div>';
 if(state.adminTab==="atletas")content='<div class="head"><div><h2>Gerenciar atletas</h2><p>Cadastros individuais; vínculos são feitos por competição.</p></div><button class="primary" data-action="new-athlete">+ Novo atleta</button></div><div class="table-wrap"><table><thead><tr><th>Atleta</th><th>Posição</th><th></th></tr></thead><tbody>'+Object.values(state.athletes.reduce((o,a)=>(o[a.jogador_id]=a,o),{})).map(a=>'<tr><td>'+esc(playerName(a.jogador_nome,a.jogador_id))+'</td><td>'+esc(a.posicao||"—")+'</td><td><button class="quiet" data-action="edit-athlete" data-id="'+a.jogador_id+'">Editar</button></td></tr>').join("")+'</tbody></table></div>';
 if(state.adminTab==="campeoes")content=championsAdmin();
 if(state.adminTab==="competicoes")content='<div class="head"><div><h2>Gerenciar competições</h2><p>Cadastre competições e modalidades.</p></div><button class="primary" data-action="new-comp">+ Nova competição</button></div><div class="table-wrap"><table><thead><tr><th>Competição</th><th>Modalidade</th><th></th></tr></thead><tbody>'+state.competitions.map(c=>'<tr><td>'+esc(c.nome)+'</td><td>'+esc(c.tipo_esporte)+'</td><td><button class="quiet" data-action="edit-comp" data-id="'+c.id+'">Editar</button></td></tr>').join("")+'</tbody></table></div>';
 return '<div class="head"><div><div class="eyebrow">Área de gestão</div><h1 class="page-title">Painel administrativo</h1><p class="subtitle">Administre dados esportivos diretamente pelo navegador.</p></div><button class="secondary" data-action="logout">Sair</button></div><div class="notice">As gravações são feitas no Supabase e protegidas pelas políticas administrativas existentes. O aplicativo Android continua utilizando os mesmos dados.</div><div class="admin-grid"><aside class="panel admin-side">'+tabs.map(t=>'<button class="quiet" data-action="tab" data-value="'+t[0]+'">'+t[1]+'</button>').join("")+'</aside><section class="panel">'+content+'</section></div>';
}
function render(){
 if(!state.loaded)return;
 let pages={inicio:home,competicoes:competitions,partidas:matches,equipes:teams,atletas:athletes,estatisticas:stats,artilharia:artilharia,classificacao:standings,ranking:rankingPage,campeoes:championsPage,cartoes:cartoesPage,suspensoes:suspensoesPage,admin:admin};
 app.innerHTML=(pages[state.page]||home)();
 document.querySelectorAll("[data-nav]").forEach(a=>a.classList.toggle("active",a.dataset.nav===state.page));
}
function formModal(title,fields,record,table){
 let controls=fields.map(f=>{let val=record&&record[f.name]!=null?record[f.name]:(f.def||"");let c=f.options?'<select class="control" name="'+f.name+'">'+f.options.map(o=>'<option value="'+esc(o.value)+'" '+(String(val)===String(o.value)?"selected":"")+'>'+esc(o.label)+'</option>').join("")+'</select>':'<input class="control" name="'+f.name+'" type="'+(f.type||"text")+'" value="'+esc(val)+'" '+(f.required?"required":"")+'>';return '<div class="field '+(f.full?"full":"")+'"><label>'+esc(f.label)+'</label>'+c+'</div>';}).join("");
 $("#modal-root").innerHTML='<div class="backdrop"><section class="modal"><div class="modal-head"><h2>'+esc(title)+'</h2><button class="close-button" data-action="close">×</button></div><form id="record-form" class="form-grid">'+controls+'<div class="field full"><div class="form-actions"><button class="primary">Salvar</button><button type="button" class="secondary" data-action="close">Cancelar</button></div></div></form></section></div>';
 $("#record-form").addEventListener("submit",async e=>{e.preventDefault();let d=Object.fromEntries(new FormData(e.currentTarget).entries());fields.forEach(f=>{if(f.type==="number"&&d[f.name]!=="")d[f.name]=Number(d[f.name]);});let q=record&&record.id?supabase.from(table).update(d).eq("id",record.id):supabase.from(table).insert(d);let r=await q;if(r.error){notify("Erro ao salvar: "+r.error.message);return;}$("#modal-root").innerHTML="";notify("Registro salvo.");await load();});
}
function editMatch(id){let m=state.matches.find(x=>Number(x.id)===Number(id))||null;formModal(m?"Editar partida":"Nova partida",[{name:"campeonato_id",label:"Competição",required:true,options:state.competitions.map(x=>({value:x.id,label:x.nome}))},{name:"modalidade",label:"Modalidade",options:["Futebol","Futsal","Fut7","X1"].map(x=>({value:x,label:x})),def:"Futebol"},{name:"numero_jogo",label:"Número do jogo",type:"number"},{name:"fase_texto",label:"Fase",full:true},{name:"mandante_id",label:"Mandante",options:state.teams.map(x=>({value:x.id,label:x.nome}))},{name:"visitante_id",label:"Visitante",options:state.teams.map(x=>({value:x.id,label:x.nome}))},{name:"data_jogo",label:"Data",type:"date"},{name:"horario",label:"Horário",type:"time"},{name:"local",label:"Local",full:true},{name:"status",label:"Status",options:["Agendada","AO VIVO","INTERVALO","FINALIZADO","ADIADA","CANCELADA"].map(x=>({value:x,label:x})),def:"Agendada"},{name:"gols_mandante",label:"Gols mandante",type:"number"},{name:"gols_visitante",label:"Gols visitante",type:"number"}],m,"partidas");}
function editTeam(id){let t=state.teams.find(x=>Number(x.id)===Number(id))||null;formModal(t?"Editar equipe":"Nova equipe",[{name:"nome",label:"Nome",required:true,full:true},{name:"escudo_url",label:"URL do escudo",full:true},{name:"cidade",label:"Cidade"},{name:"comunidade_povoado",label:"Comunidade/povoado"}],t,"equipes");}
function editAthlete(id){let a=state.athletes.find(x=>Number(x.jogador_id)===Number(id));let r=a?{id:a.jogador_id,nome:a.jogador_nome,foto_url:a.foto_url,posicao:a.posicao}:null;formModal(r?"Editar atleta":"Novo atleta",[{name:"nome",label:"Nome completo",required:true,full:true},{name:"foto_url",label:"URL da foto",full:true},{name:"posicao",label:"Posição"}],r,"jogadores");}
function editComp(id){let c=state.competitions.find(x=>Number(x.id)===Number(id))||null;formModal(c?"Editar competição":"Nova competição",[{name:"nome",label:"Nome",required:true,full:true},{name:"tipo_esporte",label:"Modalidade",options:["Futebol","Futsal","Fut7","X1"].map(x=>({value:x,label:x})),def:"Futebol"},{name:"formato_competicao",label:"Formato",full:true},{name:"logo_url",label:"URL do logotipo",full:true}],c,"campeonatos");}
async function eventForm(id){let m=state.matches.find(x=>Number(x.id)===Number(id));if(!m)return;let roster=state.athletes.filter(x=>Number(x.campeonato_id)===Number(m.campeonato_id));formModal("Registrar evento",[{name:"partida_id",label:"Partida",type:"number",def:m.id,required:true},{name:"equipe_id",label:"Equipe",options:[m.mandante_id,m.visitante_id].map(team).filter(Boolean).map(x=>({value:x.id,label:x.nome}))},{name:"jogador_id",label:"Atleta",options:roster.map(x=>({value:x.jogador_id,label:playerName(x.jogador_nome,x.jogador_id)}))},{name:"tipo",label:"Evento",options:["GOL","GOL_CONTRA","CARTAO_AMARELO","CARTAO_VERMELHO","SUBSTITUICAO"].map(x=>({value:x,label:x.replace(/_/g," ")}))},{name:"minuto",label:"Minuto",type:"number"},{name:"periodo",label:"Período",options:["1T","INT","2T","PENALTIS"].map(x=>({value:x,label:x}))},{name:"observacao",label:"Observação",full:true}],null,"eventos_partidas");}
async function check(){let r=await supabase.auth.getSession();state.session=r.data.session;if(state.session){let a=await supabase.from("admins").select("id").eq("id",state.session.user.id).maybeSingle();state.isAdmin=!!a.data&&!a.error;}else state.isAdmin=false;}
document.addEventListener("click",async e=>{if(e.target.classList?.contains("backdrop")){modalRequest++;$("#modal-root").innerHTML="";return;}let x=e.target.closest("[data-action]");if(!x)return;let a=x.dataset.action;if(a==="mod"){state.modality=x.dataset.value;render();}if(a==="filter"){state.filter=x.dataset.value;render();}if(a==="match")matchDetail(x.dataset.id);if(a==="close"){modalRequest++;$("#modal-root").innerHTML="";}if(a==="tab"){state.adminTab=x.dataset.value;render();}if(a==="new-match"||a==="edit-match")editMatch(a==="new-match"?null:x.dataset.id);if(a==="new-team"||a==="edit-team")editTeam(a==="new-team"?null:x.dataset.id);if(a==="new-athlete"||a==="edit-athlete")editAthlete(a==="new-athlete"?null:x.dataset.id);if(a==="new-comp"||a==="edit-comp")editComp(a==="new-comp"?null:x.dataset.id);if(a==="new-champion"||a==="edit-champion")editChampion(a==="new-champion"?null:x.dataset.id);if(a==="delete-champion"){if(confirm("Excluir este registro de campeão?")){let r=await supabase.from("titulos_equipes").delete().eq("id",x.dataset.id);if(r.error)notify("Erro ao excluir: "+r.error.message);else{notify("Registro excluído.");await load();}}}if(a==="event")eventForm(x.dataset.id);if(a==="vote-match"){let parts=String(x.dataset.value||"").split("|");castMatchVote(x.dataset.id,parts[0],parts[1]);}if(a==="vote-fa"){let player=$("#fa-player-select")?.value;if(!player){notify("Selecione um atleta para votar.");return;}castMatchVote(x.dataset.id,"fa",player);}if(a==="logout"){await supabase.auth.signOut();state.session=null;state.isAdmin=false;render();}});
document.addEventListener("input",e=>{if(e.target.id==="search"){state.search=e.target.value;let pos=e.target.selectionStart;render();let n=$("#search");if(n){n.focus();n.setSelectionRange(pos,pos);}}});
document.addEventListener("submit",async e=>{if(e.target.id!=="login")return;e.preventDefault();let f=new FormData(e.target),r=await supabase.auth.signInWithPassword({email:f.get("email"),password:f.get("password")});if(r.error){notify("Falha no login: "+r.error.message);return;}await check();if(!state.isAdmin){await supabase.auth.signOut();state.session=null;notify("Conta sem permissão administrativa.");}else notify("Acesso autorizado.");render();});
window.addEventListener("hashchange",()=>{state.page=location.hash.slice(1)||"inicio";state.search="";closeMenu();render();});
$("#theme-toggle").addEventListener("click",()=>{document.documentElement.classList.toggle("light");localStorage.setItem("ca-theme",document.documentElement.classList.contains("light")?"light":"dark");});
if(localStorage.getItem("ca-theme")==="light")document.documentElement.classList.add("light");
function closeMenu(){const menu=$("#site-menu"),button=$("#menu-toggle");menu?.classList.remove("open");button?.setAttribute("aria-expanded","false");button?.setAttribute("aria-label","Abrir menu");}
$("#menu-toggle").addEventListener("click",()=>{const menu=$("#site-menu"),button=$("#menu-toggle"),open=!menu.classList.contains("open");menu.classList.toggle("open",open);button.setAttribute("aria-expanded",String(open));button.setAttribute("aria-label",open?"Fechar menu":"Abrir menu");});
document.addEventListener("click",e=>{if(!e.target.closest("#site-menu")&&!e.target.closest("#menu-toggle"))closeMenu();});
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeMenu();});
async function boot(){await check();await load();supabase.channel("circuito-amador-web").on("postgres_changes",{event:"*",schema:"public",table:"partidas"},load).on("postgres_changes",{event:"*",schema:"public",table:"eventos_partidas"},load).subscribe();setInterval(()=>{if(document.visibilityState==="visible")load();},60000);}
boot().catch(e=>{console.error(e);connection(false,"Falha na conexão");app.innerHTML=empty("Não foi possível carregar os dados. Atualize a página.");});