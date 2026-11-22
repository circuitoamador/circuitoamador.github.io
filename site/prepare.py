"""Apply Web-only changes to the exported Expo files before publishing."""

import hashlib
import sys
from pathlib import Path


app = Path(sys.argv[1])
(entry,) = app.glob("_expo/static/js/web/entry-*.js")
source = entry.read_bytes()
for old, new in [
    (
        rb'Jogadores cadastrados \u2022 Futebol e Futsal',
        rb'Jogadores cadastrados \u2022 Futebol, Futsal e Fut7',
    ),
    (
        rb'["Vers\xe3o ",o.default.expoConfig?.version||"4.0.1"," \xb7 Futebol e Futsal"]',
        rb'["Vers\xe3o do aplicativo: ",o.default.expoConfig?.version||"4.0.1"," \xb7 Futebol, Futsal e Fut7"]',
    ),
]:
    if source.count(old) != 1:
        raise ValueError(f"Expected one occurrence of {old!r} in {entry.name}")
    source = source.replace(old, new)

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
