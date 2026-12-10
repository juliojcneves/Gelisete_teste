# 🎓 Academia de Licitações com Gelisete

Jogo web de aprendizagem sobre **Licitações e Contratos no Senac**, com base na
**Resolução Senac nº 1.270/2024** (Regulamento de Licitações e Contratos do Senac).

A jogadora e o jogador são acompanhados pela **Gelisete**, a mentora: ela apresenta cada
reino, comemora acertos, explica cada resposta e dá dicas.

O visual segue as cores do Senac (azul #004A8D e laranja #F7941D), com fontes Montserrat e
Open Sans e elementos 3D: campus isométrico (cada prédio cresce conforme as fases concluídas),
cartões com inclinação, medalhas que giram, avatar em pedestal, pódio e caixas de prêmio em 3D.

## Como rodar

Requer apenas Node.js 18 ou superior. Não há dependências para instalar.

```bash
cd jogo-licitacoes
node server.js            # abre em http://localhost:3000
PORT=8080 node server.js  # para usar outra porta
```

Os dados ficam em `data/jogadores.json`, criado automaticamente.
Sem o login Microsoft configurado, o servidor usa **nome + PIN** (modo de testes).

> Abrir o `public/index.html` direto no navegador funciona em **modo de demonstração**:
> tudo fica no navegador e a administração fica liberada para testes.

## Login com a conta Microsoft (Entra ID / Active Directory)

O servidor faz login OpenID Connect com o Microsoft Entra ID (código de autorização + PKCE,
assinatura do token conferida nas chaves públicas do tenant, cookie de sessão HttpOnly).

1. No portal do Azure: **Entra ID → Registros de aplicativo → Novo registro**.
   - Tipo de conta: *somente contas deste diretório organizacional*.
   - URI de redirecionamento (Web): `https://SEU-ENDERECO/auth/callback`.
2. Em **Certificados e segredos**, crie um segredo do cliente.
3. (Opcional) Em **Configuração do token**, adicione a declaração `groups` para usar um grupo de administradores.
4. Inicie o servidor com as variáveis de ambiente:

| Variável | Uso |
|---|---|
| `AZURE_TENANT_ID` | ID do diretório (tenant) |
| `AZURE_CLIENT_ID` | ID do aplicativo (cliente) |
| `AZURE_CLIENT_SECRET` | Segredo do cliente. Nunca coloque no código |
| `BASE_URL` | Endereço público do jogo, ex.: `https://licitacoes.senac.br` |
| `ADMIN_EMAILS` | E-mails dos administradores, separados por vírgula |
| `ADMIN_GROUP_ID` | (opcional) ID do grupo do AD cujos membros são administradores |
| `ALLOWED_DOMAINS` | (opcional) domínios de e-mail aceitos, ex.: `senac.br,mt.senac.br` |
| `ALLOW_PIN_LOGIN=1` | (opcional) mantém o login por PIN junto com o Microsoft |

Se nenhum administrador for definido, **o primeiro participante a entrar vira administrador**.
O nome e o e-mail vêm da conta Microsoft; o participante só informa a unidade e escolhe o avatar.

## Pontos: critérios de ganho e de uso

- **Pontos de experiência**: definem nível e ranking e nunca diminuem quando o participante gasta.
- **Cristais** (saldo) = pontos ganhos − compras na loja − prêmios resgatados ou em análise.

| Como ganhar | Valor |
|---|---|
| Acerto (fase 1 / 2 / 3) | 100 / 150 / 200 + até 50 de rapidez |
| Combo de acertos seguidos | multiplicador até ×2 |
| Estrela nova | +150 |
| Desafio diário | ×2 e +200 |
| Duelo relâmpago | 40 por acerto × combo; +100 por recorde |
| Prova final da Gelisete | ×1,5 e +1.000 |
| Evento da administração | ×1,5, ×2 ou ×3 durante o período |
| Reduções | dica: 50%; fase repetida: 50% |

**Como usar os cristais**

1. **Loja de avatar** (permanente): molduras, acessórios, auras, pedestais 3D e títulos especiais (300 a 3.000).
2. **Reforços** (uso único, até 3 de cada): dica extra, vida extra e escudo de combo.
3. **Prêmios da administração**: cada prêmio tem custo, estoque, nível mínimo e limite por pessoa.
   No resgate, os cristais ficam reservados; o administrador aprova (baixa o estoque), marca como
   entregue ou recusa (os cristais voltam). O participante pode cancelar enquanto estiver em análise.

## Painel do administrador

- **Painel**: participantes, ativos na semana, pontos distribuídos, resgates pendentes, gráfico por unidade e exportação do ranking em CSV para o Excel.
- **Resgates**: aprovar, recusar ou marcar como entregue, com observação para o participante.
- **Prêmios**: cadastrar, editar, ocultar e excluir.
- **Participantes**: bonificar (ou ajustar) pontos com motivo registrado, retirar do ranking e conceder perfil de administrador.
- **Configurações**: aviso no mural, evento de pontos em dobro e temporada com a premiação exibida no ranking.

## O que tem no jogo

| Recurso | Como funciona |
|---|---|
| **9 reinos por modalidade** | Princípios, Pregão, Concorrência, Concurso, Leilão, Diálogo Competitivo, Contratação Direta, Registro de Preços e Credenciamento, Contratos e Sanções |
| **3 fases por reino** | Básico, Intermediário e Avançado. Concluir a fase 1 libera o próximo reino |
| **Estrelas** | 3★ com 100% de acertos, 2★ com 80%, 1★ com 60%. Quem perde as 3 vidas falha a fase |
| **Níveis e títulos** | De *Aprendiz de Editais* a *Grão-Mestre(a) das Licitações* |
| **Desafio diário, Duelo relâmpago e Prova final** | Modos extras para manter o hábito de estudo |
| **Ofensiva** 🔥 | Dias seguidos de estudo |
| **Conquistas** 🏅 | Medalhas 3D que giram para mostrar como obtê-las |
| **Ranking** 🏆 | Geral, da minha unidade e por unidades, com pódio 3D e temporada |

Atalhos de teclado: `1` a `4` ou `A` a `D` escolhem a resposta, e `Enter` continua.

## Editar ou ampliar as questões

As questões estão em `public/questions.js`, com instruções no topo do arquivo.

## ⚠️ Validação do conteúdo

As questões cobram **conceitos** e evitam valores-limite em R$, porque o Regulamento
prevê revisão periódica desses valores. Alguns itens (prazo de recurso de 2 dias úteis,
validade de 12 meses da Ata e suspensão de até 3 anos) se baseiam em editais do Senac que
citam a Resolução 1.270/2024. **Antes de usar o jogo em treinamentos oficiais, peça à
equipe de licitações ou ao jurídico que valide o conteúdo com o texto vigente.**

## Segurança

- No servidor, pontos, nível e conquistas exibidos no ranking são recalculados a partir do progresso,
  e os resgates são validados (custo igual ao do prêmio, só o administrador aprova).
- Como o jogo roda no navegador, um usuário técnico ainda conseguiria inflar o próprio progresso.
  Para premiações de valor, confira o histórico antes de aprovar.

## Versão jogável online (artefato do Claude)

`dist/jogo.html` é o jogo inteiro num único HTML, gerado com `python3 build-artefato.py`.
Como artefato no claude.ai, cada participante é identificado pela própria conta (que é a conta
Microsoft quando a organização usa login corporativo), e o dono do artefato é o administrador.
