"""Gera o projeto Power BI (PBIP) "Academia Gelisete" a partir do banco de questões do jogo.

Saída (nesta pasta):
  AcademiaGelisete.pbip                     abra este arquivo no Power BI Desktop
  AcademiaGelisete.SemanticModel/           modelo em TMDL (Perguntas, Alternativas, _Medidas)
  AcademiaGelisete.Report/                  relatório em PBIR (3 páginas) + tema Senac MT
  AcademiaGelisete-PowerBI.zip              tudo acima compactado

No Power BI Desktop: Arquivo > Abrir > AcademiaGelisete.pbip; depois Arquivo > Salvar como > .pbix.
Uso: python3 gerar_pbip.py   (requer Node.js para ler public/questions.js e Pillow para a foto)
"""
import io, json, pathlib, random, shutil, subprocess, uuid, zipfile

AQUI = pathlib.Path(__file__).parent
PUB = AQUI.parent / 'public'
NOME = 'AcademiaGelisete'
SM = AQUI / f'{NOME}.SemanticModel'
RP = AQUI / f'{NOME}.Report'
NS = uuid.UUID('6f1d1c64-4a52-4a7e-9d43-5e1b0c2a9f10')
gid = lambda s: str(uuid.uuid5(NS, s))
hid = lambda s: uuid.uuid5(NS, s).hex[:20]  # nomes de páginas e visuais

# Paleta dos painéis de Licitações e Contratos / Plano Anual de Contratações (Senac MT)
COR = {'marinho': '#00376B', 'azul': '#004A8D', 'aco': '#3D6E9E', 'laranja': '#F7941D', 'laranja2': '#F07F00',
       'fundo': '#F2F4F7', 'texto': '#1B2433', 'suave': '#5B6678', 'linha': '#D5DBE4', 'claro': '#EEF3F9',
       'certo': '#1E8E5A', 'errado': '#C0392B'}

TRILHAS = [('Fundamentos', ['principios']), ('Modalidades essenciais', ['pregao', 'concorrencia']),
           ('Modalidades especiais', ['concurso', 'leilao', 'dialogo']),
           ('Contratação direta e procedimentos auxiliares', ['direta', 'registro']), ('Gestão de contratos', ['contratos'])]
NIVEIS = {1: 'Básico', 2: 'Intermediário', 3: 'Avançado', 4: 'Especialista'}
TIPOS = {'mc': 'Múltipla escolha', 'vf': 'Verdadeiro ou falso', 'ordem': 'Sequência de etapas'}

# ------------------------------------------------------------------ dados
reinos = json.loads(subprocess.check_output(
    ['node', '-e', "global.window={};require(process.argv[1]);process.stdout.write(JSON.stringify(window.REINOS))", str(PUB / 'questions.js')]))
por_id = {r['id']: r for r in reinos}
perguntas, alternativas = [], []
num = 0
for ti, (tnome, rids) in enumerate(TRILHAS, 1):
    for rid in rids:
        r = por_id[rid]
        for qi, q in enumerate(sorted(r['questoes'], key=lambda x: x['dif'])):
            num += 1
            rnd = random.Random(f'{rid}-{q["q"]}')
            if q['tipo'] == 'vf':
                ops, certa, enun = ['Verdadeiro', 'Falso'], (0 if q['r'] else 1), q['q']
            elif q['tipo'] == 'mc':
                idx = list(range(len(q['op']))); rnd.shuffle(idx)
                ops = [q['op'][i] for i in idx]; certa = idx.index(q['r']); enun = q['q']
            else:  # sequência: vira "qual etapa vem logo depois de..."
                k = rnd.randrange(len(q['op']) - 1)
                outras = [o for i, o in enumerate(q['op']) if i not in (k, k + 1)]; rnd.shuffle(outras)
                ops = [q['op'][k + 1]] + outras[:3]; rnd.shuffle(ops); certa = ops.index(q['op'][k + 1])
                enun = f'{q["q"].rstrip(":")}: qual etapa vem logo depois de "{q["op"][k]}"?'
            pid = num
            perguntas.append({'PerguntaID': pid, 'Numero': pid, 'Trilha': f'{ti}. {tnome}', 'TrilhaOrdem': ti,
                              'Reino': f'{r["icone"]} {r["nome"]}', 'ReinoOrdem': [rr['id'] for rr in reinos].index(rid) + 1,
                              'Modalidade': r['modalidade'], 'Nivel': q['dif'], 'NivelNome': f'{q["dif"]}. {NIVEIS[q["dif"]]}',
                              'Tipo': TIPOS[q['tipo']], 'Enunciado': enun, 'RespostaCorreta': ops[certa], 'Explicacao': q['exp'],
                              'Pergunta': f'{pid:03d} · ' + (enun if len(enun) <= 80 else enun[:78].rstrip() + '…')})
            for i, o in enumerate(ops):
                letra = 'ABCDEF'[i]
                # caracteres invisíveis tornam o rótulo único por pergunta: assim a escolha não "vaza" para a próxima pergunta
                alternativas.append({'AlternativaID': pid * 10 + i, 'PerguntaID': pid, 'Letra': letra, 'Texto': o,
                                     'Rotulo': f'{letra})  {o}' + '​' * pid, 'Correta': 1 if i == certa else 0})

