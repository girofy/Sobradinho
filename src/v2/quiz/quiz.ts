// "Que tipo de sobradinhense é você?": teste curto, sem cadastro, que termina num cartão para compartilhar.
// Funciona 100% no aparelho (sem banco). O link do cartão abre direto no teste.
import { downloadFile, quizCard } from '../shareCard';
import { encodePayload, shortRef, track } from '../track';

export type TypeKey = 'guardiao' | 'forro' | 'radio' | 'resolve' | 'feira' | 'raiz';

export interface QuizType { key: TypeKey; emoji: string; title: string; tagline: string; traits: string[]; grad: string }

export const TYPES: Record<TypeKey, QuizType> = {
  guardiao: {
    key: 'guardiao', emoji: '🌅', title: 'Guardião da Barragem', grad: 'from-sky-500 to-indigo-600',
    tagline: 'Você acha paz onde muita gente nem procura: no pôr do sol do lago. A cidade corre, você observa e dá valor.',
    traits: ['Calmo por fora, sábio por dentro', 'Tem sempre a melhor foto do entardecer', 'Quem tá estressado liga pra você'],
  },
  forro: {
    key: 'forro', emoji: '🪗', title: 'Forrozeiro de Carteirinha', grad: 'from-orange-500 to-rose-500',
    tagline: 'Onde tem sanfona, você já tá na frente. Pra você o fim de semana não começa: ele explode.',
    traits: ['Chega cedo e é o último a sair', 'Sabe a música e o passo', 'Convida a cidade inteira pro forró'],
  },
  radio: {
    key: 'radio', emoji: '📣', title: 'Rádio-Peão Ambulante', grad: 'from-violet-500 to-fuchsia-500',
    tagline: 'Quando a notícia cai no grupo, você já sabia. A informação da cidade passa por você primeiro.',
    traits: ['A novidade chega primeiro no seu zap', 'Conhece todo mundo e a família toda', 'Se você não viu, não aconteceu'],
  },
  resolve: {
    key: 'resolve', emoji: '🛠️', title: 'Resolve-Tudo', grad: 'from-blue-500 to-cyan-500',
    tagline: '"Tem um cara que faz isso" é a sua frase. Você é a agenda de contatos da cidade.',
    traits: ['Sempre conhece quem resolve', 'Ajuda antes de pedirem', 'Seu contato vale ouro'],
  },
  feira: {
    key: 'feira', emoji: '🛒', title: 'Rei da Feira', grad: 'from-emerald-500 to-lime-500',
    tagline: 'Você escolhe a fruta pelo cheiro e sabe quem vende mais barato. Nada passa pelo seu olho de feirante.',
    traits: ['Pechincha com simpatia', 'Sabe o dia certo de cada coisa', 'Nunca volta com a sacola vazia'],
  },
  raiz: {
    key: 'raiz', emoji: '🏡', title: 'Sobradinhense Raiz', grad: 'from-amber-500 to-orange-700',
    tagline: 'Você lembra de como era antes e tem orgulho de como a cidade cresceu. Memória viva de Sobradinho.',
    traits: ['Conta cada história com detalhe', 'Todo mundo é parente de alguém que você conhece', 'Guardião da nossa história'],
  },
};

export const QUESTIONS: { q: string; a: { t: string; k: TypeKey }[] }[] = [
  { q: 'Sábado de manhã cedo. Cadê você?', a: [
    { t: 'Na feira, atrás do melhor preço', k: 'feira' },
    { t: 'Na beira do lago, de café na mão', k: 'guardiao' },
    { t: 'Na padaria, já sabendo de tudo', k: 'radio' },
    { t: 'Na casa dos meus pais, café reforçado', k: 'raiz' },
  ] },
  { q: 'Vai ter um evento na cidade. Qual é o seu papel?', a: [
    { t: 'Primeiro a chegar, último a sair', k: 'forro' },
    { t: 'Eu que aviso o grupo todo', k: 'radio' },
    { t: 'Eu que resolvo o que faltar', k: 'resolve' },
    { t: 'Vou, tiro foto e fico de boa', k: 'guardiao' },
  ] },
  { q: 'O que mais tem no seu celular?', a: [
    { t: 'Grupos de WhatsApp da cidade', k: 'radio' },
    { t: 'Contato de gente que resolve tudo', k: 'resolve' },
    { t: 'Playlist de forró', k: 'forro' },
    { t: 'Foto de pôr do sol', k: 'guardiao' },
  ] },
  { q: 'Alguém pergunta: "alguém indica um eletricista?"', a: [
    { t: 'Mando o contato na hora', k: 'resolve' },
    { t: 'Marco meia cidade na resposta', k: 'radio' },
    { t: 'Sei quem faz mais em conta', k: 'feira' },
    { t: 'Conheço a família dele há anos', k: 'raiz' },
  ] },
  { q: 'O que não pode faltar no seu fim de semana?', a: [
    { t: 'Sanfona tocando', k: 'forro' },
    { t: 'Comida boa, de preferência da feira', k: 'feira' },
    { t: 'Um tempo olhando o lago', k: 'guardiao' },
    { t: 'Prosa com os mais antigos', k: 'raiz' },
  ] },
  { q: 'Aparece uma foto antiga da cidade. Você...', a: [
    { t: 'Reconheço cada esquina e conto a história', k: 'raiz' },
    { t: 'Mando pra todo mundo no grupo', k: 'radio' },
    { t: 'Fico olhando um tempão', k: 'guardiao' },
    { t: 'Já lembro da feira daquele tempo', k: 'feira' },
  ] },
  { q: 'Seu maior orgulho de Sobradinho?', a: [
    { t: 'O lago e o pôr do sol', k: 'guardiao' },
    { t: 'A festa e o forró', k: 'forro' },
    { t: 'O povo que se ajuda', k: 'resolve' },
    { t: 'A nossa história', k: 'raiz' },
  ] },
];

