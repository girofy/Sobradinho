# Plano Sobradinho Online: o que testar, como medir, o que matar

## A regra do jogo
Uma ideia só fica se mexer em um destes 3 números. O resto é enfeite.

| Número | O que é | Meta pra validar |
|---|---|---|
| **Compartilhamento por pessoa** | quantos compartilhamentos cada pessoa ativa faz por semana | 1 ou mais |
| **Convertidos por compartilhamento** | de cada link mandado, quantos viram conta | 1 a cada 5 |
| **Volta no dia seguinte** | % de quem entrou ontem e abriu hoje | 30% ou mais |

Se compartilhamento × conversão passar de 1, o app cresce sozinho (cada pessoa traz mais de uma). Abaixo disso, cresce só com esforço seu.

**Pré-requisito (semana 1):** hoje o app não mede nada disso. Primeira tarefa técnica: uma tabela `events` no Supabase (abriu, votou, compartilhou, entrou por link) e uma tela simples com os 3 números. Sem isso a gente fica no achismo.

## Ciclo de teste (toda semana)
1. Escolhe **1 aposta** da lista abaixo.
2. Publica na segunda.
3. Domingo olha os 3 números.
4. Subiu: fica e melhora. Não mexeu: mata sem dó. Ninguém se apega.

## Apostas, em ordem de prioridade

### 1. Resultado na hora + placar do bairro (FEITO, falta medir)
- **Por que funciona:** ver o que a cidade pensa é a recompensa do voto. Bairro contra bairro é identidade.
- **Mede:** compartilhamentos depois do voto.
- **Falta:** rodar o SQL 05 no Supabase.

### 2. Abaixo-assinado do bairro
- **Por que funciona:** indignação, poder e progresso visível. Quem cria sente que a ideia é dela e corre atrás de apoio sozinho.
- **Como:** foto do problema + rua + contador + meta ("com 200 apoios levamos na Câmara e publicamos a resposta"). Cartão pro status: "147 vizinhos já assinaram. Falta você."
- **Primeiro passo:** lançar 1 problema real e cumprir a promessa (levar mesmo e postar a resposta). Promessa cumprida é o que faz a segunda viralizar.

### 3. Aviso urgente (água, luz, animal perdido, documento achado, nota de pesar)
- **Por que funciona:** compartilhar isso ajuda alguém, então não tem vergonha nenhuma. Em cidade pequena, nota de falecimento roda todos os grupos.
- **Como:** tipo de post com botão grande "Mandar no grupo da família", que abre sem login.
- **Primeiro passo:** você ser o primeiro a postar o próximo aviso de falta d'água.

### 4. Pergunta do dia sugerida por morador
- **Por que funciona:** a pessoa vê a pergunta dela com o nome dela e manda pra todo mundo. É o "fazer a ideia ser dela".
- **Como:** campo "sugira a de amanhã", sai com "sugerida por Maria, do Centro".

### 5. Placar semanal dos bairros
- **Por que funciona:** ninguém quer o bairro perdendo. Fecha domingo, gera cartão do campeão.

### 6. Abrir post sem login (modo visitante)
- **Por que funciona:** link do WhatsApp que cai em cadastro morre ali. Ver primeiro, cadastrar pra comentar.
- **Risco:** precisa mexer nas regras de segurança do banco. Fazer com cuidado.

## Aquisição (fora do app, custo zero)
- **Grupos de WhatsApp:** postar o resultado da pergunta do dia como imagem, todo dia, mesmo horário. Conteúdo, nunca "baixa o app".
- **Comércio local:** cartaz com QR "Vota aqui: qual a melhor coxinha de Sobradinho?" no balcão. O comércio ganha divulgação, você ganha gente.
- **Forró do Vaqueiro (13 a 15/11):** enquete ao vivo "qual o melhor show da noite", resultado no telão ou no Instagram da festa.
- **Páginas de Instagram da cidade:** oferecer o resultado da enquete pronto pra elas postarem. Elas precisam de conteúdo, você precisa de alcance.

## O que cortar
- Fundador #, check azul por 10 convites e ranking de convites como argumento principal. Recompensa do app não move ninguém.
- Qualquer texto com "entra pelo meu código".

## Passagem pra sessão nova (copie e cole)
> Projeto Sobradinho Online (React + Vite + Supabase). Anexei o zip Sobradinho-v3-viral.zip com o código.
> 1. Extraia, rode `npm ci --legacy-peer-deps` e `npm run build`.
> 2. Publique a pasta `dist` no Cloudflare Pages, projeto `sobradinho`, usando o token do segredo de rede e a variável CLOUDFLARE_ACCOUNT_ID.
> 3. Depois siga o PLANO-SOBRADINHO.md, começando pela tabela de eventos (pré-requisito) e pela aposta 2 (abaixo-assinado do bairro).
