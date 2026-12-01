# Auditoria do Sobradinho Online (app) e do site de vendas

Data: 16/11/2026. Escopo: app (login + dentro do app), Worker/API, banco, site de vendas (hub + /sobre), segurança, LGPD e leis, estrutura de dados.
Não sou advogado. Os itens de lei são o que eu levantei e precisam de revisão jurídica antes de virar decisão.

## 0. O que eu verifiquei de verdade e o que NÃO consegui

| Verificado | Como |
|---|---|
| Código do app, Worker e SQL do repositório | li os arquivos |
| Cabeçalhos HTTP dos 3 endereços no ar | requisição real |
| Banco do app sem login | chave pública, só contagem de linhas. Tudo retornou 401 (sem permissão). Bom. |
| Dependências do app | `npm audit`: 0 vulnerabilidades |
| Segredos no código | só a chave `sb_publishable`, que é pública por desenho |

| NÃO verificado | Por quê |
|---|---|
| Regras de acesso (RLS) de usuário logado | o projeto `sobradinho-online` não aparece na conta Supabase que eu acesso, e não criei conta de teste |
| Configurações de Auth (tamanho de senha, captcha, URLs) | só dá pra ver no painel |
| Schema das tabelas principais | não está no repositório (só 04 a 07, e 06/07 estão marcados como "versão antiga") |
| Dados do D1 em produção | o token da Cloudflare antiga não funciona mais |

Rode o bloco da seção 8 no SQL Editor do Supabase e me mande o resultado. Aí eu fecho o que ficou aberto.

## 1. Achados de segurança, em ordem de gravidade

### ALTA
1. **Idade e ECA Digital (Lei 15.211/2025, em vigor desde 17/03/2026).** Os Termos dizem "13 anos ou mais" e não existe nenhuma checagem de idade. A lei acabou com a autodeclaração como verificação e exige vínculo de contas de até 16 anos com um responsável legal. As fontes divergem em detalhes de faixa etária (12 ou 16), então confirme o texto oficial. O público de 17 a 25 é seguro, mas **QR em escola atrai menores**. Risco regulatório real (a ANPD fiscaliza).
2. **Política de Privacidade não publicável.** `src/v2/legal.ts` ainda tem `[NOME COMPLETO OU EMPRESA RESPONSÁVEL]`, `[CPF/CNPJ]`, `[E-MAIL DE CONTATO]`, `[DATA]` e `[LINK DA PÁGINA WEB DE EXCLUSÃO]`. Cita "Google Firebase", que o app não usa. Não cita Supabase nem Cloudflare. Não fala do identificador de aparelho, dos eventos de medição, nem de nome e bairro nos rankings.
3. **Consentimento sem acesso aos termos.** O login diz "ao entrar você concorda com os Termos", mas os Termos só ficam em Perfil > Configurações, ou seja, depois do login. A pessoa concorda com um texto que não consegue ler. O Google Play também exige URL pública da política.
4. **Exclusão de conta incompleta.** `delete_my_account` apaga o usuário do Supabase. Os dados no D1 (`pass`, `copa`, `laco`, `hunt`, `feedback`, `events`) são amarrados a um ID de aparelho, não à conta, e **nunca são apagados**. Eles têm nome e bairro. A política promete apagar tudo em 30 dias.
5. **Banco sem versionamento e sem backup.** O schema principal não está no repositório. O plano grátis do Supabase não tem backup automático. Se o projeto for apagado ou corrompido, não existe como reconstruir.

### MÉDIA
6. **API (`worker/api.js`) fácil de abusar.** O ID do aparelho é inventado pelo próprio navegador. Quem quiser cria mil IDs e: infla o placar dos bairros, fecha a caça ao QR (cada ID "indica" outro e soma a peça de amigo), enche o banco com `/api/event`, `/api/short` e `/api/feedback`. Os limites existentes são por aparelho (8 s, 12 s, 400 por dia), não por IP. CORS aberto (`*`). Sem Turnstile.
7. **Palavra da caça ao QR é previsível.** `HUNT_CODE` cai em `'VAQUEIRO'` se a variável não existir. É o nome do evento (Forró do Vaqueiro), que está no cartaz e nos cartões. Qualquer pessoa chuta, e não há limite de tentativas. Não consegui confirmar se a variável está definida em produção.
8. **Nome em `/api/pass` não passa pelo filtro de palavrão** (só `/api/score` e `/api/laco` passam). Moderação só por SQL (`hidden`), sem tela.
9. **Cabeçalhos de segurança ausentes.** `sobradinho.pages.dev` e o hub não têm CSP, HSTS, X-Frame-Options, Referrer-Policy nem Permissions-Policy. `/sobre` só tem `nosniff`. Dá pra embutir o app em outro site (clickjacking).
10. **Login frágil e vazando funil.** Senha mínima de 6 caracteres, sem captcha, e o aviso no código admite que o **Google bloqueia login dentro do navegador do Instagram**, de onde vem o seu tráfego (link na bio). Quem vem do Instagram cai no e-mail com senha e confirmação por e-mail (sai do app, abre o e-mail, volta).
11. **Operação.** O app em produção está na conta Cloudflare antiga, onde o seu token não funciona. Hoje eu **não consigo publicar correção no app**. O site novo está em outra conta, com outro domínio.

