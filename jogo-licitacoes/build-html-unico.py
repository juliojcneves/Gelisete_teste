"""Gera um ÚNICO arquivo HTML com o jogo completo (publicacao/jogo-licitacoes.html).

Tudo fica dentro do arquivo: estilos, código, banco de questões, imagens e vídeo da Gelisete.
O código legível vem primeiro; as imagens e o vídeo (em base64) ficam num bloco no FIM do arquivo,
para não atrapalhar a edição.

Uso: python3 build-html-unico.py
"""
import base64, pathlib, re

base = pathlib.Path(__file__).parent
pub = base / 'public'
saida = base / 'publicacao' / 'jogo-licitacoes.html'

html = (pub / 'index.html').read_text(encoding='utf-8')
css = (pub / 'style.css').read_text(encoding='utf-8')

def bloco_js(nome, rotulo):
    t = (pub / nome).read_text(encoding='utf-8')
    assert '</script' not in t.lower(), nome
    return f'<!-- ===================== {rotulo} ({nome}) ===================== -->\n<script>\n{t}\n</script>'

TIPOS = {'.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.svg': 'image/svg+xml'}
midias = {}
for pasta in ('img', 'media'):
    for arq in sorted((pub / pasta).iterdir()):
        if arq.suffix in TIPOS:
            midias[f'{pasta}/{arq.name}'] = f'data:{TIPOS[arq.suffix]};base64,' + base64.b64encode(arq.read_bytes()).decode()

CABECALHO = '''<!--
  ============================================================================
  ACADEMIA DE LICITAÇÕES COM GELISETE · Senac Mato Grosso
  Jogo completo em um único arquivo HTML (Resolução Senac nº 1.270/2024).

  COMO PUBLICAR
  - Copie este arquivo para qualquer servidor web (IIS, Apache, Nginx, SharePoint
    que sirva .html, intranet) e abra pelo navegador. Não precisa instalar nada.
  - Neste formato, o progresso de cada pessoa fica salvo no próprio navegador.
    Para ranking compartilhado, login Microsoft (AD), papéis e disputa ao vivo
    entre computadores, use o servidor Node (server.js) do repositório.

  COMO EDITAR (procure pelos marcadores "=====")
  - TEXTOS E TELAS ........ o HTML logo abaixo de <body>
  - CORES E VISUAL ........ bloco <style> (variáveis no início: --azul, --laranja...)
  - BANCO DE QUESTÕES ..... bloco "BANCO DE QUESTÕES" (instruções no início dele;
                            dif 1 a 4, onde 4 = Especialista)
  - REGRAS DE DIFICULDADE . bloco "BASE", procure por REGRAS_FASE, CHEFE e INTERVALOS
  - IMAGENS E VÍDEO ....... bloco "MÍDIAS" no FIM do arquivo (base64)
  ============================================================================
-->
'''

CARREGADOR = '''<script>
/* Imagens e vídeo embutidos: o conteúdo está no bloco "MÍDIAS", no fim deste arquivo.
   O código continua usando caminhos como "img/gelisete-feliz.webp"; aqui eles são trocados pelo conteúdo embutido. */
window.MIDIAS = window.MIDIAS || {};
(function () {
  function trocar(el) {
    if (!el.getAttribute) return;
    ['src', 'poster'].forEach(function (a) { var v = el.getAttribute(a); if (v && window.MIDIAS[v]) el.setAttribute(a, window.MIDIAS[v]); });
  }
  window.aplicarMidias = function (raiz) {
    (raiz || document).querySelectorAll('[data-midia]').forEach(function (el) { var v = window.MIDIAS[el.getAttribute('data-midia')]; if (v) { el.setAttribute('src', v); el.removeAttribute('data-midia'); } });
    (raiz || document).querySelectorAll('img[src],video[src],video[poster]').forEach(trocar);
  };
  new MutationObserver(function (lista) {
    lista.forEach(function (m) {
      if (m.type === 'attributes') trocar(m.target);
      else m.addedNodes.forEach(function (n) { if (n.nodeType === 1) { trocar(n); if (n.querySelectorAll) n.querySelectorAll('img,video').forEach(trocar); } });
    });
  }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['src', 'poster'] });
})();
</script>
'''

# imagens do HTML inicial: carregadas quando o bloco de mídias for lido
html = re.sub(r'(<img[^>]*?)\ssrc="((?:img|media)/[^"]+)"', r'\1 data-midia="\2"', html)
html = html.replace('<link rel="stylesheet" href="style.css">',
                    '<!-- ===================== ESTILOS (style.css) ===================== -->\n<style>\n' + css + '\n</style>\n' + CARREGADOR)

scripts = [('questions.js', 'BANCO DE QUESTÕES'), ('disputa-motor.js', 'DISPUTA AO VIVO: REGRAS E GERADOR DE PERGUNTAS'),
           ('js/base.js', 'BASE: DADOS, REGRAS, GELISETE E ARMAZENAMENTO'), ('js/jornada.js', 'JORNADA: MAPA E QUIZ'),
           ('js/recompensas.js', 'RECOMPENSAS, LOJA E PRÊMIOS'), ('js/admin.js', 'RANKING, REGRAS E GESTÃO'),
           ('js/aovivo.js', 'DISPUTA AO VIVO: TELAS'), ('js/inicio.js', 'INÍCIO E LOGIN')]
for nome, rotulo in scripts:
    tag = f'<script src="{nome}"></script>'
    assert tag in html, tag
    html = html.replace(tag, bloco_js(nome, rotulo))
assert not re.search(r'<script[^>]+src=', html), 'restou script externo'

midia_js = 'Object.assign(window.MIDIAS, {\n' + ',\n'.join(f'  "{k}": "{v}"' for k, v in midias.items()) + '\n});\nwindow.aplicarMidias();'
html = html.replace('</body>', '<!-- ===================== MÍDIAS: imagens e vídeo da Gelisete (base64) ===================== -->\n<script>\n'
                    + midia_js + '\n</script>\n</body>')
html = html.replace('<!DOCTYPE html>', '<!DOCTYPE html>\n' + CABECALHO, 1)

saida.parent.mkdir(exist_ok=True)
saida.write_text(html, encoding='utf-8')
print(f'ok: {saida} ({saida.stat().st_size // 1024} KB, {len(midias)} mídias embutidas)')
