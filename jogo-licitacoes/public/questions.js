/*
 * Banco de desafios — "Academia de Licitações com Gelisete"
 * Tema: Licitações e Contratos no Senac — Resolução Senac nº 1.270/2024
 *
 * COMO EDITAR
 *  - Cada reino corresponde a uma modalidade/tema do Regulamento.
 *  - Cada questão tem: dif (1, 2 ou 3 = fase), tipo ('mc' múltipla escolha,
 *    'vf' verdadeiro/falso, 'ordem' colocar etapas em ordem), q (enunciado),
 *    op (opções), r (resposta) e exp (explicação dada pela Gelisete).
 *  - Em 'mc', r = índice da opção correta (começa em 0).
 *  - Em 'vf', r = true ou false.
 *  - Em 'ordem', op já deve estar na ORDEM CORRETA (o jogo embaralha).
 *
 * IMPORTANTE: valores monetários do Regulamento são revistos periodicamente.
 * Por isso o jogo evita cobrar valores-limite exatos. Antes de usar o jogo em
 * treinamentos oficiais, peça à equipe de licitações/jurídico do seu
 * Departamento Regional para validar o conteúdo com o texto vigente.
 */
window.REINOS = [
  {
    id: 'principios',
    nome: 'Vale dos Princípios',
    modalidade: 'Fundamentos',
    icone: '📜',
    cor: '#004A8D',
    intro: 'Toda grande jornada começa pelos fundamentos. Aqui você aprende por que o Senac licita, quais regras seguir e quais princípios guiam cada escolha.',
    questoes: [
      { dif: 1, tipo: 'mc', q: 'Qual norma traz o Regulamento de Licitações e Contratos do Senac atualmente em vigor?', op: ['Lei nº 14.133/2021', 'Resolução Senac nº 1.270/2024', 'Lei nº 8.666/1993', 'Decreto nº 10.024/2019'], r: 1, exp: 'O Senac, como entidade do Sistema S, segue regulamento próprio. O atual é a Resolução Senac nº 1.270/2024, aprovada junto com a Resolução Sesc nº 1.593/2024.' },
      { dif: 1, tipo: 'vf', q: 'Por ser entidade do Sistema S, o Senac não está obrigado a seguir os procedimentos da Lei nº 14.133/2021, mas deve observar seu regulamento próprio e os princípios da Administração Pública.', r: true, exp: 'Exato! Os serviços sociais autônomos têm regulamentos próprios de licitação, sempre respeitando princípios como legalidade, impessoalidade, moralidade, publicidade e isonomia.' },
      { dif: 1, tipo: 'mc', q: 'A Resolução Senac nº 1.270/2024 substituiu qual regulamento anterior?', op: ['Resolução Senac nº 958/2012', 'Resolução Senac nº 1.000/2015', 'Portaria MEC nº 958/2012', 'Lei nº 10.520/2002'], r: 0, exp: 'Antes da 1.270/2024, as licitações do Senac seguiam a Resolução nº 958/2012 e suas alterações.' },
      { dif: 1, tipo: 'mc', q: 'Qual das opções NÃO é um princípio que orienta as licitações do Senac?', op: ['Isonomia (igualdade)', 'Julgamento objetivo', 'Preferência pessoal do gestor', 'Vinculação ao instrumento convocatório'], r: 2, exp: 'Preferência pessoal fere a impessoalidade! A escolha deve ser objetiva, com base nos critérios definidos no edital.' },
      { dif: 1, tipo: 'vf', q: 'O princípio da publicidade exige que os atos da licitação sejam divulgados, permitindo o controle por qualquer interessado.', r: true, exp: 'Correto. Transparência é essencial: editais, resultados e atos relevantes devem ser públicos.' },
      { dif: 2, tipo: 'mc', q: 'O princípio da "vinculação ao instrumento convocatório" significa que:', op: ['O Senac pode mudar as regras após abrir as propostas', 'Senac e licitantes ficam presos às regras do edital', 'O licitante escolhe qual regra quer cumprir', 'O edital serve apenas de referência'], r: 1, exp: 'O edital é a "lei interna" da licitação: obriga o Senac e os licitantes. Mudanças exigem nova divulgação.' },
      { dif: 2, tipo: 'mc', q: 'Dividir uma compra em várias pequenas para fugir da modalidade adequada ou para enquadrar em dispensa por valor é chamado de:', op: ['Planejamento', 'Fracionamento indevido', 'Registro de preços', 'Parcelamento técnico'], r: 1, exp: 'Fracionamento indevido é vedado. O planejamento deve considerar o total da necessidade do exercício para definir a modalidade correta.' },
      { dif: 2, tipo: 'vf', q: 'Os valores-limite previstos no Regulamento são fixos e nunca podem ser atualizados.', r: false, exp: 'Falso. O Regulamento prevê revisão periódica dos valores monetários. Por isso, consulte sempre a tabela vigente!' },
      { dif: 2, tipo: 'mc', q: 'Julgamento objetivo significa que a escolha do vencedor deve se basear em:', op: ['Critérios previamente definidos no edital', 'Simpatia pela empresa', 'Indicação de um diretor', 'Tempo de mercado da empresa, sempre'], r: 0, exp: 'O critério de julgamento (ex.: menor preço, técnica e preço) é definido antes, no edital, e aplicado igualmente a todos.' },
      { dif: 3, tipo: 'ordem', q: 'Coloque em ordem as etapas gerais de uma contratação:', op: ['Identificação da necessidade e planejamento', 'Elaboração do termo de referência/projeto e pesquisa de preços', 'Publicação do edital', 'Julgamento e habilitação', 'Homologação e adjudicação', 'Assinatura e gestão do contrato'], exp: 'Planejar bem é metade da vitória: necessidade → especificação e preços → edital → julgamento → homologação → contrato.' },
      { dif: 3, tipo: 'mc', q: 'Qual a melhor descrição de "isonomia" na licitação?', op: ['Tratar todos os licitantes de forma igual, sem favorecimentos', 'Dar vantagem a empresas locais sempre', 'Permitir que apenas grandes empresas participem', 'Escolher quem já contratou antes'], r: 0, exp: 'Isonomia é tratar igualmente os licitantes em situações iguais, assegurando competição justa.' },
      { dif: 3, tipo: 'vf', q: 'Uma pesquisa de preços bem feita ajuda a definir o valor estimado, a modalidade adequada e a identificar propostas inexequíveis ou com sobrepreço.', r: true, exp: 'Exato. A pesquisa de preços é a base da estimativa e da análise de aceitabilidade das propostas.' }
    ]
  },
  {
    id: 'pregao',
    nome: 'Torre do Pregão',
    modalidade: 'Pregão',
    icone: '🔨',
    cor: '#F7941D',
    intro: 'O Pregão é a modalidade mais usada no dia a dia do Senac. Aqui reinam os lances, a disputa e a agilidade!',
    questoes: [
      { dif: 1, tipo: 'mc', q: 'O pregão é a modalidade indicada para a aquisição de:', op: ['Bens e serviços comuns', 'Obras de grande complexidade exclusivamente', 'Trabalhos artísticos com prêmio', 'Venda de bens inservíveis'], r: 0, exp: 'Pregão é para bens e serviços comuns: aqueles cujos padrões de desempenho e qualidade podem ser objetivamente definidos no edital por especificações usuais de mercado.' },
      { dif: 1, tipo: 'mc', q: 'Quem conduz a sessão do pregão?', op: ['O pregoeiro, com apoio da equipe', 'O licitante mais antigo', 'O auditor externo', 'Qualquer empregado presente'], r: 0, exp: 'O pregoeiro conduz o certame: recebe propostas, conduz os lances, negocia, analisa a aceitabilidade e a habilitação.' },
      { dif: 1, tipo: 'vf', q: 'No pregão, após as propostas iniciais, os licitantes podem oferecer lances sucessivos para reduzir o preço.', r: true, exp: 'Sim! A fase de lances é o coração do pregão e gera economia.' },
      { dif: 1, tipo: 'mc', q: 'Qual forma de pregão é a mais utilizada atualmente pelos Departamentos Regionais do Senac?', op: ['Pregão eletrônico', 'Pregão por carta', 'Pregão por telefone', 'Pregão verbal sem registro'], r: 0, exp: 'O pregão eletrônico amplia a competitividade e a transparência, e é a forma predominante nos editais do Senac.' },
      { dif: 1, tipo: 'mc', q: 'Qual é o critério de julgamento típico do pregão?', op: ['Menor preço (ou maior desconto)', 'Melhor técnica', 'Maior lance', 'Sorteio'], r: 0, exp: 'Como os objetos são comuns, o pregão julga pelo menor preço ou maior desconto, respeitadas as especificações do edital.' },
      { dif: 2, tipo: 'vf', q: 'No pregão, a análise da habilitação é feita, em regra, apenas do licitante classificado em primeiro lugar após a fase de lances.', r: true, exp: 'Correto. A "inversão de fases" torna o pregão mais ágil: julga-se primeiro o preço e depois se verifica a habilitação do melhor colocado.' },
      { dif: 2, tipo: 'mc', q: 'Após a fase de lances, o pregoeiro pode:', op: ['Negociar diretamente com o melhor classificado para obter preço melhor', 'Aumentar o valor da proposta vencedora', 'Desclassificar todos sem motivo', 'Trocar as especificações do objeto'], r: 0, exp: 'A negociação com o primeiro colocado busca um preço ainda mais vantajoso, sem alterar as condições do edital.' },
      { dif: 2, tipo: 'mc', q: 'Se o primeiro colocado for inabilitado, o pregoeiro deve:', op: ['Cancelar o pregão imediatamente', 'Convocar o próximo classificado, na ordem', 'Contratar o inabilitado mesmo assim', 'Fazer um sorteio'], r: 1, exp: 'Segue-se a ordem de classificação: analisa-se a proposta e a habilitação do próximo colocado, podendo negociar com ele.' },
      { dif: 2, tipo: 'mc', q: 'Em editais de pregão do Senac, qual é o prazo usual para apresentar as razões de recurso após a manifestação de intenção?', op: ['2 dias úteis', '30 dias corridos', '6 meses', 'Não há recurso no pregão'], r: 0, exp: 'Os editais com base na Resolução 1.270/2024 costumam prever 2 dias úteis para as razões e igual prazo para contrarrazões. Confira sempre o edital!' },
      { dif: 3, tipo: 'ordem', q: 'Ordene as etapas de uma sessão de pregão eletrônico:', op: ['Abertura e análise inicial das propostas', 'Fase de lances', 'Negociação com o melhor classificado', 'Aceitação da proposta e análise da habilitação', 'Manifestação de intenção de recurso', 'Adjudicação e homologação'], exp: 'Propostas → lances → negociação → aceitação/habilitação → recursos → adjudicação e homologação.' },
      { dif: 3, tipo: 'vf', q: 'Uma proposta com preço manifestamente inexequível pode ser desclassificada, desde que se dê ao licitante oportunidade de demonstrar a exequibilidade.', r: true, exp: 'Correto. Antes de desclassificar por inexequibilidade, é boa prática (e garante o contraditório) permitir que o licitante comprove que consegue cumprir.' },
      { dif: 3, tipo: 'mc', q: 'Uma unidade quer comprar notebooks com configuração padrão de mercado. A modalidade mais adequada é:', op: ['Pregão', 'Concurso', 'Leilão', 'Diálogo competitivo'], r: 0, exp: 'Notebooks com especificação usual de mercado são bens comuns: pregão (de preferência eletrônico).' },
      { dif: 3, tipo: 'mc', q: 'Qual atitude do pregoeiro fere a isonomia?', op: ['Aplicar o mesmo prazo de diligência a todos', 'Aceitar documento fora do prazo apenas de uma empresa amiga', 'Registrar todos os atos em ata', 'Negociar com o primeiro colocado'], r: 1, exp: 'Tratamento diferenciado sem previsão no edital fere isonomia e vinculação ao instrumento convocatório.' }
    ]
  },
  {
    id: 'concorrencia',
    nome: 'Cidadela da Concorrência',
    modalidade: 'Concorrência',
    icone: '🏰',
    cor: '#0072BC',
    intro: 'A Concorrência é a modalidade mais ampla: aberta a quaisquer interessados e usada para contratações de maior vulto ou complexidade.',
    questoes: [
      { dif: 1, tipo: 'mc', q: 'A concorrência caracteriza-se por:', op: ['Ser aberta a quaisquer interessados que comprovem os requisitos do edital', 'Ser restrita a três convidados', 'Destinar-se apenas à venda de bens', 'Não exigir edital'], r: 0, exp: 'Na concorrência, qualquer interessado que atenda às exigências do edital pode participar: é a modalidade de maior amplitude.' },
      { dif: 1, tipo: 'vf', q: 'A concorrência pode ser utilizada para contratações de qualquer valor.', r: true, exp: 'Sim. Por ser a modalidade mais ampla, a concorrência cabe em qualquer valor, sendo obrigatória acima dos limites das modalidades mais simples.' },
      { dif: 1, tipo: 'mc', q: 'Em uma grande obra de engenharia para uma nova unidade do Senac, a modalidade normalmente aplicável é:', op: ['Concorrência', 'Leilão', 'Concurso', 'Credenciamento'], r: 0, exp: 'Obras e serviços de engenharia de maior vulto costumam seguir a concorrência (ou o diálogo competitivo, em casos de soluções inovadoras).' },
      { dif: 1, tipo: 'mc', q: 'Qual critério de julgamento é adequado quando a qualidade técnica é decisiva, como em serviços intelectuais?', op: ['Técnica e preço', 'Maior lance', 'Sorteio', 'Ordem de chegada'], r: 0, exp: 'Técnica e preço (ou melhor técnica) valoriza a qualidade quando ela é determinante para o resultado.' },
      { dif: 2, tipo: 'mc', q: 'O que é habilitação?', op: ['Verificação de que o licitante tem condições jurídicas, fiscais, técnicas e econômicas de cumprir o contrato', 'A escolha do menor preço', 'A assinatura do contrato', 'O pagamento da nota fiscal'], r: 0, exp: 'Habilitação comprova que o licitante tem capacidade para executar o objeto: habilitação jurídica, regularidade fiscal, qualificação técnica e econômico-financeira.' },
      { dif: 2, tipo: 'vf', q: 'O edital pode exigir documentos de habilitação desnecessários ou desproporcionais ao objeto, para filtrar empresas.', r: false, exp: 'Falso! Exigências excessivas restringem a competição. Devem ser pertinentes e proporcionais ao objeto.' },
      { dif: 2, tipo: 'mc', q: 'Qual documento comprova a qualificação técnica de uma empresa?', op: ['Atestado de capacidade técnica', 'Certidão de casamento do sócio', 'Foto da fachada', 'Cartão de visita'], r: 0, exp: 'Atestados de capacidade técnica demonstram que a empresa já executou objeto semelhante.' },
      { dif: 2, tipo: 'mc', q: 'A homologação é o ato que:', op: ['Confirma a regularidade do procedimento pela autoridade competente', 'Abre as propostas', 'Recebe as impugnações', 'Define o objeto'], r: 0, exp: 'A autoridade competente homologa o resultado após verificar a legalidade de todo o procedimento.' },
      { dif: 3, tipo: 'vf', q: 'Qualquer interessado pode impugnar o edital dentro do prazo previsto, quando entender que há irregularidade.', r: true, exp: 'Correto. A impugnação é instrumento de controle e permite corrigir falhas antes da disputa.' },
      { dif: 3, tipo: 'mc', q: 'Se uma alteração no edital afetar a formulação das propostas, o Senac deve:', op: ['Divulgar a alteração e reabrir o prazo', 'Manter a data e não avisar ninguém', 'Avisar só quem já comprou o edital', 'Ignorar a alteração'], r: 0, exp: 'Alterações que impactam as propostas exigem nova divulgação e reabertura do prazo, em respeito à publicidade e à isonomia.' },
      { dif: 3, tipo: 'mc', q: 'Uma licitação em que nenhum interessado aparece é chamada de:', op: ['Deserta', 'Fracassada', 'Revogada', 'Anulada'], r: 0, exp: 'Deserta = ninguém compareceu. Fracassada = houve participantes, mas todos foram inabilitados ou desclassificados.' },
      { dif: 3, tipo: 'mc', q: 'A diferença entre revogação e anulação é que:', op: ['Revogação decorre de interesse/conveniência; anulação decorre de ilegalidade', 'São a mesma coisa', 'Anulação é por conveniência; revogação por ilegalidade', 'Nenhuma das duas existe no Senac'], r: 0, exp: 'Revoga-se por razões de conveniência e oportunidade (fato superveniente); anula-se por vício de legalidade.' }
    ]
  },
  {
    id: 'concurso',
    nome: 'Ateliê do Concurso',
    modalidade: 'Concurso',
    icone: '🎨',
    cor: '#C2185B',
    intro: 'No Concurso, a criatividade é a magia! É a modalidade para escolher trabalhos técnicos, científicos ou artísticos.',
    questoes: [
      { dif: 1, tipo: 'mc', q: 'O concurso é a modalidade destinada a:', op: ['Escolha de trabalho técnico, científico ou artístico, mediante prêmio ou remuneração', 'Compra de papel A4', 'Venda de veículos usados', 'Contratação de limpeza'], r: 0, exp: 'Concurso seleciona trabalhos técnicos, científicos ou artísticos, com prêmio ou remuneração ao vencedor.' },
      { dif: 1, tipo: 'mc', q: 'Qual situação combina com o concurso?', op: ['Escolher o projeto arquitetônico de um novo centro de educação profissional', 'Comprar cadeiras escolares', 'Vender móveis inservíveis', 'Contratar vigilância'], r: 0, exp: 'Projetos arquitetônicos, logomarcas e trabalhos criativos são exemplos clássicos de concurso.' },
      { dif: 1, tipo: 'vf', q: 'No concurso, as regras, o prêmio e os critérios de avaliação devem constar do edital/regulamento do concurso.', r: true, exp: 'Sim! Os critérios devem ser conhecidos previamente por todos os participantes.' },
      { dif: 2, tipo: 'mc', q: 'Quem normalmente julga os trabalhos de um concurso?', op: ['Comissão especial com membros de reconhecida qualificação na área', 'O próprio participante', 'Votação aberta sem critério', 'O fornecedor mais barato'], r: 0, exp: 'Uma comissão qualificada avalia os trabalhos com base nos critérios do edital.' },
      { dif: 2, tipo: 'vf', q: 'No concurso, o critério de julgamento principal é o menor preço.', r: false, exp: 'Falso. No concurso o que se avalia é a qualidade do trabalho técnico, científico ou artístico; o prêmio já é previamente fixado.' },
      { dif: 2, tipo: 'mc', q: 'Em um concurso de projeto, é comum o edital prever que:', op: ['O vencedor ceda ao Senac os direitos patrimoniais sobre o trabalho premiado', 'O Senac pague a todos os participantes o mesmo valor', 'Não haja divulgação do resultado', 'O projeto vencedor seja escolhido por sorteio'], r: 0, exp: 'A cessão de direitos permite ao Senac utilizar o trabalho premiado conforme previsto no edital.' },
      { dif: 3, tipo: 'mc', q: 'Uma regional quer escolher o melhor vídeo institucional produzido por estudantes, com premiação. Modalidade?', op: ['Concurso', 'Pregão', 'Leilão', 'Concorrência por menor preço'], r: 0, exp: 'Trabalho artístico com premiação = concurso.' },
      { dif: 3, tipo: 'vf', q: 'O prêmio ou a remuneração do concurso pode ser definido depois de conhecidos os trabalhos.', r: false, exp: 'Falso. O prêmio/remuneração deve ser fixado previamente no edital, garantindo isonomia e transparência.' },
      { dif: 3, tipo: 'ordem', q: 'Ordene as etapas de um concurso:', op: ['Publicação do edital com regras e prêmio', 'Inscrição e entrega dos trabalhos', 'Avaliação pela comissão julgadora', 'Divulgação do resultado e prazo de recurso', 'Homologação e pagamento do prêmio'], exp: 'Edital → inscrições → julgamento → resultado e recursos → homologação e premiação.' }
    ]
  },
  {
    id: 'leilao',
    nome: 'Salão do Leilão',
    modalidade: 'Leilão',
    icone: '⚖️',
    cor: '#E35205',
    intro: 'No Leilão o jogo se inverte: o Senac é quem vende! Use esta modalidade para alienar bens.',
    questoes: [
      { dif: 1, tipo: 'mc', q: 'O leilão é a modalidade utilizada para:', op: ['Alienação (venda) de bens', 'Compra de serviços comuns', 'Escolha de trabalho artístico', 'Contratação de obras'], r: 0, exp: 'Leilão serve para vender bens (por exemplo, móveis, equipamentos ou veículos inservíveis, ou imóveis).' },
      { dif: 1, tipo: 'mc', q: 'Qual é o critério de julgamento do leilão?', op: ['Maior lance', 'Menor preço', 'Técnica e preço', 'Melhor técnica'], r: 0, exp: 'Vence quem oferecer o maior lance, igual ou superior ao valor de avaliação.' },
      { dif: 1, tipo: 'vf', q: 'Antes do leilão, os bens devem ser avaliados para definir o valor mínimo.', r: true, exp: 'A avaliação prévia protege o patrimônio do Senac e evita vendas abaixo do valor justo.' },
      { dif: 2, tipo: 'mc', q: 'Uma unidade do Senac tem 15 computadores obsoletos que não servem mais. O caminho correto para vendê-los é:', op: ['Leilão, após avaliação e declaração de inservibilidade', 'Doação ao primeiro que pedir sem registro', 'Pregão de compra', 'Concurso artístico'], r: 0, exp: 'Bens inservíveis devem ser avaliados e, havendo interesse em vender, alienados por leilão (observadas as normas internas de patrimônio).' },
      { dif: 2, tipo: 'vf', q: 'No leilão, um lance inferior ao valor de avaliação deve ser aceito se for o único.', r: false, exp: 'Falso. Os lances devem ser iguais ou superiores ao valor mínimo de avaliação fixado no edital.' },
      { dif: 2, tipo: 'mc', q: 'Quem conduz o leilão?', op: ['Leiloeiro (oficial ou empregado designado)', 'O comprador', 'O fornecedor do bem', 'Ninguém, é automático'], r: 0, exp: 'O leilão é conduzido por leiloeiro oficial ou por empregado designado, conforme o edital.' },
      { dif: 3, tipo: 'vf', q: 'O edital do leilão deve descrever os bens, informar onde podem ser vistoriados e as condições de pagamento e retirada.', r: true, exp: 'A descrição clara e a possibilidade de vistoria evitam conflitos e dão transparência.' },
      { dif: 3, tipo: 'mc', q: 'Se o arrematante não paga o valor no prazo, o que é usual?', op: ['Perda do direito ao bem e aplicação das penalidades do edital', 'Entrega do bem mesmo assim', 'Redução automática do preço', 'Prorrogação infinita'], r: 0, exp: 'O edital prevê consequências: perda do direito, eventual perda de sinal e sanções.' },
      { dif: 3, tipo: 'ordem', q: 'Ordene as etapas de um leilão:', op: ['Declaração de inservibilidade/desinteresse no bem', 'Avaliação do bem', 'Publicação do edital', 'Sessão de lances', 'Pagamento e retirada do bem'], exp: 'Inservibilidade → avaliação → edital → lances → pagamento e retirada.' }
    ]
  },
  {
    id: 'dialogo',
    nome: 'Labirinto do Diálogo Competitivo',
    modalidade: 'Diálogo Competitivo',
    icone: '💬',
    cor: '#00A3A1',
    intro: 'Uma das novidades do Regulamento de 2024! O Diálogo Competitivo serve para quando o Senac sabe o problema, mas ainda não conhece a melhor solução.',
    questoes: [
      { dif: 1, tipo: 'vf', q: 'O diálogo competitivo é uma modalidade prevista no Regulamento de Licitações do Senac (Resolução nº 1.270/2024).', r: true, exp: 'Sim! O diálogo competitivo foi incorporado no novo Regulamento e vem sendo detalhado em normas regionais.' },
      { dif: 1, tipo: 'mc', q: 'O diálogo competitivo é indicado para:', op: ['Obras, serviços de engenharia e soluções tecnológicas ou inovadoras', 'Compra de material de escritório', 'Venda de bens inservíveis', 'Premiação de trabalhos artísticos'], r: 0, exp: 'É a modalidade para objetos complexos/inovadores, em que o Senac precisa dialogar com o mercado para chegar à melhor solução.' },
      { dif: 1, tipo: 'mc', q: 'Com quem o Senac dialoga no diálogo competitivo?', op: ['Com licitantes previamente selecionados', 'Com qualquer pessoa, sem registro', 'Apenas com o atual fornecedor', 'Com ninguém'], r: 0, exp: 'Os diálogos ocorrem com licitantes previamente selecionados por critérios objetivos.' },
      { dif: 2, tipo: 'mc', q: 'Qual situação melhor justifica o diálogo competitivo?', op: ['Desenvolver uma plataforma inovadora de ensino adaptativo, sem solução pronta no mercado', 'Comprar 500 resmas de papel', 'Vender um carro antigo', 'Contratar serviço de cópias comum'], r: 0, exp: 'Quando a solução precisa ser construída/definida junto com o mercado, o diálogo competitivo é o caminho.' },
      { dif: 2, tipo: 'vf', q: 'Durante a fase de diálogo, o Senac pode revelar a outros licitantes as soluções e informações sigilosas propostas por um concorrente.', r: false, exp: 'Falso! As informações e soluções de cada participante devem ser preservadas, sob pena de quebra de isonomia e sigilo.' },
      { dif: 2, tipo: 'mc', q: 'Após encerrar o diálogo e definir a solução, o que acontece?', op: ['Os licitantes apresentam propostas finais com base na solução definida', 'O Senac contrata diretamente sem propostas', 'O processo vira leilão', 'O vencedor é sorteado'], r: 0, exp: 'Encerrada a fase de diálogo, abre-se a fase competitiva, com propostas finais e julgamento objetivo.' },
      { dif: 3, tipo: 'ordem', q: 'Ordene as fases do diálogo competitivo:', op: ['Divulgação do edital com a necessidade e critérios de pré-seleção', 'Pré-seleção dos licitantes', 'Fase de diálogo para identificar a solução', 'Apresentação das propostas finais', 'Julgamento e contratação'], exp: 'Necessidade → pré-seleção → diálogos → propostas finais → julgamento.' },
      { dif: 3, tipo: 'vf', q: 'As reuniões da fase de diálogo devem ser registradas (atas/gravações) para garantir transparência e controle.', r: true, exp: 'Registrar os diálogos garante rastreabilidade e permite o controle posterior.' },
      { dif: 3, tipo: 'mc', q: 'Por que o diálogo competitivo NÃO é adequado para compras simples?', op: ['Porque é um procedimento complexo e mais longo, pensado para soluções que o Senac ainda não sabe definir', 'Porque é proibido comprar no Senac', 'Porque só serve para leilões', 'Porque não tem competição'], r: 0, exp: 'Para objetos simples e bem definidos, o pregão é mais ágil e eficiente.' }
    ]
  },
  {
    id: 'direta',
    nome: 'Floresta da Contratação Direta',
    modalidade: 'Dispensa e Inexigibilidade',
    icone: '🌲',
    cor: '#2E8B57',
    intro: 'Cuidado, aventureiro: nesta floresta não há licitação, mas há muitas armadilhas! Dispensa e inexigibilidade exigem justificativa sólida.',
    questoes: [
      { dif: 1, tipo: 'mc', q: 'Qual a diferença básica entre dispensa e inexigibilidade?', op: ['Na dispensa a competição é possível, mas o Regulamento autoriza não licitar; na inexigibilidade a competição é inviável', 'São sinônimos', 'Na dispensa a competição é inviável; na inexigibilidade é possível', 'Nenhuma das duas precisa de justificativa'], r: 0, exp: 'Dispensa: poderia licitar, mas o Regulamento permite não fazê-lo. Inexigibilidade: não há como competir.' },
      { dif: 1, tipo: 'vf', q: 'Toda contratação direta (dispensa ou inexigibilidade) precisa de processo formal, com justificativa e demonstração de que o preço é compatível com o mercado.', r: true, exp: 'Exato. Contratação direta não é contratação informal: exige justificativa, razão da escolha do fornecedor e do preço.' },
      { dif: 1, tipo: 'mc', q: 'Contratar um fornecedor exclusivo, comprovadamente o único capaz de fornecer o produto, é hipótese de:', op: ['Inexigibilidade', 'Dispensa por valor', 'Leilão', 'Concurso'], r: 0, exp: 'Fornecedor exclusivo torna a competição inviável → inexigibilidade, com comprovação idônea da exclusividade.' },
      { dif: 1, tipo: 'mc', q: 'Compra de pequeno valor, abaixo do limite previsto no Regulamento, normalmente se enquadra em:', op: ['Dispensa por valor', 'Inexigibilidade', 'Diálogo competitivo', 'Leilão'], r: 0, exp: 'O Regulamento autoriza dispensa para contratações de pequeno valor, com limites revistos periodicamente. Atenção ao fracionamento!' },
      { dif: 2, tipo: 'mc', q: 'Uma enchente danificou a unidade e há risco à segurança dos alunos. Contratar reparos urgentes sem licitação pode ser:', op: ['Dispensa por emergência, restrita ao necessário para afastar o risco', 'Inexigibilidade por artista consagrado', 'Proibido em qualquer caso', 'Leilão emergencial'], r: 0, exp: 'Emergência que possa causar prejuízo ou comprometer a segurança permite dispensa, limitada ao necessário para atender a situação.' },
      { dif: 2, tipo: 'vf', q: 'A falta de planejamento do gestor justifica, por si só, uma contratação emergencial sem qualquer apuração.', r: false, exp: 'Falso! A "emergência fabricada" deve ser evitada e apurada. O correto é planejar.' },
      { dif: 2, tipo: 'mc', q: 'Uma licitação foi deserta (ninguém apareceu) e repeti-la traria prejuízo. O Regulamento pode permitir:', op: ['Contratação direta por dispensa, mantidas as condições do edital', 'Contratar com condições muito diferentes das do edital', 'Contratar qualquer valor sem pesquisa', 'Encerrar a unidade'], r: 0, exp: 'Licitação deserta pode justificar dispensa, desde que mantidas as condições preestabelecidas e justificado o prejuízo da repetição.' },
      { dif: 2, tipo: 'mc', q: 'Contratar um show de artista consagrado pela crítica ou pelo público, por meio de empresário exclusivo, é hipótese de:', op: ['Inexigibilidade', 'Dispensa por valor', 'Pregão', 'Leilão'], r: 0, exp: 'Artista consagrado é singular: não há como comparar objetivamente → inexigibilidade.' },
      { dif: 3, tipo: 'mc', q: 'Para inexigibilidade de serviço técnico especializado, é necessário demonstrar:', op: ['Natureza singular do serviço e notória especialização do contratado', 'Apenas que o contratado é conhecido do gestor', 'Que o preço é o mais alto', 'Nada, basta assinar'], r: 0, exp: 'Serviços técnicos especializados exigem singularidade do objeto e notória especialização do profissional ou empresa.' },
      { dif: 3, tipo: 'vf', q: 'Comprar o mesmo item várias vezes ao ano, cada compra abaixo do limite de dispensa, sem considerar a necessidade total, pode configurar fracionamento indevido.', r: true, exp: 'Sim! O planejamento deve somar a necessidade do período para definir o procedimento correto.' },
      { dif: 3, tipo: 'ordem', q: 'Ordene os passos de uma dispensa bem instruída:', op: ['Caracterização da necessidade', 'Enquadramento na hipótese do Regulamento', 'Pesquisa de preços e escolha do fornecedor', 'Verificação da regularidade do fornecedor', 'Aprovação pela autoridade competente e contratação'], exp: 'Necessidade → enquadramento → preço e escolha → regularidade → aprovação e contrato.' },
      { dif: 3, tipo: 'mc', q: 'Locação de imóvel cujas características de instalação e localização condicionem a escolha, com preço compatível com o mercado, costuma ser enquadrada como:', op: ['Contratação direta (dispensa), com avaliação prévia', 'Leilão', 'Concurso', 'Diálogo competitivo obrigatório'], r: 0, exp: 'Imóveis com características específicas podem ser contratados diretamente, desde que o preço seja compatível com avaliação prévia.' }
    ]
  },
  {
    id: 'registro',
    nome: 'Arquivo do Registro de Preços',
    modalidade: 'Registro de Preços e Credenciamento',
    icone: '📚',
    cor: '#5B4BB7',
    intro: 'Dois feitiços poderosos: o Sistema de Registro de Preços, para compras frequentes, e o Credenciamento, para chamar todos os interessados.',
    questoes: [
      { dif: 1, tipo: 'mc', q: 'O Sistema de Registro de Preços (SRP) é útil quando:', op: ['Há necessidade de contratações frequentes ou não é possível definir previamente o quantitativo exato', 'Se quer vender bens', 'Há um único fornecedor exclusivo', 'Se quer premiar um artista'], r: 0, exp: 'O SRP registra preços em uma Ata para compras futuras, conforme a necessidade, sem obrigar o Senac a adquirir tudo.' },
      { dif: 1, tipo: 'vf', q: 'A existência de preços registrados em Ata obriga o Senac a comprar todo o quantitativo registrado.', r: false, exp: 'Falso. A Ata gera expectativa de fornecimento, não obrigação de compra pelo Senac.' },
      { dif: 1, tipo: 'mc', q: 'Qual documento formaliza os preços registrados?', op: ['Ata de Registro de Preços', 'Nota de empenho', 'Certidão negativa', 'Termo de doação'], r: 0, exp: 'A Ata de Registro de Preços registra fornecedores, preços, quantidades e condições.' },
      { dif: 1, tipo: 'mc', q: 'Em editais do Senac, qual é o prazo inicial de validade usual da Ata de Registro de Preços?', op: ['12 meses', '1 semana', '10 anos', 'Sem prazo'], r: 0, exp: 'Os editais costumam fixar validade inicial de 12 meses, podendo haver prorrogação nos termos do Regulamento.' },
      { dif: 2, tipo: 'mc', q: 'A "adesão" a uma Ata de Registro de Preços significa:', op: ['Outra unidade/departamento utilizar a Ata gerada por um órgão gerenciador, conforme regras do Regulamento', 'O fornecedor aumentar o preço', 'Cancelar a Ata', 'Transformar a Ata em leilão'], r: 0, exp: 'A adesão permite aproveitar uma licitação já realizada, observadas as condições e limites do Regulamento e da própria Ata.' },
      { dif: 2, tipo: 'vf', q: 'O credenciamento é um procedimento de chamamento público em que todos os interessados que cumprirem os requisitos podem ser credenciados.', r: true, exp: 'Sim! No credenciamento não há disputa entre os interessados: todos os que atenderem às condições podem ser contratados.' },
      { dif: 2, tipo: 'mc', q: 'Qual situação é típica de credenciamento?', op: ['Credenciar vários instrutores/profissionais com valores previamente fixados para atender demandas', 'Comprar um único equipamento por menor preço', 'Vender um imóvel', 'Escolher um projeto arquitetônico'], r: 0, exp: 'Quando é vantajoso contratar todos os interessados, com preço fixado pelo Senac, o credenciamento é indicado.' },
      { dif: 2, tipo: 'mc', q: 'No credenciamento, quem define o valor a ser pago?', op: ['O Senac, previamente no edital de chamamento', 'Cada credenciado em lances', 'Um sorteio', 'O fornecedor mais caro'], r: 0, exp: 'O valor é fixado pelo Senac. Como não há disputa de preço, a distribuição da demanda segue critérios objetivos do edital.' },
      { dif: 3, tipo: 'vf', q: 'Os preços registrados podem ser revistos se houver alteração de mercado que os torne superiores aos praticados, cabendo negociação com o fornecedor.', r: true, exp: 'Correto. O gerenciador da Ata acompanha os preços e pode negociar ou cancelar o registro conforme o caso.' },
      { dif: 3, tipo: 'mc', q: 'Uma regional compra café para todas as unidades várias vezes ao ano, em quantidades variáveis. A melhor estratégia é:', op: ['Pregão para Registro de Preços', 'Inexigibilidade', 'Concurso', 'Leilão'], r: 0, exp: 'Compras frequentes de bens comuns com quantidade incerta: pregão com SRP.' },
      { dif: 3, tipo: 'ordem', q: 'Ordene o ciclo do Registro de Preços:', op: ['Levantamento da demanda estimada', 'Licitação (normalmente pregão) para registro', 'Assinatura da Ata de Registro de Preços', 'Contratações conforme a necessidade', 'Gestão e controle da Ata até o fim da validade'], exp: 'Demanda → licitação → Ata → contratações → gestão da Ata.' }
    ]
  },
  {
    id: 'contratos',
    nome: 'Fortaleza dos Contratos',
    modalidade: 'Contratos e Sanções',
    icone: '🛡️',
    cor: '#B8322A',
    intro: 'A licitação acabou, mas a aventura não! Gerir o contrato, fiscalizar e aplicar sanções quando necessário é tarefa de mestre.',
    questoes: [
      { dif: 1, tipo: 'mc', q: 'Qual a função do fiscal do contrato?', op: ['Acompanhar a execução e verificar se o objeto está sendo entregue conforme contratado', 'Escolher o vencedor da licitação', 'Definir o preço depois da assinatura', 'Assinar no lugar do fornecedor'], r: 0, exp: 'O fiscal acompanha a execução, registra ocorrências e atesta o cumprimento antes do pagamento.' },
      { dif: 1, tipo: 'mc', q: 'Qual destas é uma sanção que pode ser aplicada ao fornecedor inadimplente?', op: ['Advertência', 'Promoção', 'Bonificação', 'Isenção'], r: 0, exp: 'As sanções incluem advertência, multa e suspensão do direito de licitar e contratar com o Senac, conforme o Regulamento e o edital.' },
      { dif: 1, tipo: 'vf', q: 'Antes de aplicar uma sanção, o Senac deve garantir ao fornecedor o direito de defesa (contraditório e ampla defesa).', r: true, exp: 'Sempre! A notificação prévia com prazo para defesa é indispensável.' },
      { dif: 1, tipo: 'mc', q: 'Segundo os editais baseados na Resolução 1.270/2024, a suspensão do direito de licitar e contratar com o Senac pode durar até:', op: ['3 anos', '1 dia', '20 anos', 'Para sempre'], r: 0, exp: 'Editais do Senac, com base no Regulamento (arts. 39 e 40), preveem suspensão por até 3 anos. Confira o edital e o Regulamento vigente.' },
      { dif: 2, tipo: 'mc', q: 'A garantia contratual (por exemplo, caução ou seguro-garantia), quando exigida, deve estar:', op: ['Prevista no instrumento convocatório', 'Inventada depois da assinatura', 'Sempre em 100% do valor', 'Proibida em qualquer caso'], r: 0, exp: 'A exigência de garantia e seu percentual devem constar do edital, conforme o Regulamento.' },
      { dif: 2, tipo: 'vf', q: 'Alterações contratuais podem ser feitas verbalmente, sem registro, se o gestor concordar.', r: false, exp: 'Falso! Alterações devem ser formalizadas por termo aditivo, justificadas e dentro dos limites do Regulamento.' },
      { dif: 2, tipo: 'mc', q: 'O fornecedor atrasou a entrega sem justificativa. O primeiro passo correto é:', op: ['Notificar formalmente o fornecedor e registrar a ocorrência', 'Ignorar e pagar normalmente', 'Rescindir verbalmente', 'Publicar nas redes sociais'], r: 0, exp: 'Notificação formal e registro são a base para eventual aplicação de penalidade e para a defesa do Senac.' },
      { dif: 2, tipo: 'mc', q: 'O instrumento usado para prorrogar a vigência de um contrato é:', op: ['Termo aditivo', 'Ata de reunião informal', 'E-mail pessoal', 'Nota fiscal'], r: 0, exp: 'Prorrogações e alterações são formalizadas por termo aditivo, desde que previstas e justificadas.' },
      { dif: 3, tipo: 'vf', q: 'A multa aplicada ao fornecedor deve observar o que foi previsto no edital/contrato e pode ser descontada de pagamentos devidos ou da garantia.', r: true, exp: 'Correto, sempre após o devido processo e nos termos do contrato.' },
      { dif: 3, tipo: 'mc', q: 'O pagamento ao fornecedor deve ocorrer após:', op: ['Atestação do recebimento/execução pelo fiscal ou gestor', 'Pedido verbal do fornecedor', 'A assinatura, antes de qualquer entrega, sempre', 'Sorteio mensal'], r: 0, exp: 'Paga-se pelo que foi efetivamente entregue e atestado, conforme as condições do contrato.' },
      { dif: 3, tipo: 'ordem', q: 'Ordene a aplicação de uma penalidade:', op: ['Registro da falha pelo fiscal', 'Notificação do fornecedor', 'Prazo para defesa prévia', 'Análise e decisão fundamentada', 'Comunicação da decisão e prazo de recurso'], exp: 'Registro → notificação → defesa → decisão fundamentada → comunicação e recurso.' },
      { dif: 3, tipo: 'mc', q: 'Qual boa prática reduz riscos na execução de contratos complexos?', op: ['Mapear riscos e definir responsabilidades no contrato', 'Não designar fiscal', 'Deixar o objeto genérico', 'Pagar tudo antecipadamente'], r: 0, exp: 'Mapear riscos e distribuir responsabilidades previne conflitos e aumenta a segurança da contratação.' }
    ]
  }
];

// Frases da mentora Gelisete
window.FALAS = {
  acerto: ['Excelente! Isso é domínio do Regulamento.', 'Perfeito! Sua varinha brilhou agora.', 'Isso mesmo! Assim se conduz um bom processo.', 'Muito bem! Nenhum tribunal de contas encontraria falha aqui.', 'Acertou em cheio! Continue assim.', 'Que precisão! Estou impressionada.'],
  erro: ['Quase! Até as melhores comissões revisam seus atos.', 'Sem problemas: leia a explicação comigo.', 'Um erro aqui evita um erro no processo real.', 'Cuidado com essa armadilha, ela é comum!', 'Respire, releia e siga em frente.'],
  combo: ['Sequência impecável! Seus pontos estão se multiplicando!', 'Combo! Você está em ritmo de pregão eletrônico!', 'Imparável! Ninguém segura essa sequência!'],
  boasVindas: ['Que bom ver você de novo!', 'Bem-vindo(a) de volta à Academia!', 'Sua ofensiva de estudos está viva, não deixe apagar!'],
  dica: ['Eliminei duas opções erradas para você. Escolha com sabedoria!', 'Afastei as respostas falsas. Agora é com você!']
};
