# opus2mp3

**Transforme áudios do WhatsApp em MP3 em um segundo, direto no navegador — e mande para a transcrição.**

O WhatsApp guarda as mensagens de voz em `.opus`, um formato que muitos apps de transcrição não aceitam. O opus2mp3 resolve esse passo chato: você cola ou arrasta o áudio, ele vira um `.mp3` leve e já é baixado, pronto para jogar no [Handy](https://handy.computer) (ou em qualquer outro app) e transcrever com o modelo que você preferir.

Tudo acontece no seu computador. Nenhum áudio é enviado para servidor algum.

## Como usar

**No PC (o jeito mais rápido)**

1. No WhatsApp Desktop, clique com o botão direito no áudio → **Compartilhar** → **Copiar**.
2. Abra o opus2mp3 e aperte **Ctrl + V**.
3. Pronto: o MP3 é convertido e baixado automaticamente.

Também dá para **arrastar o arquivo** para qualquer lugar da janela ou **clicar para escolher** um `.opus`/`.ogg` salvo.

**No Android**

Instale o app pelo Chrome ("Adicionar à tela inicial"). Ele passa a aparecer no menu **Compartilhar** — compartilhe o áudio do WhatsApp com o opus2mp3 e a conversão começa sozinha.

## O que ele faz

- 🎧 **Ouça antes e depois** — toque o original e o MP3 lado a lado para comparar.
- ⚙️ **Ajuste a saída** — mono ou estéreo, bitrate e taxa de amostragem. Suas escolhas ficam salvas.
- ⚡ **Rápido de verdade** — uma mensagem de voz típica converte em menos de um segundo.
- 📴 **Funciona offline** — depois da primeira visita, nem precisa de internet.
- 🌗 **Tema claro e escuro**, seguindo o seu sistema.
- 🔒 **Privado** — sem upload, sem conta, sem analytics.

## Configurações do MP3

| Opção | Padrão | Quando mudar |
|---|---|---|
| Canais | **Mono** | Voz do WhatsApp já é mono. Use estéreo só se o app de destino exigir. |
| Bitrate | **64 kbps** | Já sobra qualidade para voz (o WhatsApp grava a ~16–32 kbps). Aumente só para arquivos que não são voz. |
| Amostragem | **48 kHz** | 44,1 kHz é a opção mais compatível; 16 kHz gera arquivos menores (máx. 128 kbps). |
| Baixar automaticamente | **Ligado** | Desligue se preferir ouvir antes de baixar. |

Com o padrão, um minuto de áudio vira um MP3 de ~470 KB.

## Perguntas frequentes

**Meus áudios vão para algum lugar?**
Não. A conversão roda inteira no navegador (Web Audio + um encoder MP3 em WebAssembly). Você pode até desligar a internet e continuar usando.

**Colei com Ctrl+V e apareceu um erro.**
O app mostra o que encontrou na área de transferência. Confira se usou **Compartilhar → Copiar** no WhatsApp Desktop (copiar texto ou o link da mensagem não funciona).

**Quais navegadores funcionam?**
Chrome, Edge e Firefox. O navegador precisa saber ler Ogg Opus, que é o caso dos três.

**Tem limite de tamanho?**
100 MB por arquivo — muito além de qualquer mensagem de voz.

---

## Para desenvolvedores

### Stack

- **UI:** Svelte 5 (runes), Tailwind CSS v4, [shadcn-svelte](https://shadcn-svelte.com) (bits-ui), ícones Lucide
- **Conversão:** `decodeAudioData` da Web Audio API para decodificar + [wasm-media-encoders](https://github.com/arseneyr/wasm-media-encoders) (LAME, ~130 KB de wasm) num Web Worker para codificar
- **PWA:** Service Worker (cache offline + Share Target), Web App Manifest, Web Share API
- **Build/runtime:** [Bun](https://bun.sh) 1.3+ e Vite 8, TypeScript — não precisa de Node.js

### Rodando localmente

```bash
bun install
bun run dev        # http://localhost:5173
bun run check      # checagem de tipos (svelte-check)
bun run build      # checa tipos e gera dist/
bun run preview    # serve o dist/ localmente
bun run format     # prettier
```

O service worker só é registrado no build de produção (`bun run preview`).

Para adicionar componentes do shadcn-svelte: `bunx shadcn-svelte@latest add <componente>`.
Ícone: `bun run make-icon-svg` gera os SVGs em `assets/icons/` ("mp3" em JetBrains Mono, convertido em contornos) e `bun run generate-icons` gera os PNGs em `public/assets/icons/`.

### Estrutura

```
├── index.html                      # Shell HTML (monta o app em #app)
├── public/                         # Copiado como está para dist/
│   ├── _headers                    # Headers do Cloudflare Pages (cache, CSP, segurança)
│   ├── manifest.json               # PWA manifest (inclui share_target)
│   ├── sw.js                       # Service Worker
│   └── assets/icons/               # Ícones PWA
├── src/
│   ├── main.ts                     # Entry point
│   ├── App.svelte                  # Layout, drag & drop e Ctrl+V na janela
│   ├── app.css                     # Tailwind v4 + tema shadcn + fontes
│   └── lib/
│       ├── audio/
│       │   ├── converter.ts        # Decodificação + orquestração
│       │   └── encoder.worker.ts   # Encoder MP3 (LAME wasm) em Web Worker
│       ├── conversion.svelte.ts    # Estado do fluxo de conversão (runes)
│       ├── settings.svelte.ts      # Configurações do MP3 (runes + localStorage)
│       ├── clipboard.ts            # Leitura de áudio colado (Ctrl+V)
│       ├── files.ts                # Validação, formatação, download
│       ├── pwa.ts                  # Service worker, Share Target, Web Share
│       └── components/
│           ├── app/                # Componentes do app (DropZone, AudioPlayer, Wordmark, ...)
│           └── ui/                 # Componentes shadcn-svelte (gerados pelo CLI)
├── assets/icons/                   # SVGs fonte do ícone
├── scripts/
│   ├── make-icon-svg.ts            # Gera os SVGs do ícone (fontkit)
│   └── generate-icons.ts           # Gera os PNGs do ícone (sharp)
├── wrangler.toml                   # Config do Cloudflare Pages
└── vite.config.ts
```

O build usa caminhos relativos (`base: './'`), então o mesmo `dist/` funciona na raiz de um domínio ou em uma subpasta. O `dist/` não é versionado: a Cloudflare gera o build a cada push.

### Deploy no Cloudflare Pages

**Opção A — integração com o Git (recomendado).** No painel da Cloudflare: *Workers & Pages → Create → Pages → Connect to Git*, escolha o repositório e use:

| Campo | Valor |
|---|---|
| Framework preset | None |
| Build command | `bun install --frozen-lockfile && bun run build` |
| Build output directory | `dist` |
| Variável de ambiente | `BUN_VERSION` = `1.3.12` |

A cada push na branch principal a Cloudflare builda e publica; branches e PRs ganham URLs de preview.

**Opção B — pela linha de comando.**

```bash
bunx --bun wrangler@4 login    # uma vez
bun run deploy                 # build + wrangler pages deploy
```

O projeto se chama `opus2mp3` (ver `wrangler.toml`); na primeira execução o Wrangler oferece criá-lo.

> `wrangler pages dev` (simulador local) ainda não funciona sob o Bun ([oven-sh/bun#39247](https://github.com/oven-sh/bun/issues/39247)). Para testar localmente, use `bun run preview`.

O arquivo `public/_headers` configura:

- cache eterno para os arquivos com hash (`/_app/*`) e revalidação para `sw.js` e `manifest.json`, para que atualizações cheguem logo;
- uma Content Security Policy restrita (só recursos do próprio domínio) e headers de segurança.

## Licença

MIT