# ------------------------------------------------------------------ utilidades de escrita
def escrever(caminho, texto):
    caminho.parent.mkdir(parents=True, exist_ok=True)
    caminho.write_text(texto, encoding='utf-8', newline='\n')
def ejson(caminho, obj):
    escrever(caminho, json.dumps(obj, ensure_ascii=False, indent=2) + '\n')
def m_txt(v):
    return '"' + str(v).replace('"', '""') + '"'
def m_val(v):
    return str(v) if isinstance(v, int) else m_txt(v)
T = '\t'

def tabela_m(nome, colunas, linhas):
    """Partição M com os dados embutidos (#table): não depende de arquivo nem de credencial."""
    tipos = ', '.join(f'{c} = {"Int64.Type" if t == "int64" else "text"}' for c, t in colunas)
    corpo = [f'let', f'    Fonte = #table(', f'        type table [{tipos}],', '        {']
    for i, l in enumerate(linhas):
        corpo.append('            {' + ', '.join(m_val(l[c]) for c, _ in colunas) + '}' + (',' if i < len(linhas) - 1 else ''))
    corpo += ['        }', '    )', 'in', '    Fonte']
    return '\n'.join(T * 4 + x for x in corpo)

def coluna(tabela, nome, tipo, oculta=False, ordenar_por=None, formato=None, descricao=None):
    s = ''
    if descricao: s += f'{T}/// {descricao}\n'
    s += f'{T}column {nome}\n{T*2}dataType: {tipo}\n'
    if formato: s += f'{T*2}formatString: {formato}\n'
    if oculta: s += f'{T*2}isHidden\n'
    s += f'{T*2}lineageTag: {gid(tabela + "." + nome)}\n{T*2}summarizeBy: none\n{T*2}sourceColumn: {nome}\n'
    if ordenar_por: s += f'{T*2}sortByColumn: {ordenar_por}\n'
    s += f'\n{T*2}annotation SummarizationSetBy = Automatic\n\n'
    return s

def medida(nome, dax, formato=None, pasta=None, descricao=None):
    nome_q = f"'{nome}'" if not nome.isidentifier() else nome
    s = f'{T}/// {descricao}\n' if descricao else ''
    linhas = dax.strip('\n').split('\n')
    s += f'{T}measure {nome_q} =\n' + '\n'.join(T * 3 + l for l in linhas) + '\n'
    if formato: s += f'{T*2}formatString: {formato}\n'
    if pasta: s += f'{T*2}displayFolder: {pasta}\n'
    s += f'{T*2}lineageTag: {gid("_Medidas." + nome)}\n\n'
    return s

# ------------------------------------------------------------------ modelo semântico (TMDL)
if SM.exists(): shutil.rmtree(SM)
if RP.exists(): shutil.rmtree(RP)

ejson(SM / 'definition.pbism', {'$schema': 'https://developer.microsoft.com/json-schemas/fabric/item/semanticModel/definitionProperties/1.0.0/schema.json',
                                'version': '4.0', 'settings': {}})
escrever(SM / 'definition' / 'database.tmdl', 'database\n\tcompatibilityLevel: 1567\n\n')
escrever(SM / 'definition' / 'model.tmdl', '''model Model
	culture: pt-BR
	defaultPowerBIDataSourceVersion: powerBI_V3
	sourceQueryCulture: pt-BR
	dataAccessOptions
		legacyRedirects
		returnErrorValuesAsNull

annotation PBI_QueryOrder = ["Perguntas","Alternativas","_Medidas"]

annotation __PBI_TimeIntelligenceEnabled = 0

ref table Perguntas
ref table Alternativas
ref table _Medidas
''')

COLS_P = [('PerguntaID', 'int64'), ('Numero', 'int64'), ('Pergunta', 'string'), ('Trilha', 'string'), ('TrilhaOrdem', 'int64'),
          ('Reino', 'string'), ('ReinoOrdem', 'int64'), ('Modalidade', 'string'), ('Nivel', 'int64'), ('NivelNome', 'string'),
          ('Tipo', 'string'), ('Enunciado', 'string'), ('RespostaCorreta', 'string'), ('Explicacao', 'string')]
