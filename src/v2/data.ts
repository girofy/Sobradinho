import type { Author, Post, Prefs } from './types';

// Bairros que aparecem nas escolhas. CONFIRA e ajuste para os bairros reais de Sobradinho-BA.
export const HOODS = ['Centro', 'Vila São Joaquim', 'Vila São Francisco', 'Santana', 'Portelinha', 'Beira do Lago', 'Zona rural'];

// Contas da casa: postam conteúdo útil todo dia e são identificadas como Equipe.
export const HOUSE: Author[] = [
  { id: 'h-oficial', name: 'Sobradinho Online', handle: 'sobradinho.online', house: true, verified: true, color: '#2563EB', bio: 'A cidade num lugar só. Conta oficial da equipe.' },
  { id: 'h-agenda', name: 'Agenda Sobradinho', handle: 'agenda', house: true, color: '#EA580C', bio: 'Festa, forró, culto, feira, jogo. Tudo que vai rolar.' },
  { id: 'h-utilidade', name: 'Utilidade Pública', handle: 'utilidade', house: true, color: '#0F766E', bio: 'Telefones, plantão, avisos de água e luz.' },
  { id: 'h-barragem', name: 'Olhar da Barragem', handle: 'olhardabarragem', house: true, color: '#0369A1', bio: 'As fotos mais bonitas da cidade, mandadas por vocês.' },
  { id: 'h-achados', name: 'Achados e Perdidos', handle: 'achados', house: true, color: '#7C3AED', bio: 'Perdeu? Achou? Posta aqui com foto e bairro.' },
  { id: 'h-vagas', name: 'Vagas e Bicos', handle: 'vagas', house: true, color: '#16A34A', bio: 'Trabalho daqui pra gente daqui. Publicar é grátis.' },
];

const H = 3600_000;

export function seedPosts(now: number): Post[] {
  const base = () => ({ reactions: {}, comments: [], shares: 0, myReaction: null });
  return [
    {
      ...base(), id: 's-boasvindas', authorId: 'h-oficial', at: now - 0.2 * H, kind: 'post', pinned: true, photoSlot: 'cidade',
      text: 'Chegou o app da nossa cidade. Aqui você vê o que tá rolando, acha quem resolve, vende, compra e vota no que Sobradinho precisa.\n\nOs 100 primeiros cadastrados viram Fundadores, e o número fica pra sempre no perfil.',
      quickReplies: ['Cheguei! 🙌', 'Bora encher isso aqui', 'Sou do Centro 📍'],
    },
    {
      ...base(), id: 's-antigo', authorId: 'h-oficial', at: now - 0.8 * H, kind: 'post',
      text: 'Mande uma foto antiga de Sobradinho: a praça, a escola, a feira, a Sobradinho de antes da barragem encher. Conta o ano e onde era. Quem se reconhecer, comenta!\n\n#SobradinhoAntigo',
      quickReplies: ['Tenho umas fotos! 📷', 'Lembro disso aí', 'Vou perguntar pra minha avó'],
    },
    {
      ...base(), id: 's-forro', authorId: 'h-agenda', at: now - 1.5 * H, kind: 'event',
      text: '22º Forró do Vaqueiro: 13, 14 e 15 de novembro. Prepara a bota! Toque em "Eu vou" e chame sua turma.',
      quickReplies: ['Eu vou! 🤠', 'Quem vai comigo?', 'Já tô ensaiando o xote'],
    },
    {
      ...base(), id: 's-foto', authorId: 'h-barragem', at: now - 3 * H, kind: 'post', photoSlot: 'barragem',
      text: 'Desafio da semana: mande sua melhor foto da barragem ou do lago. A mais curtida vira a capa do app por 7 dias, com seu nome.',
      quickReplies: ['Vou mandar a minha 📸', 'Pôr do sol daqui é outro nível'],
    },
    {
      ...base(), id: 's-telefones', authorId: 'h-utilidade', at: now - 5 * H, kind: 'post',
      text: 'Guarde estes números:\n🚑 SAMU 192\n🚓 Polícia Militar 190\n🚒 Bombeiros 193\n\nFalta algum número da cidade? Comente aqui que a gente confere e fixa na aba Cidade.',
      quickReplies: ['Salvei ✅', 'Falta o do hospital'],
    },
    {
      ...base(), id: 's-vagas', authorId: 'h-vagas', at: now - 8 * H, kind: 'post', photoSlot: 'trabalho',
      text: 'Tem vaga no seu comércio ou faz bico (pedreiro, diarista, manicure, frete)? Publique de graça em Cidade > Serviços. Quem contrata aqui é vizinho.',
      quickReplies: ['Faço frete 🚚', 'Tô procurando trabalho'],
    },
    {
      ...base(), id: 's-achados', authorId: 'h-achados', at: now - 20 * H, kind: 'post', photoSlot: 'achados',
      text: 'Perdeu documento, chave, bicho de estimação? Achou alguma coisa? Poste aqui com foto e bairro. Cidade pequena resolve rápido quando todo mundo vê.',
      quickReplies: ['Boa iniciativa 👏'],
    },
    {
      ...base(), id: 's-bairros', authorId: 'h-oficial', at: now - 26 * H, kind: 'poll',
      text: 'Guerra dos bairros: qual bairro vai chamar mais gente pro app essa semana?',
      poll: { question: 'Qual bairro chama mais gente?', unlockAt: 50, options: HOODS.slice(0, 4).map((h, i) => ({ id: `b${i}`, text: h, votes: 0 })) },
    },
  ];
}