/** Tipo que mais apareceu. Empate: vale o que foi escolhido por último entre os empatados. */
export function scoreQuiz(picks: TypeKey[]): TypeKey {
  const n: Partial<Record<TypeKey, number>> = {};
  picks.forEach((k) => { n[k] = (n[k] ?? 0) + 1; });
  const max = Math.max(...Object.values(n).map((v) => v ?? 0));
  for (let i = picks.length - 1; i >= 0; i--) if (n[picks[i]] === max) return picks[i];
  return picks[picks.length - 1];
}

const K_RESULT = 'so_quiz_v1';
const K_GO = 'so_go_quiz';
const K_REF = 'sobradinho_referred_by_v1';

export function readQuiz(): TypeKey | null {
  try { const v = localStorage.getItem(K_RESULT) as TypeKey | null; return v && v in TYPES ? v : null; } catch { return null; }
}
export function saveQuiz(k: TypeKey) { try { localStorage.setItem(K_RESULT, k); } catch { /* ok */ } }

/** Se o link veio com ?q=1, guarda "abrir o teste" e limpa a URL. */
export function captureQuizFlag() {
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has('q')) return;
    url.searchParams.delete('q');
    window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    sessionStorage.setItem(K_GO, '1');
  } catch { /* ok */ }
}
export function wantsQuiz(): boolean { try { return sessionStorage.getItem(K_GO) === '1'; } catch { return false; } }
export function clearQuizFlag() { try { sessionStorage.removeItem(K_GO); } catch { /* ok */ } }

/** Link do teste. Leva o código de quem compartilhou (ou de quem convidou essa pessoa, mantendo a corrente). */
export function quizLink(code?: string, who?: { n: string; k: TypeKey }): string {
  const u = new URL(`${window.location.origin}${import.meta.env.BASE_URL}`);
  let c = code || '';
  if (!c) { try { c = localStorage.getItem(K_REF) || ''; } catch { c = ''; } }
  if (c) u.searchParams.set('c', c);
  u.searchParams.set('q', '1');
  u.searchParams.set('r', shortRef());
  if (who) u.searchParams.set('x', encodePayload({ t: 'quiz', n: who.n.trim().split(' ')[0], h: '', k: who.k }));
  return u.toString();
}

export async function shareQuiz(k: TypeKey, name: string, code: string): Promise<'shared' | 'copied' | 'failed'> {
  const t = TYPES[k];
  const url = quizLink(code, { n: name, k });
  const text = `Fiz o teste "Que tipo de sobradinhense é você?" e saí ${t.emoji} ${t.title}. Aposto que você não sai igual 😏 Faz aí, leva 1 minuto:`;
  try {
    const file = await quizCard({ name, emoji: t.emoji, title: t.title, tagline: t.tagline, traits: t.traits, code });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], text: `${text} ${url}` });
      track('share', { surface: 'quiz', via: 'native' });
      return 'shared';
    }
    if (navigator.share) {
      await navigator.share({ title: 'Sobradinho Online', text, url });
      track('share', { surface: 'quiz', via: 'native' });
      return 'shared';
    }
    await navigator.clipboard.writeText(`${text} ${url}`);
    track('share', { surface: 'quiz', via: 'copy' });
    return 'copied';
  } catch { return 'failed'; }
}

export async function saveQuizImage(k: TypeKey, name: string, code: string) {
  const t = TYPES[k];
  downloadFile(await quizCard({ name, emoji: t.emoji, title: t.title, tagline: t.tagline, traits: t.traits, code }));
}