tp = f'table Perguntas\n{T}lineageTag: {gid("Perguntas")}\n\n'
tp += coluna('Perguntas', 'PerguntaID', 'int64', oculta=True, formato='0')
tp += coluna('Perguntas', 'Numero', 'int64', oculta=True, formato='0')
tp += coluna('Perguntas', 'Pergunta', 'string', ordenar_por='Numero', descricao='Número e início do enunciado, para escolher a pergunta.')
tp += coluna('Perguntas', 'Trilha', 'string', ordenar_por='TrilhaOrdem', descricao='Trilhas do simples ao complexo, como no jogo.')
tp += coluna('Perguntas', 'TrilhaOrdem', 'int64', oculta=True, formato='0')
tp += coluna('Perguntas', 'Reino', 'string', ordenar_por='ReinoOrdem')
tp += coluna('Perguntas', 'ReinoOrdem', 'int64', oculta=True, formato='0')
tp += coluna('Perguntas', 'Modalidade', 'string')
tp += coluna('Perguntas', 'Nivel', 'int64', oculta=True, formato='0')
tp += coluna('Perguntas', 'NivelNome', 'string', ordenar_por='Nivel', descricao='1. Básico a 4. Especialista (casos práticos).')
tp += coluna('Perguntas', 'Tipo', 'string')
tp += coluna('Perguntas', 'Enunciado', 'string')
tp += coluna('Perguntas', 'RespostaCorreta', 'string')
tp += coluna('Perguntas', 'Explicacao', 'string')
tp += f'{T}partition Perguntas = m\n{T*2}mode: import\n{T*2}source =\n' + tabela_m('Perguntas', [(c, t) for c, t in COLS_P], perguntas) + '\n\n'
tp += f'{T}annotation PBI_ResultType = Table\n\n'
escrever(SM / 'definition' / 'tables' / 'Perguntas.tmdl', tp)

COLS_A = [('AlternativaID', 'int64'), ('PerguntaID', 'int64'), ('Letra', 'string'), ('Texto', 'string'), ('Rotulo', 'string'), ('Correta', 'int64')]
ta = f'table Alternativas\n{T}lineageTag: {gid("Alternativas")}\n\n'
ta += coluna('Alternativas', 'AlternativaID', 'int64', oculta=True, formato='0')
ta += coluna('Alternativas', 'PerguntaID', 'int64', oculta=True, formato='0')
ta += coluna('Alternativas', 'Letra', 'string')
ta += coluna('Alternativas', 'Texto', 'string')
ta += coluna('Alternativas', 'Rotulo', 'string', ordenar_por='AlternativaID', descricao='Letra e texto da alternativa (use na segmentação de resposta).')
ta += coluna('Alternativas', 'Correta', 'int64', oculta=True, formato='0')
ta += f'{T}partition Alternativas = m\n{T*2}mode: import\n{T*2}source =\n' + tabela_m('Alternativas', COLS_A, alternativas) + '\n\n'
ta += f'{T}annotation PBI_ResultType = Table\n\n'
escrever(SM / 'definition' / 'tables' / 'Alternativas.tmdl', ta)

