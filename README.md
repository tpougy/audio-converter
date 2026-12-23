# mp32txt

**Transforme áudios do WhatsApp em texto e em MP3, direto no navegador.**

O WhatsApp guarda as mensagens de voz em `.opus`, um formato que muitos apps não aceitam. O mp32txt resolve esse passo chato: você cola ou arrasta o áudio e ele sai **transcrito em texto** e, se quiser, também em um `.mp3` leve. A transcrição é do [Parakeet Ultra](https://huggingface.co/moondream/parakeet-ultra), um modelo de reconhecimento de fala de ponta que roda no próprio navegador.

Tudo acontece no seu computador. Nenhum áudio é enviado para servidor algum.

## Como usar

**No PC (o jeito mais rápido)**

1. No WhatsApp Desktop, clique com o botão direito no áudio → **Compartilhar** → **Copiar**.
2. Abra o mp32txt e aperte **Ctrl + V**.
3. Pronto: o texto aparece, com pontuação, pronto para copiar. (Na primeira vez, o app pede para baixar o modelo.)

Também dá para **arrastar o arquivo** para qualquer lugar da janela ou **clicar para escolher** um `.opus`/`.ogg` salvo.

**No Android**

Instale o app pelo Chrome ("Adicionar à tela inicial"). Ele passa a aparecer no menu **Compartilhar** — compartilhe o áudio do WhatsApp com o mp32txt e ele começa sozinho.

## Modos

Os três botões abaixo da área do áudio definem o que o site faz. A escolha fica salva.

| Modo | O que sai |
|---|---|
| **Transcrever** (padrão) | Só o texto. O MP3 nem é gerado, mas dá para pedir depois em **Baixar em MP3**. |
| **Transcrever + MP3** | O texto e o MP3, baixado automaticamente. |
| **Só MP3** | Só o MP3, baixado automaticamente. |

## O que ele faz

- 📝 **Transcrição local** — o texto do áudio em segundos, com pontuação, em português e mais 24 idiomas (detecta sozinho).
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
| Baixar o MP3 automaticamente | **Ligado** | Desligue se preferir ouvir antes de baixar. |

Com o padrão, um minuto de áudio vira um MP3 de ~470 KB.

## Transcrição

Na primeira transcrição, o app pede para baixar o modelo **Parakeet Ultra** (~640 MB). É um download único: o modelo fica guardado no navegador e, dali em diante, a transcrição funciona até sem internet. Se a conexão cair ou você pausar, o download continua de onde parou.

- **Velocidade:** em um PC comum, um áudio de 2 minutos é transcrito em 10–40 s pela CPU. Depois da primeira transcrição o modelo fica carregado, e os áudios seguintes saem em poucos segundos.
- **Fonte:** a transcrição usa o áudio original, não o MP3.
- **GPU:** se o navegador tiver WebGPU com suporte a fp16, aparece a opção de processar na GPU. Ela usa outra versão do modelo (~1,1 GB).
- **Falta de memória:** o modelo usa cerca de 1,3 GB de RAM. Se o carregamento passar de 20 s, aparece um aviso; se o worker travar (90 s sem responder) ou cair, ele é encerrado e a tela explica que provavelmente faltou memória, com o botão para tentar de novo.
- **Espaço:** em *Configurações → Transcrição → Remover* você apaga o modelo e libera o espaço.

O modelo é o [Parakeet Ultra](https://huggingface.co/moondream/parakeet-ultra) da Moondream (derivado do Parakeet TDT 0.6B v3 da NVIDIA), na [conversão para ONNX](https://huggingface.co/Olicorne/parakeet-tdt-0.6b-v3-ultra-onnx) de Olicorne, licença [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/).

## Perguntas frequentes

**Meus áudios vão para algum lugar?**
Não. A conversão e a transcrição rodam inteiras no navegador (Web Audio, um encoder MP3 e o modelo de fala em WebAssembly). A única coisa que vem da internet é o próprio modelo, baixado do Hugging Face uma vez. Depois disso você pode até desligar a internet e continuar usando.

**Colei com Ctrl+V e apareceu um erro.**
O app mostra o que encontrou na área de transferência. Confira se usou **Compartilhar → Copiar** no WhatsApp Desktop (copiar texto ou o link da mensagem não funciona).

**Quais navegadores funcionam?**
Chrome, Edge e Firefox. O navegador precisa saber ler Ogg Opus, que é o caso dos três. Para a transcrição, um PC com 8 GB de RAM ou mais é o recomendado.

**Tem limite de tamanho?**
100 MB por arquivo — muito além de qualquer mensagem de voz.

---

## Para desenvolvedores

### Stack

- **UI:** Svelte 5 (runes), Tailwind CSS v4, [shadcn-svelte](https://shadcn-svelte.com) (bits-ui), ícones Lucide
- **Conversão:** `decodeAudioData` da Web Audio API para decodificar + [wasm-media-encoders](https://github.com/arseneyr/wasm-media-encoders) (LAME, ~130 KB de wasm) num Web Worker para codificar
- **Transcrição:** [parakeet.js](https://github.com/ysdede/parakeet.js) + [ONNX Runtime Web](https://onnxruntime.ai/docs/get-started/with-javascript/web.html) num Web Worker (WASM multi-thread na CPU ou WebGPU). O modelo é baixado em partes de 64 MiB com `Range` e guardado no OPFS (Origin Private File System). Nada disso entra no carregamento inicial da página: worker, runtime (~25 MB) e modelo só são buscados quando você transcreve.
- **PWA:** Service Worker (cache offline + Share Target), Web App Manifest, Web Share API
- **Build/runtime:** [Bun](https://bun.sh) 1.3+ e Vite 8, TypeScript — não precisa de Node.js

### Rodando localmente

```bash
bun install
bun run dev        # http://localhost:5173
bun run check      # checagem de tipos (svelte-check)
bun run build      # checa tipos, gera dist/ e confere o limite de 25 MiB por arquivo do Cloudflare
bun run preview    # serve o dist/ localmente
bun run format     # prettier
bun run test       # testes unitários (bun test)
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
│       ├── mode.ts                 # Modos: transcrever, transcrever + MP3, só MP3
│       ├── settings.svelte.ts      # Modo e configurações (runes + localStorage)
│       ├── clipboard.ts            # Leitura de áudio colado (Ctrl+V)
│       ├── files.ts                # Validação, formatação, download
│       ├── pwa.ts                  # Service worker, Share Target, Web Share
│       ├── transcription/
│       │   ├── model.ts            # Manifesto do modelo, download em partes, OPFS
│       │   ├── transcriber.worker.ts  # Parakeet (parakeet.js + ONNX Runtime) em Web Worker
│       │   ├── client.ts           # Lado da página do worker (carregado sob demanda)
│       │   └── transcription.svelte.ts  # Estado do download e da transcrição (runes)
│       └── components/
│           ├── app/                # Componentes do app (DropZone, AudioPlayer, Wordmark, ...)
│           └── ui/                 # Componentes shadcn-svelte (gerados pelo CLI)
├── assets/icons/                   # SVGs fonte do ícone
├── patches/                        # Patch do parakeet.js (espaço antes de palavras acentuadas)
├── tests/                          # bun test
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

O projeto se chama `mp32txt` (ver `wrangler.toml`); na primeira execução o Wrangler oferece criá-lo.

> `wrangler pages dev` (simulador local) ainda não funciona sob o Bun ([oven-sh/bun#39247](https://github.com/oven-sh/bun/issues/39247)). Para testar localmente, use `bun run preview`.

O arquivo `public/_headers` configura:

- cache eterno para os arquivos com hash (`/_app/*`) e revalidação para `sw.js` e `manifest.json`, para que atualizações cheguem logo;
- uma Content Security Policy restrita (só recursos do próprio domínio, mais o Hugging Face para o download do modelo) e headers de segurança;
- `Cross-Origin-Opener-Policy`/`Cross-Origin-Embedder-Policy`, que deixam a página *cross-origin isolated*. Sem isso não há `SharedArrayBuffer`, e a transcrição roda em uma thread só, bem mais devagar. O `bun run dev` e o `bun run preview` mandam os mesmos headers.

## Licença

MIT