// Pergunta do dia: 1 toque, sem precisar postar nada. Ideal para quem é tímido.
// Mistura de "Treta do dia" (opinião forte, gera debate e compartilhamento) com consulta popular (dado pra prefeitura).
// Regra: polêmica sobre gosto e cidade, nunca sobre pessoa, religião, cor ou partido.
export const DAILY_QUESTIONS: { q: string; options: string[]; kicker: string }[] = [
  { kicker: 'Treta do dia', q: 'Espetinho sem farofa não é espetinho.', options: ['Verdade absoluta', 'Farofa é opcional', 'Vinagrete é que manda', 'Nem como espetinho'] },
  { kicker: 'Pergunta da cidade', q: 'O que mais falta em Sobradinho hoje?', options: ['Lazer pra juventude', 'Emprego', 'Saúde', 'Evento todo mês'] },
  { kicker: 'Resolve', q: 'Qual serviço você mais precisa e nunca acha quem faça?', options: ['Eletricista', 'Mecânico', 'Diarista', 'Frete'] },
  { kicker: 'Treta do dia', q: 'Quem nunca tomou banho no lago não é sobradinhense de verdade.', options: ['Verdade', 'Exagero', 'Tenho medo do lago', 'Prefiro piscina'] },
  { kicker: 'E se...', q: 'Se faltar luz por 3 dias, o que você faz primeiro?', options: ['Compro água e comida', 'Carrego tudo que der', 'Chamo os vizinhos', 'Durmo e deixo rolar'] },
  { kicker: 'Treta do dia', q: 'Domingo sem churrasco não é domingo.', options: ['Verdade', 'Depende do bolso', 'Domingo é de descansar', 'Prefiro peixe do lago'] },
  { kicker: 'Pergunta da cidade', q: 'Como você fica sabendo do que acontece na cidade?', options: ['Grupo de WhatsApp', 'Instagram', 'Rádio', 'Boca a boca'] },
  { kicker: 'Treta do dia', q: 'Bom dia com imagem de flor no grupo: você manda ou ignora?', options: ['Mando sempre', 'Ignoro', 'Só pra família', 'Saio do grupo'] },
  { kicker: 'Pergunta da cidade', q: 'Emprego em Sobradinho: como está?', options: ['Difícil demais', 'Só com indicação', 'Depende da área', 'Tem, mas paga pouco'] },
  { kicker: 'Treta do dia', q: 'Ventilador ou ar-condicionado: o que salva do calor?', options: ['Ventilador, sempre', 'Ar-condicionado', 'Banho de lago', 'Sombra e água gelada'] },
  { kicker: 'Resolve', q: 'Você já comprou ou vendeu algo usado por WhatsApp?', options: ['Já, várias vezes', 'Só comprei', 'Só vendi', 'Tenho medo de golpe'] },
  { kicker: 'Pergunta da cidade', q: 'Se a cidade ganhasse uma coisa amanhã, qual seria?', options: ['Cinema', 'Praça nova', 'Wi-fi grátis na praça', 'Feira cultural'] },
  { kicker: 'Treta do dia', q: 'Pior coisa de Sobradinho: o calor, a falta de lazer ou a fofoca?', options: ['O calor', 'Falta de lazer', 'A fofoca', 'Nada, aqui é perfeito'] },
  { kicker: 'Treta do dia', q: 'Cidade pequena, todo mundo se conhece. Isso é...', options: ['Bom', 'Ruim', 'Depende do dia', 'Fofoca garantida'] },
  { kicker: 'E se...', q: 'Você tem água guardada em casa pra 3 dias?', options: ['Tenho de sobra', 'Mais ou menos', 'Nem pensei nisso', 'Moro com a caixa cheia'] },
  { kicker: 'Treta do dia', q: 'Paredão, vaquejada ou pé de serra: o que mais anima Sobradinho?', options: ['Paredão', 'Vaquejada', 'Forró pé de serra', 'Tudo junto'] },
  { kicker: 'Pergunta da cidade', q: 'Você pretende ficar em Sobradinho nos próximos 5 anos?', options: ['Vou ficar', 'Penso em sair', 'Já estou de saída', 'Volto depois'] },
  { kicker: 'Treta do dia', q: 'Quem manda no grupo do bairro?', options: ['O fofoqueiro', 'O vendedor', 'O do bom dia', 'Eu, claro'] },
  { kicker: 'Resolve', q: 'Você indicaria hoje um profissional da cidade pra um amigo?', options: ['Indicaria sim', 'Já indiquei', 'Não conheço nenhum', 'Só pagando'] },
  { kicker: 'Treta do dia', q: 'Melhor hora do dia em Sobradinho:', options: ['Manhã cedo', 'Fim de tarde', 'Noite', 'Madrugada'] },
  { kicker: 'Pergunta da cidade', q: 'O que você faria com R$ 100 mil na cidade?', options: ['Abrir um negócio', 'Comprar um terreno', 'Investir em estudo', 'Fazer uma festa'] },
  { kicker: 'Treta do dia', q: 'Almoço de domingo: o que não pode faltar?', options: ['Carne de sol', 'Galinha caipira', 'Feijoada', 'Peixe do lago'] },
  { kicker: 'E se...', q: 'Sem internet por um dia inteiro, você aguenta?', options: ['Tranquilo', 'Sofro', 'Fico doido', 'Vou pra rua'] },
];
export const DAILY_UNLOCK_AT = 30;

