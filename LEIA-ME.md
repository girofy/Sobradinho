# Sobradinho Online

App da cidade (React + Vite + Tailwind) com backend no **Supabase** (projeto `sobradinho-online`, região São Paulo).

## Rodar no computador
```
npm install --legacy-peer-deps
npm run dev
```

## Login com Google (uma vez)
1. Google Cloud Console > APIs e serviços > Credenciais > Criar ID do cliente OAuth > Aplicativo da Web.
2. Em "URIs de redirecionamento autorizados" cole: `https://inyvyqusnpphrupnfyrs.supabase.co/auth/v1/callback`
3. Supabase > Authentication > Sign In / Providers > Google: ligue e cole o Client ID e o Client Secret.
4. Supabase > Authentication > URL Configuration: Site URL = endereço do app; em Redirect URLs adicione o mesmo endereço.

## Banco de dados
- Está no Supabase (tabelas, regras de segurança RLS, gatilhos de cadastro/Fundador/convite, função de resultado de enquete).
- `supabase/04_excluir_conta.sql`: rode uma vez no SQL Editor para o botão "Excluir conta" funcionar.
- `supabase/05_resultado_pergunta_do_dia.sql`: resultado da pergunta do dia por bairro (rodar uma vez no Supabase).
- **Ingresso do Forró, placar dos bairros, Copa Vaquejada e medição NÃO usam o Supabase**: ficam num banco do Cloudflare (D1 `sobradinho-viral`, ligado ao projeto como `DB`) com a API em `worker/api.js`. Nada de SQL pra rodar na mão.
- **Painel de crescimento:** `seu-site/?painel=1`. **Telão da Copa:** `seu-site/?copa=1`.
- `supabase/06_viral.sql`, `07_copa.sql` e `aplicar/`: versão antiga (Supabase), não usar.
- O plano grátis **não tem backup automático**. Faça um backup manual de vez em quando.
- A chave `sb_publishable_...` em `src/lib/supabase.ts` é pública de propósito. **Nunca** coloque a chave `service_role`/`secret` no código.

## O que editar antes de divulgar
| O quê | Onde |
|---|---|
| Responsável, CPF/CNPJ, e-mail nos Termos e Privacidade | `src/v2/legal.ts` |
| Local do Forró do Vaqueiro | `src/data/event.ts` (`place`) |
| Bairros reais | `src/v2/data.ts` (`HOODS`) e a enquete "Guerra dos bairros" no banco |
| Telefones da cidade (hospital, prefeitura, Coelba) | `src/v2/data.ts` (`UTILITY`) |
| Imagens | `public/img/` (nomes em `prompts-imagens-sobradinho.md`) |

## Onde cada coisa mora no código
- `src/v2/remote.ts`: toda conversa com o banco.
- `src/v2/store.tsx`: estado do app (atualiza na hora e grava no banco; recarrega a cada 30 s).
- `src/v2/Login.tsx` e `src/v2/auth.tsx`: entrada.

## Publicar no Cloudflare Pages (grátis)
1. Cloudflare > Workers & Pages > Create > Pages > Connect to Git > escolha o repositório.
2. Configuração de build:
   - Framework preset: **Vite** (ou None)
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Root directory: (vazio)
3. Variáveis (Settings > Variables): `NODE_VERSION` = `22`. **Não crie** `BASE_PATH` (o padrão `/` é o certo).
4. Depois do deploy, copie o endereço (`xxx.pages.dev` ou seu domínio) e adicione em Supabase > Authentication > URL Configuration (Site URL e Redirect URLs), senão o login com Google volta para o lugar errado.

## Quando comprar um domínio próprio
Troque `https://sobradinho.pages.dev` pelo novo endereço em 4 arquivos: `index.html`, `public/robots.txt`, `public/sitemap.xml` e `public/llms.txt`. Depois cadastre o site no Google Search Console e envie o `sitemap.xml`.

## Publicar (Cloudflare Pages, pela API)
```
npm run build && python3 scripts/deploy.py
```
Precisa de `pip install blake3`. O script junta o site e a API (`worker/api.js`) num `_worker.js`. O banco D1 já está ligado ao projeto.
