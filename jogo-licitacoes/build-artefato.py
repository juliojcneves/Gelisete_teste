"""Monta a versão para artefato (dist/artefato/) a partir de public/.

Copia index.html, style.css, scripts (questions.js, disputa-motor.js, js/*.js),
imagens (img/) e mídia (media/), e acrescenta a descrição de busca ao index.html.
Uso: python3 build-artefato.py
"""
import pathlib, re, shutil

base = pathlib.Path(__file__).parent
pub = base / 'public'
out = base / 'dist' / 'artefato'
if out.exists():
    shutil.rmtree(out)
out.mkdir(parents=True)

ARQUIVOS = ['index.html', 'style.css', 'questions.js', 'disputa-motor.js']
PASTAS = ['js', 'img', 'media']

for nome in ARQUIVOS:
    shutil.copy2(pub / nome, out / nome)
for pasta in PASTAS:
    shutil.copytree(pub / pasta, out / pasta)

idx = out / 'index.html'
html = idx.read_text(encoding='utf-8')
busca = ('<meta name="claude:search" content="Jogo corporativo do Senac Mato Grosso para aprender licitações e '
         'contratos (Resolução Senac 1.270/2024): trilhas do simples ao complexo, mentora Gelisete, baús, missões, '
         'passe de temporada, divisões, loja e prêmios, disputa ao vivo com PIN para até 50 pessoas com perguntas '
         'geradas automaticamente, ranking e painel de gestão com níveis de acesso.">')
if 'claude:search' not in html:
    html = re.sub(r'(<title>.*?</title>)', lambda m: m.group(1) + '\n' + busca, html, count=1)
idx.write_text(html, encoding='utf-8')

# Nenhum script inline (a política de segurança só permite scripts do próprio site)
assert not re.search(r'<script(?![^>]*\bsrc=)[^>]*>', html), 'script inline encontrado'

arquivos = sorted(p.relative_to(out).as_posix() for p in out.rglob('*') if p.is_file())
total = sum((out / a).stat().st_size for a in arquivos)
print(f'ok: {len(arquivos)} arquivos, {total // 1024} KB em {out}')
for a in arquivos:
    print(' ', a)