export function todayKey(d = new Date()): string {
  // dia no horário da Bahia (e não em UTC, que virava às 21h)
  return d.toLocaleDateString('en-CA', { timeZone: 'America/Bahia' });
}
export function dailyFor(key: string) {
  const days = Math.floor(new Date(key).getTime() / 86_400_000);
  return DAILY_QUESTIONS[days % DAILY_QUESTIONS.length];
}

// Só entra número com fonte. Nacionais: serviços públicos de 3 dígitos. Coelba: canais oficiais da Neoenergia.
export const UTILITY: { group: string; items: { label: string; phone?: string; note?: string }[] }[] = [
  { group: 'Emergência', items: [
    { label: 'SAMU', phone: '192', note: 'Alguém passou mal ou se machucou' },
    { label: 'Polícia Militar', phone: '190', note: 'Perigo acontecendo agora' },
    { label: 'Bombeiros', phone: '193', note: 'Fogo, afogamento, resgate' },
    { label: 'Defesa Civil', phone: '199', note: 'Alagamento, risco de desabar' },
  ] },
  { group: 'Pedir ajuda', items: [
    { label: 'Violência contra a mulher', phone: '180', note: 'Denúncia e orientação, 24 horas. Se o perigo é agora, ligue 190' },
    { label: 'Criança ou idoso em risco', phone: '100', note: 'Disque Direitos Humanos' },
    { label: 'Precisando conversar', phone: '188', note: 'CVV, apoio emocional, 24 horas' },
  ] },
  { group: 'Faltou luz', items: [
    { label: 'Coelba', phone: '116', note: 'Falta de energia ou fio caído, 24 horas' },
  ] },
];

export const SERVICE_CATEGORIES = ['Reformas', 'Elétrica', 'Faxina', 'Frete', 'Beleza', 'Aulas', 'Comida', 'Outros'];
export const CLASSIFIED_CATEGORIES = ['Desapego', 'Celular e eletrônicos', 'Casa', 'Veículos', 'Imóveis', 'Moda', 'Outros'];

export const DEFAULT_PREFS: Prefs = {
  notifComments: true, notifReactions: true, notifCity: true, notifEvents: true,
  privateWhatsapp: false, showHood: true, haptics: true, sounds: true, reduceMotion: false, dataSaver: false,
};
