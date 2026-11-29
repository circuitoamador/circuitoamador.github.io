"""Apply Web-only changes to the exported Expo files before publishing."""

import hashlib
import re
import sys
from pathlib import Path


app = Path(sys.argv[1])
(entry,) = app.glob("_expo/static/js/web/entry-*.js")
source = entry.read_bytes()
subtitle = rb"Jogadores cadastrados \u2022 Futebol e Futsal"
source = source.replace(subtitle, subtitle.replace(b"Futebol e Futsal", b"Futebol, Futsal e Fut7"))

version = rb'("Vers\\xe3o ",[^,]+\.expoConfig\?\.version\|\|"[^"]+"," \\xb7 )Futebol e Futsal"'
source = re.sub(
    version,
    lambda match: match[1].replace(rb"Vers\xe3o ", rb"Vers\xe3o do aplicativo: ") + b'Futebol, Futsal e Fut7"',
    source,
)

# Corrige a lista de reservas no export que ainda usa somente o jogador que saiu.
reserva_antiga = rb"""children:[ee.eventos.some(e=>e.jogador_id===a.jogador_id&&'entrada'===(0,x.papelSubstituicao)(e.tipo,e.observacao))?'\ud83d\udfe2 Entrou em campo':a.titular?'Titular':/FUTSAL/i.test(ee.esporte)?'Relacionado':'Reserva'," \xb7 ",ee.eventos.find(e=>e.jogador_id===a.jogador_id&&String(e.tipo).toUpperCase().includes('SUBSTITUICAO'))?.periodo||'\u2014']"""
reserva_corrigida = rb"""children:(()=>{
    const trocas = new Set();
    for (const evento of ee.eventos) {
        if (evento.equipeId !== t) continue;
        const papel = x.papelSubstituicao(evento.tipo, evento.observacao);
        if (!papel) continue;
        const periodo = x.periodoDoEvento(evento.periodo) ?? evento.periodo?.trim();
        const sufixo = periodo ? ' \xb7 ' + periodo : '';
        if (evento.jogador_id === a.jogador_id) {
            trocas.add((papel === 'entrada' ? 'Entrou em campo' : 'Saiu de campo') + sufixo);
        }
        if (papel === 'substitui\xe7\xe3o' && evento.jogador_relacionado_id === a.jogador_id) {
            trocas.add('Entrou em campo' + sufixo);
        }
    }
    return [...trocas].join(' / ') || (a.titular ? 'Titular' : /FUTSAL/i.test(ee.esporte) ? 'Relacionado' : 'Reserva');
})()"""
source = source.replace(reserva_antiga, reserva_corrigida, 1)

digest = hashlib.sha256(source).hexdigest()[:32]
updated = entry.with_name(f"entry-{digest}.js")
updated.write_bytes(source)

for page in app.rglob("index.html"):
    html = page.read_bytes()
    html = html.replace(entry.name.encode(), updated.name.encode())
    html = html.replace(b'lang="en"', b'lang="pt-BR"', 1)
    html = html.replace(
        b"</head>", b'<script defer src="/app/page-title.js"></script></head>', 1
    )
    page.write_bytes(html)