### BAIXA
12. `/api/stats` e `?painel=1` são públicos (só números agregados, mas "protegido" por esconder a URL).
13. `/api/hunt` roda `CREATE TABLE IF NOT EXISTS` a cada chamada (desperdício).
14. `dangerouslySetInnerHTML` só no telão (SVG de QR gerado pela biblioteca). Sem entrada de usuário. OK.
15. Site de vendas: 0 formulários, 0 cookies, só contagem agregada de visitas (data, caminho, ref, tipo de aparelho, país). Ok, mas falta uma linha de aviso.

## 2. Leis e regras que se aplicam
(Revisão jurídica recomendada.)

| Norma | O que pega no seu caso | Situação |
|---|---|---|
| **LGPD** (13.709/2018) | art. 7 e 9 (base legal e transparência), art. 14 (crianças e adolescentes), art. 18 (direitos, exclusão), art. 37 (registro de operações), art. 41 (encarregado), art. 48 (aviso de incidente) | Política incompleta, exclusão parcial, sem encarregado, sem plano de incidente |
| **ECA Digital** (15.211/2025) | verificação de idade, contas de até 16 anos vinculadas a responsável, dados de verificação não podem ir pra publicidade | Sem checagem de idade |
| **Marco Civil** (12.965/2014) | art. 15 (guardar registros de acesso por 6 meses, se for atividade econômica organizada), art. 19 (remoção por ordem judicial) | Existe denúncia. Falta canal formal e rito |
| **Google Play** | política de privacidade em URL pública, exclusão de conta também fora do app | Pendente |
| **CDC** | classificados e serviços: você diz que não intermedeia pagamento. Mantenha isso explícito. | Texto ok |
| **Eleitoral** | enquetes "consultas populares" perto de eleição podem ser lidas como pesquisa. Rotule como "enquete sem valor científico". | Verificar |

## 3. Estrutura de dados (o que existe e o que recomendo)

**Hoje:** dois armazéns que não se falam.
- Supabase: `auth.users`, `profiles` (público), `profile_private`, `posts`, `comments`, `reactions`, `listings`, `follows`, `blocks`, `reports`, `notifications`, `invites`, `invite_ranking`, `poll_votes`, `daily_votes`, `comment_likes`. O código também chama `photos`, que **não existe** (404).
- D1 (Cloudflare): `events`, `pass`, `copa`, `laco`, `hunt`, `feedback`, `shortl`. Identificados por ID de aparelho.
- Resultado: o mesmo nome e bairro vivem em dois lugares, sem chave comum. É impossível apagar uma pessoa por inteiro.

**Recomendação (simples):**
1. **Uma fonte da verdade para a pessoa:** Supabase. Placar de jogos e ingressos viram tabelas ligadas ao `user_id` (ou apagadas se o jogo acabou).
2. **Medição anonimizada:** `events` sem nome, ID de aparelho com hash e expiração (apagar com mais de 90 dias).
3. **Versionar o schema:** exportar o banco atual para `supabase/migrations/0001_baseline.sql`, e a partir daí toda mudança é um arquivo novo.
4. **Backup:** exportação semanal agendada (ou plano pago antes de crescer).
5. **Remover o que morreu:** tabela `photos` fantasma, SQL 06 e 07, tabelas do Forró e da Copa depois do arquivamento.

## 4. Produto: o que travou a estrutura

1. **Tudo exige login.** Sem conta, o banco responde 401 em tudo, então o visitante **nunca vê o app funcionando**. Ele só vê login, jogo e quiz. Quem clica no link da bio é recebido por um muro.
2. **O login abre com jogo, ingresso e quiz.** Três ganchos antes do botão de entrar. É a "bagunça" que você sentiu.
3. **Peso.** O app carrega 724 KB de código + 581 KB de áudio + 1,17 MB de modelos 3D (cavalo, boi, vaqueiro) + 7 MB de imagens públicas. Numa rede fraca de cidade pequena isso trava. O jogo 3D é só uma parte do app e entra pesado pra todo mundo.
4. **Código antigo.** `src/components` (3.392 linhas da versão 1) ainda é importado por 5 arquivos da v2. Copa, Forró (acabou 15/11), laço e barragem somam mais de 3.000 linhas em eventos que passaram.
5. **Datas fixas** (`event.ts`: 13 a 15/11) e pergunta do dia estática, como você já notou.
6. **Dois produtos com a mesma promessa.** O site de vendas diz "Serviço, venda, vaga e o seu negócio num lugar só". O app abre com jogo. A promessa e o que a pessoa vê não batem.