MEDIDAS = [
    ('Total Perguntas', 'COUNTROWS ( Perguntas )', '#,0', 'Banco', 'Perguntas no contexto atual de filtros.'),
    ('Perguntas no Banco', 'COUNTROWS ( ALL ( Perguntas ) )', '#,0', 'Banco', None),
    ('Perguntas Especialista', 'CALCULATE ( COUNTROWS ( Perguntas ), Perguntas[Nivel] = 4 )', '#,0', 'Banco', None),
    ('Reinos', 'DISTINCTCOUNT ( Perguntas[Reino] )', '#,0', 'Banco', None),
    ('Pergunta Escolhida', '''VAR qtd = COUNTROWS ( VALUES ( Perguntas[PerguntaID] ) )
RETURN
    IF (
        qtd = 1,
        SELECTEDVALUE ( Perguntas[Enunciado] ),
        "Escolha uma pergunta na lista ao lado (" & FORMAT ( qtd, "#,0" ) & " disponíveis com os filtros atuais)."
    )''', None, 'Jogo', 'Enunciado da pergunta escolhida ou orientação para escolher uma.'),
    ('Contexto da Pergunta', '''IF (
    HASONEVALUE ( Perguntas[PerguntaID] ),
    SELECTEDVALUE ( Perguntas[Reino] ) & "  ·  Nível " & SELECTEDVALUE ( Perguntas[NivelNome] ) & "  ·  " & SELECTEDVALUE ( Perguntas[Tipo] ),
    "Academia de Licitações com Gelisete"
)''', None, 'Jogo', None),
    ('Respondida', '''-- 1 quando há uma pergunta e exatamente uma alternativa dela escolhida
VAR temPergunta = HASONEVALUE ( Perguntas[PerguntaID] )
VAR escolheu = ISFILTERED ( Alternativas[Rotulo] )
VAR linhas = COUNTROWS ( Alternativas )
RETURN
    IF ( temPergunta && escolheu && linhas = 1, 1, 0 )''', '0', 'Jogo', 'Indica se a pessoa já escolheu uma alternativa da pergunta atual.'),
    ('Acertou', '''IF ( [Respondida] = 1, MAX ( Alternativas[Correta] ) )''', '0', 'Jogo', None),
    ('Resultado', '''SWITCH (
    TRUE (),
    NOT HASONEVALUE ( Perguntas[PerguntaID] ), " ",
    [Respondida] = 0, "Escolha uma alternativa abaixo",
    [Acertou] = 1, "✔  Correto!",
    "✖  Não foi dessa vez"
)''', None, 'Jogo', 'Mensagem de acerto ou erro.'),
    ('Cor Resultado', '''SWITCH ( TRUE (), [Respondida] = 0, "#5B6678", [Acertou] = 1, "#1E8E5A", "#C0392B" )''', None, 'Formatação', 'Cor usada na formatação condicional do resultado.'),
    ('Explicacao da Gelisete', '''VAR exp = SELECTEDVALUE ( Perguntas[Explicacao] )
VAR certa = SELECTEDVALUE ( Perguntas[RespostaCorreta] )
RETURN
    SWITCH (
        TRUE (),
        NOT HASONEVALUE ( Perguntas[PerguntaID] ), "Filtre por trilha, reino ou nível e escolha uma pergunta. Responda e veja a explicação da Gelisete aqui.",
        [Respondida] = 0, "A explicação da Gelisete aparece aqui depois que você responder.",
        [Acertou] = 1, "Gelisete: " & exp,
        "Resposta certa: " & certa & UNICHAR ( 10 ) & "Gelisete: " & exp
    )''', None, 'Jogo', None),
    ('Desafio da Vez', '''-- Sugere uma pergunta que muda a cada dia, dentro dos filtros atuais
VAR lista = VALUES ( Perguntas[Numero] )
VAR qtd = COUNTROWS ( lista )
VAR pos = MOD ( INT ( TODAY () ), MAX ( qtd, 1 ) ) + 1
VAR escolhido = MINX ( TOPN ( pos, lista, Perguntas[Numero], ASC ), Perguntas[Numero] )
RETURN
    IF ( qtd > 0, "Desafio do dia: pergunta nº " & FORMAT ( escolhido, "000" ) )''', None, 'Jogo', 'Sugestão diária de pergunta dentro do filtro.'),
]
tm = f'table _Medidas\n{T}lineageTag: {gid("_Medidas")}\n\n'
for nome, dax, fmt, pasta, desc in MEDIDAS:
    tm += medida(nome, dax, fmt, pasta, desc)
tm += coluna('_Medidas', 'Coluna', 'int64', oculta=True, formato='0')
tm += f'{T}partition _Medidas = m\n{T*2}mode: import\n{T*2}source =\n' + T * 4 + 'let\n' + T * 4 + '    Fonte = #table(type table [Coluna = Int64.Type], {})\n' + T * 4 + 'in\n' + T * 4 + '    Fonte\n\n'
tm += f'{T}annotation PBI_ResultType = Table\n\n'
escrever(SM / 'definition' / 'tables' / '_Medidas.tmdl', tm)

escrever(SM / 'definition' / 'relationships.tmdl',
         f'relationship {gid("rel-alt-perg")}\n\tfromColumn: Alternativas.PerguntaID\n\ttoColumn: Perguntas.PerguntaID\n\n')
ejson(SM / '.platform', {'$schema': 'https://developer.microsoft.com/json-schemas/fabric/gitIntegration/platformProperties/2.0.0/schema.json',
                         'metadata': {'type': 'SemanticModel', 'displayName': NOME}, 'config': {'version': '2.0', 'logicalId': gid('sm')}})

# ------------------------------------------------------------------ relatório (PBIR)
lit = lambda v: {'expr': {'Literal': {'Value': v}}}
txt = lambda s: lit("'" + s.replace("'", "''") + "'")
cor = lambda c: {'solid': {'color': txt(c)}}
num_ = lambda n: lit(f'{n}D')
bool_ = lambda b: lit('true' if b else 'false')
def campo(tabela, nome, medida_=False):
    k = 'Measure' if medida_ else 'Column'
    return {k: {'Expression': {'SourceRef': {'Entity': tabela}}, 'Property': nome}}
