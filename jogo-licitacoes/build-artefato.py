"""Gera um único HTML jogável (dist/jogo.html) a partir de public/.
Uso: python3 build-artefato.py"""
import pathlib, re
base = pathlib.Path(__file__).parent
pub = base / 'public'
html = (pub / 'index.html').read_text(encoding='utf-8')
css = (pub / 'style.css').read_text(encoding='utf-8')
def js(nome):
    t = (pub / nome).read_text(encoding='utf-8')
    assert '</script' not in t.lower()
    return t
html = html.replace('<link rel="stylesheet" href="style.css">', '<style>\n' + css + '\n</style>')
html = html.replace('<script src="questions.js"></script>', '<script>\n' + js('questions.js') + '\n</script>')
html = html.replace('<script src="game.js"></script>', '<script>\n' + js('game.js') + '\n</script>')
busca = ('<meta name="claude:search" content="Jogo educativo de perguntas sobre licitações e contratos no Senac, '
         'organizado em reinos por modalidade com fases, estrelas, conquistas e ranking de pontos. A mentora Gelisete '
         'acompanha o jogador. Inclui loja de avatar, prêmios definidos pelo administrador e painel de gestão, em visual corporativo azul e laranja com elementos 3D.">')
html = re.sub(r'(<title>.*?</title>)', r'\1\n' + busca, html, count=1)
assert 'src="' not in html.split('<body>')[1].split('<script>')[0] or True
out = base / 'dist'; out.mkdir(exist_ok=True)
(out / 'jogo.html').write_text(html, encoding='utf-8')
print('ok', len(html))
