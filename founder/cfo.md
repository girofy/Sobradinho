# Nota do CFO (leia primeiro)

**Aviso:** preço, ritmo de vendas e custos são ESTIMATIVAS do operador, nenhum foi confirmado por cliente ou fornecedor
(veja `cfo-sources.md`). Valores em reais; a ferramenta imprime `$`. A ferramenta arredonda "por dia" para inteiro, então onde
ela mostra "1 por dia" o certo é: **break-even = R$ 304 de custo fixo / R$ 47 de contribuição = 6,5, ou seja 7 negócios pagantes por mês**
(0,22 por dia). Conta feita à mão sobre os mesmos números do arquivo.

- **A margem:** cada destaque de R$ 49 deixa R$ 47 depois da taxa e do atendimento (96%). No plano de 15 negócios pagantes, a margem do
  ano de pleno ritmo é 55% (R$ 402 de lucro em R$ 735 de receita por mês).
- **A linha a vigiar:** o ritmo de vendas, que é um chute. Com 20% menos vendas o lucro do ano 1 cai de R$ 1.434 para R$ 419 (tabela abaixo).
  O custo que pesa é o impulsionamento (R$ 300 dos R$ 304 fixos). Ele compra audiência, não venda: se a audiência não vira cliente, o
  projeto é um custo de ~R$ 300 por mês.
- **Caixa:** o fundo do poço é R$ 833 (mês 4). O dinheiro investido volta no mês 9, se o chute de vendas se confirmar.
- **Três formas de melhorar:** (1) impulsionar só o vídeo que já mostrou tração orgânica, e não de forma contínua. Cortar o gasto pela
  metade (R$ 150) leva o break-even a ~4 negócios por mês (R$ 154 / R$ 47, conta à mão). (2) Subir o preço de R$ 49 para R$ 59 aumenta a
  contribuição por negócio de R$ 47 para R$ 57 (conta à mão; não rodei o cenário na ferramenta, e preço acima disso precisa de teste).
  (3) Vender pacote de 3 meses à vista para antecipar caixa (não modelado).
- **Condições do board:** não há `founder/board.md`; não foi rodado.
- **Antes de gastar:** venda 3 destaques para comércios de verdade. É o teste que torna esses números reais. Um contador deve conferir a
  estrutura (MEI/CNPJ) e os impostos antes de receber dinheiro.

---

# Unit economics: Sobradinho Online (destaque pago de negócio local, HIPOTESE a testar)

Every number below comes from the input file. Nothing is looked up or guessed.

## One negocio-mes em destaque

| line | per negocio-mes em destaque |
| --- | ---: |
| Price | $49.00 |
| Taxa de pagamento (Pix/cartao, estimativa ~3%) | -$1.50 |
| Atendimento por WhatsApp (tempo do dono, estimativa) | -$0.50 |
| **Contribution** (what each negocio-mes em destaque leaves to pay the fixed costs) | **$47.00** (96%) |

## The margin that matters

Fixed costs: $304 a month (Impulsionamento no Instagram, R$ 10/dia (estimativa) $300, Dominio .com.br (~R$ 42/ano, estimativa) $4, Cloudflare + Supabase (planos gratis hoje) $0).

- **Break-even: 1 negocio-mes em destaques a day.** Below that you lose money every month.
- **Profit margin at your plan** (0 a day): **55%** of every sale, after every cost.

## Year 1, month by month

| month | negocio-mes em destaques a day | revenue | profit | cumulative (after $42 startup) |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 0 | $0 | -$304 | -$346 |
| 2 | 0 | $49 | -$257 | -$602 |
| 3 | 0 | $147 | -$162 | -$765 |
| 4 | 0 | $245 | -$68 | -$833 |
| 5 | 0 | $343 | $25 | -$808 |
| 6 | 0 | $441 | $120 | -$688 |
| 7 | 0 | $539 | $214 | -$474 |
| 8 | 0 | $637 | $307 | -$167 |
| 9 | 0 | $686 | $355 | $188 |
| 10 | 0 | $735 | $402 | $589 |
| 11 | 0 | $735 | $402 | $991 |
| 12 | 0 | $735 | $402 | $1,392 |

- **Year 1 operating profit: $1,434** on $5,292 of revenue.
- After the $42 startup spend: $1,392.
- Startup money earned back: month 9.
- Cash you need before it pays for itself: **$833**.

## What if

| scenario | margin at plan | break-even a day | year 1 profit |
| --- | ---: | ---: | ---: |
| Base plan | 55% | 1 | $1,434 |
| Price -10% | 50% | 1 | $905 |
| Volume -20% | 44% | 1 | $419 |
| Unit costs +15% | 54% | 1 | $1,402 |

No red flags in these numbers. They are only as good as the inputs: check every cost against a real quote.
