# Slovo

App de vocabulário de russo (e outras línguas): perguntas com 5 alternativas nos dois sentidos,
frase do vídeo depois da resposta, repetição em caixas, voz em russo e lembrete diário ou semanal.

*Uma palavra por vez, para sempre. / One word at a time, for good.*

Desenvolvido por Eduardo Garcia - 2026

## Estrutura

- `apps/mobile` — app Android (Expo + expo-router)
- `packages/core` — regras compartilhadas: leitura da tabela colada, caixas, sessão, alternativas, tema
- `supabase/migrations` — banco (o Lovable cria a partir do prompt 2)
- `lovable/PROMPTS-LOVABLE.md` — prompts do site no Lovable
- `mockups/` — mockups aprovados (Modelo A colorido)
- `prints/` — prints das telas do app

## Comandos

```bash
npm install
npm test            # testes das regras (caixas, sessão, alternativas, tabela)
npm run typecheck
npm run mobile      # abre o Expo
```

## Ligar o app ao site (Lovable Cloud)

Depois do prompt 6 do Lovable, preencha `SUPABASE_URL` e `SUPABASE_PUBLISHABLE_KEY` em
`packages/core/src/constants.ts`. Sem isso, o app funciona só no modo sem conta.

## Publicar uma versão (APK)

Uma vez só:
1. Criar o repositório **público** `edu-poliglota/slovo-releases` (vazio). O app procura versões novas nele.
2. Em Settings → Secrets and variables → Actions deste repositório, cadastrar:
   - `EXPO_TOKEN` (pode ser o mesmo do Syntaxa)
   - `RELEASES_TOKEN` (token do GitHub com escrita em `edu-poliglota/slovo-releases`)

A cada versão: publicar um release com a tag `vX.Y.Z`. O GitHub Actions gera o APK, anexa ao
release e publica em `slovo-releases`. Notas da versão em `packages/core/src/releases.ts`.