def proj(tabela, nome, medida_=False, rotulo=None):
    p = {'field': campo(tabela, nome, medida_), 'queryRef': f'{tabela}.{nome}', 'nativeQueryRef': nome}
    if rotulo: p['displayName'] = rotulo
    return p
def container(fundo='#FFFFFF', borda=True, titulo=None, raio=10, sombra=False):
    o = {'background': [{'properties': {'show': bool_(True), 'color': cor(fundo), 'transparency': num_(0)}}],
         'border': [{'properties': {'show': bool_(borda), 'color': cor(COR['linha']), 'radius': num_(raio)}}],
         'dropShadow': [{'properties': {'show': bool_(sombra)}}],
         'title': [{'properties': {'show': bool_(bool(titulo)), **({'text': txt(titulo), 'fontColor': cor(COR['suave']), 'fontSize': num_(10), 'bold': bool_(True)} if titulo else {})}}]}
    return o

VC = 'https://developer.microsoft.com/json-schemas/fabric/item/report/definition/visualContainer/1.4.0/schema.json'
paginas = []
def visual(pagina, chave, x, y, w, h, cfg, z=0):
    nome = hid(pagina + chave)
    ejson(RP / 'definition' / 'pages' / pagina / 'visuals' / nome / 'visual.json',
          {'$schema': VC, 'name': nome, 'position': {'x': x, 'y': y, 'z': z, 'width': w, 'height': h, 'tabOrder': z}, 'visual': cfg})

def caixa_texto(paragrafos, fundo='#FFFFFF', borda=False, raio=10):
    return {'visualType': 'textbox', 'objects': {'general': [{'properties': {'paragraphs': paragrafos}}]},
            'visualContainerObjects': container(fundo, borda, raio=raio), 'drillFilterOtherVisuals': True}
def par(*runs, alinhar=None):
    p = {'textRuns': list(runs)}
    if alinhar: p['horizontalTextAlignment'] = alinhar
    return p
def run(valor, tam=12, corx=COR['texto'], negrito=False, url=None, fonte='Segoe UI'):
    estilo = {'fontFamily': fonte, 'fontSize': f'{tam}pt', 'color': corx}
    if negrito: estilo['fontWeight'] = 'bold'
    r = {'value': valor, 'textStyle': estilo}
    if url: r['url'] = url
    return r

def cartao(tabela, medida_, tam=14, corx=COR['marinho'], cor_medida=None, titulo=None, fundo='#FFFFFF', rotulo_cat=False, fonte='Segoe UI'):
    cor_label = {'solid': {'color': {'expr': campo('_Medidas', cor_medida, True)}}} if cor_medida else cor(corx)
    return {'visualType': 'card', 'query': {'queryState': {'Values': {'projections': [proj(tabela, medida_, True)]}}},
            'objects': {'labels': [{'properties': {'color': cor_label, 'fontSize': num_(tam), 'fontFamily': txt(fonte)}}],
                        'categoryLabels': [{'properties': {'show': bool_(rotulo_cat), 'color': cor(COR['suave']), 'fontSize': num_(10)}}],
                        'wordWrap': [{'properties': {'show': bool_(True)}}]},
            'visualContainerObjects': container(fundo, True, titulo), 'drillFilterOtherVisuals': True}

def segmentacao(tabela, col, titulo, modo='Dropdown', unica=True, tam=11, rotulo=None):
    return {'visualType': 'slicer', 'query': {'queryState': {'Values': {'projections': [proj(tabela, col, rotulo=rotulo)]}}},
            'objects': {'data': [{'properties': {'mode': txt(modo)}}],
                        'selection': [{'properties': {'singleSelect': bool_(unica), 'strictSingleSelect': bool_(unica)}}],
                        'header': [{'properties': {'show': bool_(True), 'fontColor': cor(COR['marinho']), 'textSize': num_(10), 'text': txt(titulo)}}],
                        'items': [{'properties': {'fontColor': cor(COR['texto']), 'textSize': num_(tam)}}]},
            'visualContainerObjects': container('#FFFFFF', True), 'drillFilterOtherVisuals': True}

def pagina(chave, titulo):
    nome = hid('pagina-' + chave)
    ejson(RP / 'definition' / 'pages' / nome / 'page.json',
          {'$schema': 'https://developer.microsoft.com/json-schemas/fabric/item/report/definition/page/1.3.0/schema.json',
           'name': nome, 'displayName': titulo, 'displayOption': 'FitToPage', 'height': 720, 'width': 1280})
    paginas.append(nome); return nome

