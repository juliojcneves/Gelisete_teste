# 🎓 Academia de Licitações com Gelisete

Jogo web corporativo do **Senac Mato Grosso** para aprender **Licitações e Contratos no Senac**, com base na
**Resolução Senac nº 1.270/2024** (Regulamento de Licitações e Contratos do Senac).

A mentora **Gelisete** acompanha cada participante: dá as boas-vindas num vídeo de abertura, muda de expressão
conforme o desempenho, comemora acertos, explica cada resposta e pode **falar em voz alta** (botão 🎙️).

## Como rodar

Requer apenas Node.js 18 ou superior. Não há dependências obrigatórias.

```bash
cd jogo-licitacoes
node server.js            # abre em http://localhost:3000
PORT=8080 node server.js  # para usar outra porta
```

Os dados ficam em `data/jogadores.json`, criado automaticamente.
Sem o login Microsoft configurado, o servidor usa **nome + PIN** (modo de testes).

> Abrir o `public/index.html` direto no navegador funciona em **modo de demonstração**: tudo fica no
> navegador, a gestão fica liberada e a disputa ao vivo roda com participantes simulados.

## O que tem no jogo

| Recurso | Como funciona |
|---|---|
| **5 trilhas, do simples ao complexo** | Fundamentos (iniciante) → Modalidades essenciais (básico) → Modalidades especiais (intermediário) → Contratação direta e procedimentos auxiliares (avançado) → Gestão de contratos (especialista) |
| **Caminho da jornada** | Fases em sequência, com placas de cada reino, um **baú ao fim de cada trilha** e a **prova final da Gelisete** |
| **Estrelas e vidas** | 3★ com 100% de acertos, 2★ com 80%, 1★ com 60%. Quem perde as 3 vidas falha a fase |
| **Divisões ranqueadas** | Ferro, Bronze (1.500 XP), Prata (4.000), Ouro (8.000), Platina (15.000), Diamante (25.000), Mestre (40.000) e Lenda (60.000) |
| **Baús** | Comum, raro, épico e lendário, com cristais, reforços e itens exclusivos de avatar |
| **Login diário** | Calendário de 7 dias com prêmios crescentes (o 7º dia dá um baú épico) |
| **Missões** | 3 diárias e 3 semanais; completar as diárias dá um baú raro |
| **Passe da temporada** | 30 níveis (500 XP cada), com prêmio a cada nível; reinicia quando a gestão abre uma nova temporada |
| **Modos extras** | Desafio diário, Duelo relâmpago e Prova final |
| **Disputa ao vivo** | Competição em tempo real para até 50 pessoas (veja abaixo) |
| **Loja, prêmios e conquistas** | Avatar, reforços, prêmios reais definidos pela gestão e medalhas |
| **Ranking** | Geral, por unidade e por divisão, com pódio e temporada |

Atalhos de teclado: `1` a `4` ou `A` a `D` escolhem a resposta e `Enter` continua.
Na disputa ao vivo, `1` a `6` escolhem a resposta.

## Disputa ao vivo (até 50 participantes)

1. Quem conduz (facilitador, gestor ou administrador) abre **Ao vivo → Criar disputa** e escolhe só:
   **dificuldade**, tipo (múltipla escolha, verdadeiro ou falso, ou misto), quantidade, tempo por pergunta e,
   se quiser, **temas específicos** ou um foco livre.
2. As perguntas são **elaboradas automaticamente** pela ferramenta. O condutor pode revisá-las e retirar alguma.
3. Ao abrir a sala, aparece um **PIN de 6 dígitos** (e um link com `?pin=`). Os participantes entram em
   **Ao vivo**, digitam o PIN e um apelido.
4. Todos respondem ao mesmo tempo, com tempo marcado. Acerto vale de **500 a 1.000 pontos: quanto mais rápido,
   mais pontos**, com bônus de sequência (+100 por acerto seguido, até +500).
