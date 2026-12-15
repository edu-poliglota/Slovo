/** Provérbios russos conhecidos, com tradução. Um por dia na tela Estudar. */
export const QUOTES: { ru: string; pt: string }[] = [
  { ru: 'Повторе́ние — мать уче́ния.', pt: 'A repetição é a mãe do aprendizado.' },
  { ru: 'Ти́ше е́дешь — да́льше бу́дешь.', pt: 'Quem vai devagar vai longe.' },
  { ru: 'Век живи́ — век учи́сь.', pt: 'Viva e aprenda a vida inteira.' },
  { ru: 'Терпе́ние и труд всё перетру́т.', pt: 'Paciência e trabalho vencem tudo.' },
  { ru: 'Глаза́ боя́тся, а ру́ки де́лают.', pt: 'Os olhos têm medo, mas as mãos fazem.' },
  { ru: 'Учи́ться никогда́ не по́здно.', pt: 'Nunca é tarde para aprender.' },
  { ru: 'Без труда́ не вы́ловишь и ры́бку из пруда́.', pt: 'Sem esforço não se tira nem um peixinho do lago.' },
];
export function quoteOfDay(date = new Date()) {
  const day = Math.floor(date.getTime() / 86400000);
  return QUOTES[day % QUOTES.length];
}