def cabecalho(pg, titulo, subtitulo):
    visual(pg, 'cab', 0, 0, 1280, 64, caixa_texto([
        par(run('GERÊNCIA DE LICITAÇÕES  ·  SENAC MATO GROSSO', 9, COR['laranja'], True)),
        par(run(titulo, 18, '#FFFFFF', True, fonte='Segoe UI Semibold'), run('   ' + subtitulo, 11, '#BBD3EC'))], fundo=COR['marinho'], raio=0), z=0)
    visual(pg, 'faixa', 0, 64, 1280, 4, caixa_texto([par(run(' ', 1, COR['laranja']))], fundo=COR['laranja'], raio=0), z=1)

# ---- página 1: Jogar
pg = pagina('jogar', 'Jogar')
cabecalho(pg, 'Academia de Licitações · Jogue no Power BI', 'Escolha a pergunta, responda e veja a explicação da Gelisete')
visual(pg, 'f-trilha', 16, 80, 300, 62, segmentacao('Perguntas', 'Trilha', 'Trilha', unica=False), z=2)
visual(pg, 'f-reino', 16, 148, 300, 62, segmentacao('Perguntas', 'Reino', 'Reino (modalidade)', unica=False), z=3)
visual(pg, 'f-nivel', 16, 216, 300, 62, segmentacao('Perguntas', 'NivelNome', 'Nível', unica=False, rotulo='Nível'), z=4)
visual(pg, 'f-perg', 16, 284, 300, 300, segmentacao('Perguntas', 'Pergunta', 'Pergunta (escolha uma)', modo='Basic', unica=True, tam=10), z=5)
visual(pg, 'desafio', 16, 590, 300, 40, cartao('_Medidas', 'Desafio da Vez', 11, COR['laranja2']), z=6)
visual(pg, 'gelisete', 16, 636, 72, 76, {'visualType': 'image', 'objects': {'general': [{'properties': {'imageUrl': {'expr': {'ResourcePackageItem': {
    'PackageName': 'RegisteredResources', 'PackageType': 1, 'ItemName': 'gelisete.png'}}}}}], 'imageScaling': [{'properties': {'imageScalingType': txt('Fit')}}]},
    'visualContainerObjects': container('#FFFFFF', False), 'drillFilterOtherVisuals': True}, z=7)
visual(pg, 'gelisete-fala', 94, 636, 222, 76, caixa_texto([par(run('Gelisete', 10, COR['laranja2'], True)),
    par(run('Cada pergunta tem uma única resposta certa. Leia com calma: no nível Especialista os casos são do dia a dia.', 9, COR['suave']))], borda=True), z=8)
visual(pg, 'contexto', 332, 80, 932, 44, cartao('_Medidas', 'Contexto da Pergunta', 11, COR['aco']), z=9)
visual(pg, 'enunciado', 332, 130, 932, 150, cartao('_Medidas', 'Pergunta Escolhida', 17, COR['marinho'], fonte='Segoe UI Semibold'), z=10)
visual(pg, 'respostas', 332, 286, 932, 196, segmentacao('Alternativas', 'Rotulo', 'Sua resposta (clique em uma alternativa)', modo='Basic', unica=True, tam=12, rotulo='Alternativas'), z=11)
visual(pg, 'resultado', 332, 488, 932, 58, cartao('_Medidas', 'Resultado', 18, cor_medida='Cor Resultado', fonte='Segoe UI Semibold'), z=12)
visual(pg, 'explicacao', 332, 552, 932, 160, cartao('_Medidas', 'Explicacao da Gelisete', 12, COR['texto'], fundo=COR['claro']), z=13)

# ---- página 2: Banco de questões
pg2 = pagina('banco', 'Banco de questões')
cabecalho(pg2, 'Banco de questões', 'Todas as perguntas com resposta e explicação, para estudo')
for i, (m, t) in enumerate([('Perguntas no Banco', 'Perguntas no banco'), ('Total Perguntas', 'Perguntas no filtro'),
                            ('Perguntas Especialista', 'Nível Especialista'), ('Reinos', 'Reinos (modalidades)')]):
    visual(pg2, f'kpi{i}', 16 + i * 236, 80, 228, 86, cartao('_Medidas', m, 26, COR['marinho'], titulo=t, fonte='Segoe UI Semibold'), z=2 + i)
