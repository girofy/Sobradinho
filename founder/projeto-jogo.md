# Projeto do jogo: Laço na Barragem 2.0

Para aprovação do dono. Nada no código foi alterado. Não é jogo novo: é o mesmo jogo (boi, cavalo, vaqueiro, barragem) com começo, meio, fim, progresso e turma.

## 1. O problema (palavras do dono + código)
- Só tem uma ação e ela se repete. A pista não acaba: passa da linha, volta e reinicia.
- Sem dificuldade crescente, sem derrota, sem vitória, sem motivo pra jogar de novo.
- Ninguém mostra o resultado pra ninguém, então não vira conversa.
- Números: 63 abriram a tela, 19 terminaram, 6 compartilhamentos em 60 dias, 1 de 204 voltou no dia seguinte (0,5%).
- No app, o cartão do jogo some desde o fim do Forró (`forroOpen()` em `CopaHook.tsx`).

## 2. O que prende, e o que a gente copia (sem copiar a ideia)
| Jogo | O que prende | Nossa versão |
|---|---|---|
| Free Fire | partida curta, patente, esquadrão, skin visível | corrida de 5 bois, patente, dupla de bairro, chapéu e cavalo |
| Pokémon | coleção, raridade, lugar real | Álbum de bois com nome, raridade e história da cidade |
| Roblox | meu espaço, mostrar pros amigos | Meu curral com a placa do bairro |
| Minecraft | algo meu que fica | cavalo com nome, curral que cresce |
| Wordle / Wrapped | resultado curto e bonito pra colar | cartão de resultado + quadradinhos |

## 3. Loop de 30 segundos (o gostoso)
- Puxada por faixa de timing, um toque só (no lugar de martelar a tela). Criança e idoso conseguem, quem joga bem mostra precisão.
- Impacto: pausa de 80 ms, vibração, poeira.
- Quase-acerto honesto: mostra onde o laço caiu e onde o boi estava ("soltou cedo").
- Ajuda invisível pra iniciante: depois de 2 erros o laço fica 15% maior. Quem foi ajudado não ganha a estrela de perfeito.

## 4. Loop de sessão (começo, meio e fim)
Corrida de 5 bois, sempre os mesmos pra todo mundo no dia (semente da data, já existe em `barragem/course.ts`).

| Boi | Jeito | Dificuldade |
|---|---|---|
| 1 Manso | corre reto | ensina |
| 2 Corredor | mais rápido | pede timing |
| 3 Esquivo | troca de lado | pede leitura |
| 4 Brabo | acelera no final | pede nervo |
| 5 Dourado (chefe) | janela curta | o raro, o que se mostra |

Fim no Pé do Morro (some o teleporte e o loop). Pontuação de 0 a 1000 por boi. Tentativas ilimitadas, a melhor do dia conta. Fim com cartão de resultado e a frase "Amanhã solta o [nome do boi]" (a semente já sabe qual é).
Nomes dos bois: a definir com o dono.

## 5. Meta (semanas): o motivo pra voltar
- **Patente:** Aprendiz, Vaqueiro, Mestre da Barragem. Sobe com desempenho, aparece no placar e no cartão.
- **Álbum de bois:** cada boi tem nome, raridade e uma história curta da cidade. Alguns só aparecem em certo dia ou hora. O dourado é raro.
- **Meu curral:** cavalo com nome, chapéu, placa do bairro. Conquistado jogando, nunca comprado.
- **Bairro contra bairro:** você joga por um bairro (ou vila, o jogador escolhe). Placar que zera toda semana. Só liga com gente suficiente (ver portões).
- **Sequência de dias com folga:** 1 dia de descanso por semana sem perder nada.

## 6. Social (o que faz virar moeda)
- **Desafio 1 contra 1** por link, nos mesmos bois do dia: "Você 3.420 x 2.980 Fulano" com botão Devolver. Abre direto na partida, sem login.
- **Cartão de resultado** pro Story e pro zap: patente, melhor boi, bairro. Texto começa local ("Lacei o dourado pelo meu bairro, duvido você").
- **Dupla de bairro:** dois jogadores somam o placar.
- O jogo é a porta do "Quem Resolve" do app: depois do cartão, a oferta é "ver quem resolve no teu bairro", sem muro de login antes de jogar.

## 7. Limites éticos (não negociáveis)
Sem aposta, sem loot box, sem loja que empurre criança a gastar, sem nome de criança em vídeo, sem prêmio em dinheiro. Conforme ECA Digital e LGPD. O placar de bairro precisa de trava contra fraude antes de qualquer prêmio.

## 8. Fases e portões (medimos antes de construir o resto)
| Fase | Quando | Entrega | Passa se |
|---|---|---|---|
| 0 | 19 a 23/12 | Destrancar o jogo no app, medir (`game_view`, `game_quit`, `game_load`), carregar leve (gzip nos modelos, 2D em celular fraco) | carrega para 85% ou mais; mediana de carregamento de 8 s ou menos |
| 1 | 22 a 28/12 | Corrida com fim, 5 bois, timing, quase-acerto, tentativas ilimitadas, desafio 1 contra 1, cartão | termina 60% ou mais; mediana de 2 corridas por pessoa |
| 2 | 04 a 09/01 | Patente e Álbum de bois (versão simples) | D1 de quem terminou 5% ou mais, em coorte de 100 |
| 3 | só com turma | Curral, bairro semanal, dupla | 30 jogadores diferentes por dia, 7 dias seguidos |

Leitura dos portões em 03/01/2027, ou com 100 pessoas que terminaram, o que vier depois. Se um portão falhar, a gente conserta aquele ponto e não constrói o próximo.

## 9. O que eu não sei
- Se isso faz alguém voltar. Hoje volta 0,5%. É hipótese, não promessa.
- Se o 3D roda bem em celular barato com internet fraca (por isso a fase 0).
- A parte mais difícil, trazer gente nova todo dia, o jogo sozinho não resolve. Depende de vídeo, do admin do grupo fixar o link e do balcão.

## 10. Pra aprovar
1. Pode começar pela fase 0 e pela fase 1?
2. Os 5 bois e o chefe dourado estão bons? Me diga os nomes que você quer.
3. Patente e Álbum entram já na fase 2, ou só depois do número?
