# Notas de continuidade (Sobradinho Online / Girofy)

Este arquivo existe porque cada sessão do Claude começa sem memória. Leia isto primeiro.

## Quem é quem (Cloudflare)
- **Conta jlzin2603@gmail.com** (ID `24c2ebd5ba2749e9b9e04539ece5c36c`): site `girofy.site` (Worker `sobradinho-site`), jogo (Pages `sobradinho-jogo` = https://sobradinho-jogo.pages.dev/?barragem=laco), Pages `sobradinho-online` (primeira versão, dono quer APAGAR depois de ver se ainda recebe acesso).
  - D1 `sobradinho-hits` (`c44dd460-1beb-418b-b12b-2c0d4721b15f`): visitas do site (`hits`) e páginas de negócio (`negocios`).
  - D1 `sobradinho-viral` (`8b9d50a2-9c1f-4418-b133-e236019c4f3f`): eventos do jogo/app (`events`: open, game_play, game_done, share, join, cta_conta), `pass`, `copa`, `laco`, `feedback`, `shortl`.
  - Outros D1 (`platinum_track`, `qr-studio`, `girofy-backup`) não são do site: não mexer.
- **Conta sobradinho.on@gmail.com** (ID `250f2010bf0067ddd3bfece7ef302d89`): Pages **`sobradinho`** = https://sobradinho.pages.dev (o APP principal, é o mesmo app, só está desatualizado). Deploy: `PAGES_PROJECT=sobradinho python3 scripts/deploy.py` (precisa de token dessa conta).
- O token da API fica em "Network secrets" do ambiente do Claude (host api.cloudflare.com). Só vale numa SESSÃO NOVA depois de editar. Verificar com `GET /accounts/<ID>/tokens/verify`. Nunca colar token no chat.

## Feito
- Jogo "Laço na Barragem" (boi, cavalo, vaqueiro GLB; timer, boi dourado, combo). Deploy no `sobradinho-jogo`.
- 29/11: no jogo, `open` agora é registrado também para quem chega direto (`?barragem=laco`), e a tela de resultado tem o botão "Criar minha conta grátis" (evento `cta_conta`). **Já publicado no sobradinho-jogo. Falta publicar no app `sobradinho` (conta sobradinho.on).**
- Vídeos (Reels) 3D em `video/` (three.js + Playwright). Parte 1 (1.000 bois) e Parte 2 (vaqueiro agarrado no laço do boi dourado) publicadas no Instagram @sobradinho.online. Parte 1 ~2,3 mil views, Parte 2 ~4,5 mil.

## Pendências
1. Publicar este código no app `sobradinho` (precisa do token da conta sobradinho.on funcionando numa sessão nova).
2. Login com Google não funciona: o provedor Google não está ligado no Supabase (Authentication > Providers > Google, Client ID/Secret do Google Cloud). Só e-mail funciona. Ver `src/v2/Login.tsx`.
3. Botão "Entrar no app" do site (`girofy.site/sobre`) aponta para `sobradinho.pages.dev` (desatualizado: perguntas antigas do Forró em `src/v2/data.ts`).
4. Bio do Instagram: tem 2 links (site `sobre?r=hub` e jogo). O vídeo promete o jogo; o do jogo deve ser o primeiro.
5. Apagar `sobradinho-online.pages.dev` só depois de checar tráfego e com confirmação do dono.
6. CTA dos Reels: comentários estão zerados; pedir resposta de uma palavra/número.

## Roteiros
Textos exatos dos Reels, números e regras do que funcionou: ver `ROTEIROS.md`. Leia antes de escrever novo roteiro.

## Preferências do dono
Português direto, coloquial (nordestino, "tu", "oxe" nos áudios), sem travessão, sem papo motivacional, no máximo 1 pergunta. Áudio dos Reels (ElevenLabs): SEM tags de pausa ou sussurro, voz firme, ~20 a 40 s, primeira palavra "Sobradinho". Dizer com honestidade o que não foi testado.
