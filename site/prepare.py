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