visual(pg2, 'f2-trilha', 960, 80, 304, 40, segmentacao('Perguntas', 'Trilha', 'Trilha', unica=False), z=6)
visual(pg2, 'f2-nivel', 960, 126, 304, 40, segmentacao('Perguntas', 'NivelNome', 'Nível', unica=False, rotulo='Nível'), z=7)
visual(pg2, 'barras', 16, 176, 460, 536, {'visualType': 'barChart', 'query': {'queryState': {
    'Category': {'projections': [proj('Perguntas', 'Reino')]}, 'Y': {'projections': [proj('_Medidas', 'Total Perguntas', True)]},
    'Series': {'projections': [proj('Perguntas', 'NivelNome', rotulo='Nível')]}}},
    'objects': {'legend': [{'properties': {'show': bool_(True), 'position': txt('Top')}}],
                'labels': [{'properties': {'show': bool_(True)}}]},
    'visualContainerObjects': container('#FFFFFF', True, 'Perguntas por reino e nível'), 'drillFilterOtherVisuals': True}, z=8)
visual(pg2, 'tabela', 484, 176, 780, 536, {'visualType': 'tableEx', 'query': {'queryState': {'Values': {'projections': [
    proj('Perguntas', 'Reino'), proj('Perguntas', 'NivelNome', rotulo='Nível'), proj('Perguntas', 'Enunciado', rotulo='Pergunta'),
    proj('Perguntas', 'RespostaCorreta', rotulo='Resposta certa'), proj('Perguntas', 'Explicacao', rotulo='Explicação')]}}},
    'objects': {'columnHeaders': [{'properties': {'fontColor': cor(COR['marinho']), 'backColor': cor(COR['claro']), 'wordWrap': bool_(True)}}],
                'values': [{'properties': {'wordWrap': bool_(True), 'fontSize': num_(9)}}]},
    'visualContainerObjects': container('#FFFFFF', True, 'Perguntas, respostas e explicações'), 'drillFilterOtherVisuals': True}, z=9)

# ---- página 3: Jogo completo
pg3 = pagina('completo', 'Jogo completo')
cabecalho(pg3, 'Jogo completo com a Gelisete', 'Trilhas, fases, Especialista, revisão espaçada, ranking e disputa ao vivo')
visual(pg3, 'instr', 16, 84, 1248, 620, caixa_texto([
    par(run('Como jogar o jogo completo a partir do Power BI', 16, COR['marinho'], True, fonte='Segoe UI Semibold')),
    par(run(' ', 6)),
    par(run('1. Publique o arquivo ', 12), run('jogo-licitacoes.html', 12, COR['laranja2'], True), run(' (ou o servidor do jogo) em um endereço HTTPS da intranet, do SharePoint ou do site.', 12)),
    par(run('2. Link direto: troque o endereço abaixo pelo endereço publicado (clique no texto, depois em Inserir link).', 12)),
    par(run('   Abrir o jogo: https://SEU-ENDERECO/jogo-licitacoes.html', 13, COR['azul'], True, url='https://SEU-ENDERECO/jogo-licitacoes.html')),
    par(run('3. Jogo dentro do Power BI (serviço): no painel (dashboard) do workspace, use Editar > Adicionar um bloco > Conteúdo da Web e cole:', 12)),
    par(run('   <iframe src="https://SEU-ENDERECO/jogo-licitacoes.html" width="100%" height="100%" style="border:0" allow="autoplay; fullscreen"></iframe>', 11, COR['aco'])),
    par(run('   O bloco de Conteúdo da Web roda o jogo completo. Visuais de HTML dentro de relatórios não executam scripts, por isso o jogo completo vai no painel.', 11, COR['suave'])),
    par(run('4. A página "Jogar" deste relatório funciona sem nada disso: é o modo de estudo com as mesmas perguntas, nativo do Power BI.', 12)),
    par(run(' ', 6)),
    par(run('Para atualizar as perguntas: edite public/questions.js no repositório do jogo e rode powerbi/gerar_pbip.py.', 11, COR['suave']))], borda=True), z=2)

ejson(RP / 'definition' / 'pages' / 'pages.json', {'$schema': 'https://developer.microsoft.com/json-schemas/fabric/item/report/definition/pagesMetadata/1.0.0/schema.json',
                                                   'pageOrder': paginas, 'activePageName': paginas[0]})
ejson(RP / 'definition' / 'version.json', {'$schema': 'https://developer.microsoft.com/json-schemas/fabric/item/report/definition/versionMetadata/1.0.0/schema.json', 'version': '2.0.0'})
TEMA = 'SenacMT_Licitacoes.json'
ejson(RP / 'definition' / 'report.json', {
    '$schema': 'https://developer.microsoft.com/json-schemas/fabric/item/report/definition/report/1.2.0/schema.json',
    'themeCollection': {'customTheme': {'name': TEMA, 'reportVersionAtImport': '5.61', 'type': 'RegisteredResources'}},
    'layoutOptimization': 'None',
    'resourcePackages': [{'name': 'RegisteredResources', 'type': 'RegisteredResources', 'items': [
        {'name': TEMA, 'path': TEMA, 'type': 'CustomTheme'}, {'name': 'gelisete.png', 'path': 'gelisete.png', 'type': 'Image'}]}],
    'settings': {'useStylableVisualContainerHeader': True, 'exportDataMode': 'AllowSummarized', 'defaultDrillFilterOtherVisuals': True}})

