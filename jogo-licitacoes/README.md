# 🧙 A Jornada do Senhor dos Magos

Jogo web de aprendizagem sobre **Licitações e Contratos no Senac**, com base na
**Resolução Senac nº 1.270/2024** (Regulamento de Licitações e Contratos do Senac).

O jogador é acompanhado pelo **Arquimago Licitus, o Senhor dos Magos**: um mentor que
apresenta cada reino, comemora acertos, explica cada resposta e dá dicas.

## Como rodar

Requer apenas Node.js 18 ou superior. Não há dependências para instalar.

```bash
cd jogo-licitacoes
node server.js            # abre em http://localhost:3000
PORT=8080 node server.js  # para usar outra porta
```

Quem estiver na mesma rede acessa pelo IP da máquina, por exemplo `http://192.168.0.10:3000`.
O ranking reúne **todos os usuários** que jogam nesse servidor. Os dados ficam em
`data/jogadores.json`, que é criado automaticamente.

> Abrir o `public/index.html` direto no navegador também funciona, mas em **modo local**:
> o progresso fica só no navegador e o ranking mostra apenas quem jogou naquele computador.

## O que tem no jogo

| Recurso | Como funciona |
|---|---|
| **9 reinos por modalidade** | Princípios, Pregão, Concorrência, Concurso, Leilão, Diálogo Competitivo, Contratação Direta (dispensa e inexigibilidade), Registro de Preços e Credenciamento, Contratos e Sanções |
| **3 fases por reino** | Aprendiz, Adepto e Mestre, com dificuldade crescente. Uma fase libera a seguinte, e concluir a fase 1 libera o próximo reino |
| **Estrelas** | 3★ com 100% de acertos, 2★ com 80% e 1★ com 60%. Quem perde os 3 cristais de mana falha a fase |
| **Pontos e combos** | Base por dificuldade, mais bônus de velocidade e multiplicador de combo de até ×2. Usar dica reduz os pontos pela metade. Repetir uma fase vale 50% |
| **Níveis e títulos** | Vão de *Aprendiz de Editais* até *Senhor dos Magos* |
| **Desafio Diário** 🌙 | 7 questões sorteadas por dia, iguais para todos, com pontos em dobro |
| **Duelo Relâmpago** ⚡ | 60 segundos para acertar o máximo, com recorde pessoal |
| **Ofensiva** 🔥 | Conta os dias seguidos de estudo |
| **Trono do Senhor dos Magos** 👑 | Desafio final de 15 questões difíceis, liberado após concluir todos os reinos |
| **32 conquistas** 🏅 | Combos, ofensivas, perfeição, domínio de cada modalidade, entre outras |
| **Ranking** 🏆 | Pódio e lista de todos os jogadores, com filtro por unidade |
| **Tipos de questão** | Múltipla escolha, verdadeiro ou falso e ordenar etapas |

Atalhos de teclado: as teclas `1` a `4` ou `A` a `D` escolhem a resposta, e `Enter` continua.

## Editar ou ampliar as questões

Todas as questões estão em `public/questions.js`, com instruções no topo do arquivo.
Basta seguir o mesmo formato: os novos desafios entram automaticamente nas fases,
no Desafio Diário, no Duelo Relâmpago e no Trono.

## ⚠️ Validação do conteúdo

As questões cobram **conceitos** e evitam valores-limite em R$, porque o Regulamento
prevê revisão periódica desses valores. Alguns itens (prazo de recurso de 2 dias úteis,
validade de 12 meses da Ata e suspensão de até 3 anos) se baseiam em editais do Senac que
citam a Resolução 1.270/2024. **Antes de usar o jogo em treinamentos oficiais, peça à
equipe de licitações ou ao jurídico que valide o conteúdo com o texto vigente.**

## Segurança

Cada jogador entra com nome e PIN numérico. O PIN é guardado com hash (scrypt) no servidor.
É um controle simples, adequado para uso interno, e não para dados sensíveis.
A pontuação é calculada no navegador, então um usuário técnico conseguiria manipulá-la.

## Versão jogável online (artefato do Claude)

O arquivo `dist/jogo.html` é o jogo inteiro num único HTML, gerado com `python3 build-artefato.py`.
Quando aberto como artefato no claude.ai, o jogo usa o banco de dados do próprio artefato:
cada jogador é identificado pela conta, sem PIN, e o ranking é compartilhado entre todos que
abrirem o link. Fora do claude.ai, o mesmo arquivo funciona em modo local.
