/*
 * Every text of the site, in European Portuguese. Tone (brand-joba, docs/voice.md): people looking for work are
 * addressed with "tu", companies formally, and lines meant for everyone are impersonal. Nothing may suggest that
 * there are already vacancies.
 */
export const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'] as const;

export const contactEmail = 'info@joba.pt';

export const ui = {
  meta: {
    title: 'JOBA · Trabalho sazonal e de curta duração',
    description: 'Em breve: trabalho sazonal e de curta duração, com datas marcadas.',
    privacyTitle: 'Política de privacidade · JOBA'
  },
  nav: { how: 'Como vai funcionar', cta: 'Avisem-me' },
  hero: {
    title: 'Trabalho sazonal e\u00a0de curta duração.',
    support: 'Em breve.',
    people: 'Procuro trabalho',
    company: 'Procuro pessoas'
  },
  seasons: {
    title: 'Há trabalho com princípio e fim.',
    support: 'E datas que se sabem à partida.',
    note: 'Exemplos de épocas altas.',
    rows: [
      { name: 'Hotelaria e restauração', when: 'junho a setembro', from: 6, to: 9 },
      { name: 'Eventos', when: 'maio a setembro', from: 5, to: 9 },
      { name: 'Vindima', when: 'agosto e setembro', from: 8, to: 9 },
      { name: 'Comércio e logística', when: 'novembro e dezembro', from: 11, to: 12 }
    ],
    short: 'E há necessidades de poucos dias, que surgem sem aviso.'
  },
  how: {
    title: 'Como vai funcionar',
    hiring: 'A contratação é sempre feita pela própria empresa.',
    people: {
      title: 'Se procuras trabalho',
      steps: [
        { title: 'Vê as vagas', text: 'Por zona e por altura do ano.' },
        { title: 'Escolhe as datas', text: 'Só as que te dão jeito.' },
        { title: 'Candidata-te', text: 'Diretamente à vaga que escolheres.' }
      ]
    },
    company: {
      title: 'Se precisa de pessoas',
      steps: [
        { title: 'Publique a vaga', text: 'Diga o que precisa e onde.' },
        { title: 'Indique as datas', text: 'A época, as semanas ou os dias.' },
        { title: 'Escolha a pessoa', text: 'Entre quem está disponível nessa altura.' }
      ]
    }
  },
  signup: {
    title: 'Avisamos quando abrirmos.',
    audienceLegend: 'Quem está a escrever',
    people: {
      option: 'Procuro trabalho',
      intro: 'Diz-nos quando podes trabalhar.',
      months: 'Em que meses podes trabalhar?',
      area: 'Em que área?',
      done: 'Falta um passo. Abre o e-mail que te enviámos e confirma.'
    },
    company: {
      option: 'Procuro pessoas',
      intro: 'Estamos a preparar a JOBA para as épocas altas. Indique as datas de que precisa.',
      months: 'Em que meses precisa de pessoas?',
      area: 'Para que área?',
      done: 'Falta um passo. Abra o e-mail que enviámos e confirme.'
    },
    name: 'Nome',
    email: 'E-mail',
    companyName: 'Empresa',
    areaHint: 'Cozinha, receção, loja, eventos',
    optional: 'opcional',
    consent: 'Autorizo o uso destes dados para receber o aviso de abertura, conforme a',
    consentLink: 'política de privacidade',
    news: 'Também quero receber novidades da JOBA.',
    submit: 'Avisem-me',
    sending: 'A enviar',
    noscript: 'O formulário precisa de JavaScript. Em alternativa, basta escrever para',
    errors: {
      invalid: 'Falta preencher algum campo, ou o e-mail não está correto.',
      check: 'Não foi possível confirmar o envio. Vale a pena tentar outra vez.',
      failed: `O envio falhou. Em alternativa, basta escrever para ${contactEmail}.`,
      limit: 'Demasiados envios seguidos. Vale a pena tentar daqui a um minuto.'
    }
  },
  confirmed: { title: 'Inscrição confirmada.', text: 'Avisamos quando a JOBA abrir.' },
  // website intro (WebsiteIntro.astro)
  websiteIntro: {
    lines: ['Começa numa data.', 'Acaba noutra.'],
    note: 'Em breve: trabalho sazonal e de curta duração.',
    replay: 'Repetir'
  },
  // website intro, long version (WebsiteIntroLong.astro): sectors and seasons follow the presentation (seasons rows above)
  websiteIntroLong: {
    sectors: ['Hotelaria', 'Restauração', 'Eventos', 'Vindima', 'Comércio', 'Logística'],
    // "|" breaks the line on every screen, "/" only on narrow ones; the first word is the O that becomes the logo
    statement: 'O trabalho /também |tem épocas.',
    headline: ['Trabalho sazonal', 'e de curta duração.'],
    skip: 'Saltar'
  },
  // the brand film for social media and presentations (BrandFilm.astro), 9:16;
  // sectors in calendar order, seasons as in the presentation (seasons rows above)
  brandFilm: {
    sectors: [
      { name: 'Eventos', from: 5, to: 9 },
      { name: 'Hotelaria', from: 6, to: 9 },
      { name: 'Restauração', from: 6, to: 9 },
      { name: 'Vindima', from: 8, to: 9 },
      { name: 'Comércio', from: 11, to: 12 },
      { name: 'Logística', from: 11, to: 12 }
    ],
    closing: ['Trabalho sazonal', 'e de curta duração.'],
    signoff: 'Em breve · joba.pt',
    replay: 'Repetir'
  },
  associations: { text: 'Representa uma associação? Gostaríamos de contar com a vossa associação:' },
  footer: { label: 'Rodapé', area: 'Portugal', privacy: 'Privacidade', contact: 'Contacto' },
  notFound: { title: 'Página não encontrada', back: 'Voltar ao início' }
} as const;

/**
 * Keeps the last two words of a text together, so no word is left alone on the last line.
 * @param text The text.
 * @returns The text with a non-breaking space before the last word.
 */
export const nw = (text: string): string => text.replace(/ (?=[^ ]+$)/, ' ');
