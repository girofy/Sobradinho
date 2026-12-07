# Página /sobre (landing do anúncio)

A página `https://sobradinho.girofy.site/sobre` é servida pelo Worker `sobradinho-site`, que busca
`https://sobradinho-online.pages.dev/` (projeto Cloudflare Pages `sobradinho-online`, envio direto, conta 24c2ebd5...).
O arquivo original tem 1,4 MB (fotos e fontes embutidas) e não está neste repositório.

## O que mudou (07/12)
Antes a página falava só de serviço, venda, vaga e negócio, como app para quem empreende.
Agora abre com o que vale para todo morador: o que tá rolando, o que vai rolar (agenda), quem resolve, desapega, achados e a voz da cidade.
O bloco "Pra quem empreende" continua, só deixou de ser o assunto principal.

## Como está feito
`_worker.js` (modo avançado do Pages) busca a implantação imutável `d7055495` (a página de 27/11) e troca os textos antes de entregar.
Se algo falhar, entrega a página original sem trocar nada.
Também repassa o `?r=` da URL para todos os botões do app: `/sobre?r=ads-1` vira `?r=ads-1`, `?r=ads-1-resolve` etc.
O app grava só 12 caracteres do `r`, então use códigos curtos.

## Estado
- Prévia (branch `preview`): implantação `dee8dd9a`, https://dee8dd9a.sobradinho-online.pages.dev
- Produção: ainda a página antiga (`d7055495`). Para voltar atrás depois de publicar: "Rollback" no Pages para `d7055495`.
- Não apague a implantação `d7055495`: o `_worker.js` depende dela.
