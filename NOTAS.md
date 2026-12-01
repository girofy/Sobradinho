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


## Banco de login (Supabase), refeito em 30/11
- O projeto antigo `inyvyqusnpphrupnfyrs` NÃO EXISTE MAIS (sem DNS). Por isso o login/cadastro estava morto.
- Projeto novo: **`sobradinho-app`**, ref `ptykoajcxcdrezhfomwy`, região São Paulo (sa-east-1), plano grátis, na org "girofy" (a mesma conta do conector Supabase). URL: `https://ptykoajcxcdrezhfomwy.supabase.co`. A chave `sb_publishable_...` está em `src/lib/supabase.ts` (é pública).
- Esquema reconstruído a partir do código (`src/v2/remote.ts`): perfis, posts, comentários, reações, votos, seguidores, bloqueios, avisos, anúncios, convites, denúncias, bucket de fotos `photos`, gatilho de cadastro (perfil + código de convite + nº de fundador até 1000), funções `redeem_invite`, `get_poll_results`, `get_daily_results`, `delete_my_account`. Segurança por RLS e permissões por coluna. Testado: cadastro direto no banco, login, onboarding e telas internas funcionam.
- O app com o banco novo já está publicado em `sobradinho-jogo.pages.dev` (conta jlzin2603). **Ainda NÃO está no `sobradinho.pages.dev`** (conta sobradinho.on, sem acesso).
- PENDENTE (só no painel do Supabase, https://supabase.com/dashboard/project/ptykoajcxcdrezhfomwy):
  1. Authentication > Sign In / Providers > Email: desligar "Confirm email". Sem isso, morador novo não recebe o e-mail de confirmação (o e-mail grátis do Supabase só entrega pra equipe do projeto) e não consegue entrar.
  2. Authentication > URL Configuration: Site URL = endereço do app; Redirect URLs com o mesmo.
  3. Login com Google: criar OAuth Client no Google Cloud (callback `https://ptykoajcxcdrezhfomwy.supabase.co/auth/v1/callback`), ligar em Providers > Google e colar Client ID e Secret.
- Conteúdo velho visível no app: história "Forró 13 a 16 de nov" e o card "Próximo evento: Forró do Vaqueiro" (evento já passou). Atualizar em `src/data/event.ts`.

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