5. Depois de cada pergunta aparecem a resposta certa, a explicação, a distribuição das respostas e o placar.
   No fim, pódio. **10% dos pontos viram XP** no jogo, e o pódio ganha +500, +300 e +200 XP.

**Como as perguntas são geradas**

- **No servidor:** com `npm install @anthropic-ai/sdk` e a variável `ANTHROPIC_API_KEY` definida, o Claude elabora
  as perguntas a partir do conteúdo validado do jogo. As respostas são conferidas antes de entrar na sala.
- **No artefato do Claude:** a geração usa o Claude da conta de quem conduz (o primeiro uso pede permissão e conta
  no limite de uso dessa pessoa).
- **Sem IA disponível** (ou se ela demorar mais de 90 segundos): o gerador automático do jogo monta as perguntas a
  partir do banco validado, com variações e afirmações de verdadeiro ou falso.

## Níveis de acesso

| Papel | Pode |
|---|---|
| **Participante** | Jogar, participar de disputas e resgatar prêmios |
| **Facilitador(a)** | + conduzir disputas ao vivo e ver relatórios |
| **Gestor(a)** | + aprovar resgates, cadastrar prêmios, bonificar e moderar participantes |
| **Administrador(a)** | + configurações, marca, temporadas, definição de papéis, segurança e auditoria |

A matriz de permissões aparece em **Gestão → Acesso**, onde o administrador também define o papel de cada pessoa.

## Login com a conta Microsoft (Entra ID / Active Directory)

O servidor faz login OpenID Connect com o Microsoft Entra ID (código de autorização + PKCE,
assinatura do token conferida nas chaves públicas do tenant, cookie de sessão HttpOnly).

1. No portal do Azure: **Entra ID → Registros de aplicativo → Novo registro**.
   - Tipo de conta: *somente contas deste diretório organizacional*.
   - URI de redirecionamento (Web): `https://SEU-ENDERECO/auth/callback`.
2. Em **Certificados e segredos**, crie um segredo do cliente.
3. (Opcional) Em **Configuração do token**, adicione a declaração `groups` para definir papéis por grupo do AD.
4. Inicie o servidor com as variáveis de ambiente:

| Variável | Uso |
|---|---|
| `AZURE_TENANT_ID` | ID do diretório (tenant) |
| `AZURE_CLIENT_ID` | ID do aplicativo (cliente) |
| `AZURE_CLIENT_SECRET` | Segredo do cliente. Nunca coloque no código |
| `BASE_URL` | Endereço público do jogo, ex.: `https://licitacoes.senac.br` |
| `ADMIN_EMAILS` | E-mails dos administradores, separados por vírgula |
| `ADMIN_GROUP_ID` | (opcional) grupo do AD cujos membros são administradores |
| `GESTOR_GROUP_ID` | (opcional) grupo do AD cujos membros são gestores |
| `FACILITADOR_GROUP_ID` | (opcional) grupo do AD cujos membros são facilitadores |
| `ALLOWED_DOMAINS` | (opcional) domínios de e-mail aceitos, ex.: `senac.br,mt.senac.br` |
| `ALLOW_PIN_LOGIN=1` | (opcional) mantém o login por PIN junto com o Microsoft |
| `ANTHROPIC_API_KEY` | (opcional) chave para gerar as perguntas da disputa com o Claude |

Se nenhum administrador for definido, **o primeiro participante a entrar vira administrador**.

## Segurança

- **Cabeçalhos:** Content-Security-Policy só com scripts do próprio site (nenhum script embutido na página),
  `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy` e HSTS quando em HTTPS.
- **Sessão:** cookie HttpOnly e SameSite, com duração configurável. Toda chamada de escrita exige o cabeçalho
  do jogo, como proteção contra CSRF.
- **Login por PIN:** bloqueio temporário após várias tentativas erradas (padrão: 5 tentativas, 15 minutos).
- **Anti-trapaça:** pontos, nível e conquistas são recalculados no servidor. Ganhos acima do limite por hora são
  cortados, e a conta aparece como suspeita em **Gestão → Segurança**.