tema = {
    'name': 'Senac MT · Licitações e Contratos',
    'dataColors': [COR['azul'], COR['laranja'], COR['aco'], COR['marinho'], COR['laranja2'], '#8FB3D9', COR['suave'], '#C9DDF2'],
    'background': '#FFFFFF', 'foreground': COR['texto'], 'tableAccent': COR['laranja'],
    'good': COR['certo'], 'neutral': COR['suave'], 'bad': COR['errado'], 'maximum': COR['azul'], 'center': '#8FB3D9', 'minimum': COR['claro'],
    'textClasses': {
        'title': {'fontFace': 'Segoe UI Semibold', 'fontSize': 11, 'color': COR['marinho']},
        'header': {'fontFace': 'Segoe UI Semibold', 'fontSize': 12, 'color': COR['marinho']},
        'label': {'fontFace': 'Segoe UI', 'fontSize': 10, 'color': COR['texto']},
        'callout': {'fontFace': 'Segoe UI Semibold', 'fontSize': 26, 'color': COR['marinho']}},
    'visualStyles': {
        '*': {'*': {
            'background': [{'show': True, 'color': {'solid': {'color': '#FFFFFF'}}, 'transparency': 0}],
            'border': [{'show': True, 'color': {'solid': {'color': COR['linha']}}, 'radius': 10}],
            'dropShadow': [{'show': False}],
            'title': [{'fontColor': {'solid': {'color': COR['suave']}}, 'fontSize': 10, 'bold': True}]}},
        'page': {'*': {'background': [{'color': {'solid': {'color': COR['fundo']}}, 'transparency': 0}],
                       'outspace': [{'color': {'solid': {'color': COR['fundo']}}, 'transparency': 0}]}},
        'slicer': {'*': {'items': [{'fontColor': {'solid': {'color': COR['texto']}}}],
                         'header': [{'fontColor': {'solid': {'color': COR['marinho']}}}]}},
        'tableEx': {'*': {'columnHeaders': [{'backColor': {'solid': {'color': COR['claro']}}, 'fontColor': {'solid': {'color': COR['marinho']}}}]}}}}
ejson(RP / 'StaticResources' / 'RegisteredResources' / TEMA, tema)
from PIL import Image
im = Image.open(PUB / 'img' / 'gelisete-sorriso.webp').convert('RGB'); im.thumbnail((240, 240))
buf = io.BytesIO(); im.save(buf, 'PNG', optimize=True)
(RP / 'StaticResources' / 'RegisteredResources' / 'gelisete.png').write_bytes(buf.getvalue())

ejson(RP / 'definition.pbir', {'$schema': 'https://developer.microsoft.com/json-schemas/fabric/item/report/definitionProperties/2.0.0/schema.json',
                               'version': '4.0', 'datasetReference': {'byPath': {'path': f'../{NOME}.SemanticModel'}}})
ejson(RP / '.platform', {'$schema': 'https://developer.microsoft.com/json-schemas/fabric/gitIntegration/platformProperties/2.0.0/schema.json',
                         'metadata': {'type': 'Report', 'displayName': NOME}, 'config': {'version': '2.0', 'logicalId': gid('rp')}})
ejson(AQUI / f'{NOME}.pbip', {'$schema': 'https://developer.microsoft.com/json-schemas/fabric/pbip/pbipProperties/1.0.0/schema.json',
                              'version': '1.0', 'artifacts': [{'report': {'path': f'{NOME}.Report'}}], 'settings': {'enableAutoRecovery': True}})
escrever(AQUI / '.gitignore', '**/.pbi/localSettings.json\n**/.pbi/cache.abf\n')

zp = AQUI / f'{NOME}-PowerBI.zip'
with zipfile.ZipFile(zp, 'w', zipfile.ZIP_DEFLATED) as z:
    for f in sorted([AQUI / f'{NOME}.pbip', *SM.rglob('*'), *RP.rglob('*')]):
        if f.is_file(): z.write(f, f.relative_to(AQUI).as_posix())
print(f'ok: {len(perguntas)} perguntas, {len(alternativas)} alternativas, {len(paginas)} páginas -> {zp.name}')
