/** Notas das versões (mais recente primeiro). */
export const RELEASES: { version: string; date: string; features: string[]; improvements: string[]; fixes: string[] }[] = [
  {
    version: '1.0.5', date: '2026-12-19',
    features: [
      'Escolha a língua de estudo: Russo, Alemão ou Inglês. Cada língua mostra só as próprias listas',
      'Botão no topo da tela Estudar para trocar de língua; também em Ajustes',
      'Com conta, a língua escolhida vale no app e no site',
    ],
    improvements: ['Colar tabela aceita colunas Alemão ou Inglês'],
    fixes: [],
  },
  {
    version: '1.0.4', date: '2026-12-19',
    features: [
      'Conheço / não conheço (aba Progresso): separe as palavras novas antes de estudar. As que você conhece começam na caixa 4 e voltam em 7 dias para confirmar',
      'Excluir lista também com conta: a lista sai do app e do site',
    ],
    improvements: ['O estudo continua igual: 5 alternativas, nos dois sentidos'],
    fixes: [],
  },
  {
    version: '1.0.3', date: '2026-12-19',
    features: [],
    improvements: [],
    fixes: ['Palavra sem tradução não aparece mais no app'],
  },
  {
    version: '1.0.2', date: '2026-12-16',
    features: [
      'Nova pergunta "Complete a frase do vídeo" para palavras já firmes: escolha a forma certa da palavra na frase',
    ],
    improvements: [
      'Errar desce 2 caixas em vez de voltar ao começo: um deslize numa palavra bem sabida custa pouco',
      'As revisões variam alguns dias para não vencerem todas no mesmo dia',
    ],
    fixes: [],
  },
  {
    version: '1.0.1', date: '2026-12-16',
    features: [
      'Entrar com Google: as listas do site aparecem no app e o progresso volta para o site',
      'Botão "Abrir o site" nos Ajustes, para importar listas',
    ],
    improvements: [],
    fixes: [],
  },
  {
    version: '1.0.0', date: '2026-12-15',
    features: [
      'Perguntas com 5 alternativas nos dois sentidos: russo → português e português → russo',
      'Frase do vídeo e notas de gramática logo depois de cada resposta',
      'Repetição em caixas: o que você erra volta na mesma sessão e no dia seguinte',
      'Leitura das palavras e frases em russo, com velocidade normal e devagar',
      'Lembrete diário ou semanal, que não aparece se você já estudou no dia',
      'Colar a tabela do Google Docs ou do Word direto no app',
    ],
    improvements: ['Funciona sem internet; com login Google, sincroniza com o site'],
    fixes: [],
  },
];