- **Bloqueio de contas** e **auditoria** de todas as ações de gestão (prêmios, resgates, bônus, papéis e
  configurações), com filtro em **Gestão → Auditoria**.
- As políticas (tempo de sessão, tentativas, bloqueio, limite de pontos por hora e login por PIN) são ajustadas
  em **Gestão → Segurança**.
- Para premiações de valor, confira o histórico do participante antes de aprovar.

## Marca Senac Mato Grosso

O visual usa o azul e o laranja do Senac, com cabeçalho corporativo. Para aplicar o **logotipo oficial**, o
administrador envia o arquivo em **Gestão → Marca** (PNG, SVG, JPEG ou WebP, até 300 KB), com prévia em fundo
claro e escuro. Sem o arquivo, o cabeçalho mostra a marca em texto.

## Pontos: critérios de ganho e de uso

- **XP** define nível, divisão e ranking e nunca diminui quando o participante gasta.
- **Cristais** (saldo) = XP ganho + cristais de baús e do calendário − compras na loja − prêmios resgatados ou
  em análise. Cristais de baús não contam no ranking.

| Como ganhar | Valor |
|---|---|
| Acerto (fase 1 / 2 / 3) | 100 / 150 / 200 + até 50 de rapidez |
| Combo de acertos seguidos | multiplicador até ×2 |
| Estrela nova | +150 |
| Desafio diário | ×2 e +200 |
| Duelo relâmpago | 40 por acerto × combo; +100 por recorde |
| Prova final da Gelisete | ×1,5 e +1.000 |
| Disputa ao vivo | 10% dos pontos da disputa + bônus de pódio |
| Evento da gestão | ×1,5, ×2 ou ×3 durante o período |

Prêmios da gestão têm custo, estoque, nível mínimo, limite por pessoa, raridade e destaque. No resgate, os
cristais ficam reservados; a gestão aprova (baixa o estoque), marca como entregue ou recusa (os cristais voltam).

## Estrutura

```
server.js                 servidor (login, papéis, segurança, disputa ao vivo por SSE, gestão)
public/index.html         páginas do jogo
public/style.css          visual
public/questions.js       banco de questões (edite aqui; instruções no topo)
public/disputa-motor.js   regras da disputa e geradores de perguntas (navegador e servidor)
public/js/base.js         dados, estado, Gelisete e acesso aos dados (servidor, artefato ou demonstração)
public/js/jornada.js      trilhas, mapa e quiz
public/js/recompensas.js  baús, calendário, missões, passe, loja e prêmios
public/js/admin.js        ranking, conquistas, regras e gestão
public/js/aovivo.js       disputa ao vivo
public/js/inicio.js       login e inicialização
public/img, public/media  retratos e vídeo de abertura da Gelisete
```

## ⚠️ Validação do conteúdo

As questões cobram **conceitos** e evitam valores-limite em R$, porque o Regulamento prevê revisão periódica
desses valores. Alguns itens (prazo de recurso de 2 dias úteis, validade de 12 meses da Ata e suspensão de até
3 anos) se baseiam em editais do Senac que citam a Resolução 1.270/2024. Perguntas geradas por IA partem desse
mesmo conteúdo, mas o condutor deve revisá-las antes de abrir a sala. **Antes de usar o jogo em treinamentos
oficiais, peça à equipe de licitações ou ao jurídico que valide o conteúdo com o texto vigente.**

Os retratos e o vídeo da Gelisete foram gerados por computador e não retratam uma pessoa real.

## Versão jogável online (artefato do Claude)

`python3 build-artefato.py` monta `dist/artefato/` com todos os arquivos do jogo, que são publicados como
artefato no claude.ai. Lá, cada participante é identificado pela própria conta. O dono do artefato e quem tem
permissão de **edição** são administradores; o administrador pode tornar outras pessoas facilitadoras, para que
conduzam disputas.