## 5. Plano

### Esta semana (blindagem, não depende de design)
1. Preencher `legal.ts` com responsável, CPF/CNPJ e e-mail (preciso de você) e corrigir o texto (Supabase, Cloudflare, ID de aparelho, rankings).
2. Publicar Termos e Privacidade em página pública (`/privacidade`, `/termos`) e linkar no login e no rodapé do site de vendas.
3. Checkbox de aceite e data de nascimento (ou "tenho 18 anos ou mais") no cadastro, até decidir o fluxo de menores. **Não coloque QR em escola até isso estar pronto.**
4. Arquivo `_headers` com CSP, HSTS, X-Frame-Options, Referrer-Policy e Permissions-Policy nos dois sites.
5. Worker: rate limit por IP (cabeçalho `CF-Connecting-IP`), Turnstile em `/api/pass`, `/api/score`, `/api/laco`, `/api/feedback`, `/api/short`; trocar o `HUNT_CODE` padrão; filtro de palavrão no `/api/pass`; CORS só para os seus domínios.
6. Resolver o deploy: migrar o app para a conta Cloudflare nova (`girofy.site`), senão não dá pra corrigir nada.
7. Rodar a seção 8 e me enviar o resultado.

### Próximas 3 a 4 semanas (estrutura)
1. Login por link ou código no e-mail (sem senha) e botão do Google só fora do navegador do Instagram.
2. Deixar o visitante **ver** a cidade antes de entrar (feed e serviços em leitura pública, login só para postar ou comentar).
3. Cortar o jogo 3D do pacote principal (carregar sob demanda) e arquivar Copa e Forró.
4. Baseline do schema e migrations versionadas; backup semanal.
5. Ligar os dados do D1 à conta ou apagá-los; criar a rotina de exclusão completa.
6. Encarregado de dados (pode ser você) e plano de incidente de uma página.

## 6. O que está bom
- 0 vulnerabilidades nas dependências.
- Nenhum segredo no código. A chave pública está documentada como pública.
- Banco do app negou tudo sem login (RLS ou permissões no lugar para o visitante).
- Consultas SQL do Worker todas parametrizadas (sem injeção de SQL).
- Sanitização de texto nas entradas (`str()` remove controle e `<>`).
- Exclusão de conta existe e é pedida dentro do app.
- Denúncia anônima de post existe.
- Site de vendas não coleta dado pessoal.

## 7. Riscos que dependem de decisão sua
- Quem é o controlador (você ou a Girofy com CNPJ)? Isso muda o Marco Civil art. 15 e a responsabilidade.
- Vai aceitar menores de 18? Se sim, precisa do fluxo com responsável (ECA Digital). Se não, o mais simples é 18+.
- Vai manter jogos e ingresso no app? Eles são a parte que mais gera dado pessoal e mais código.

## 8. Teste de RLS para você rodar (Supabase SQL Editor, só leitura)

```sql
-- 1. Tabelas do schema public SEM RLS ligado (deve vir vazio)
select c.relname as tabela
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity;

-- 2. Todas as políticas (revise as que usam 'true' ou permitem 'public'/'anon')
select tablename, policyname, roles, cmd, qual, with_check
from pg_policies where schemaname = 'public' order by tablename, cmd;

-- 3. O que o papel 'anon' consegue fazer (deveria ser quase nada)
select table_name, privilege_type
from information_schema.role_table_grants
where grantee = 'anon' and table_schema = 'public' order by 1, 2;

-- 4. Funções SECURITY DEFINER sem search_path fixo (risco de sequestro)
select p.proname, pg_get_function_identity_arguments(p.oid) as args, p.proconfig
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prosecdef and (p.proconfig is null or not exists (select 1 from unnest(p.proconfig) c where c like 'search_path=%'));

-- 5. Quem pode executar cada função
select routine_name, grantee from information_schema.routine_privileges
where routine_schema = 'public' and grantee in ('anon','public') order by 1;

-- 6. Buckets de Storage públicos
select id, name, public from storage.buckets;

-- 7. profile_private: quais colunas guarda e quem lê
select column_name, data_type from information_schema.columns where table_schema = 'public' and table_name = 'profile_private';
```

No painel (Authentication): conferir tamanho mínimo da senha (subir para 8), proteção contra senha vazada, captcha, limite de e-mails, lista de Redirect URLs (só os seus domínios) e se a confirmação de e-mail está ligada.
