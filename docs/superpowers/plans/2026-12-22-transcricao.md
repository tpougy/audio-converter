# Transcrição local (Parakeet Ultra) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Depois de converter o áudio, transcrever para texto no próprio navegador com o Parakeet Ultra (ONNX), sem servidor, com download do modelo sob demanda, retomável e guardado no OPFS.

**Architecture:** O código de transcrição é carregado só quando é usado (import dinâmico + Web Worker). O modelo é baixado do Hugging Face (revisão fixa) em partes de 64 MiB com `Range`, gravado no OPFS e remontado como `Blob` (em disco) na hora de carregar. O worker mantém o modelo em memória entre transcrições. ONNX Runtime Web roda na CPU (WASM multi-thread, exige COOP/COEP) ou na GPU (WebGPU, encoder fp16), conforme a configuração.

**Tech Stack:** parakeet.js 1.4.4 (com patch), onnxruntime-web 1.24.1 (bundle padrão + `ort-wasm-simd-threaded.jsep.wasm` auto-hospedado), OPFS, Svelte 5 runes, shadcn-svelte, bun test, Playwright (e2e no scratchpad).

**Spec:** pedido do usuário nesta conversa (2026-12-22) + spike validado: int8 na CPU transcreve 112 s de PT-BR em 13,5 s (16 threads), carga do modelo ~3,4 s.

## Global Constraints

- Modelo: `Olicorne/parakeet-tdt-0.6b-v3-ultra-onnx` na revisão `1024c48eabd5238be40858ec784ddd2c67ab0a5a` (CC-BY-4.0, citar no README).
- Arquivos e tamanhos (bytes): `int8/encoder-model.int8.onnx` 649431593; `fp16/encoder-model.fp16.onnx` 1218170745; `int8/decoder_joint-model.int8.onnx` 18203490; `vocab.txt` 93939.
- CPU = encoder int8 + decoder int8, `backend: 'wasm'`. GPU = encoder fp16 + decoder int8, `backend: 'webgpu-hybrid'`; só oferecido quando `navigator.gpu.requestAdapter()` tem `shader-f16`.
- Nenhum download de modelo sem clique explícito do usuário. A página inicial não pode carregar nada de transcrição (nem ORT, nem parakeet.js).
- Arquivos servidos pelo Cloudflare Pages ≤ 25 MiB (o `jsep.wasm` tem 24,9 MB: ok).
- Textos da UI em pt-BR.
- Áudio para o modelo: mono, 16 kHz, `Float32Array`, decodificado do arquivo **original** (não do MP3).

## Review Focus

- Fechar a aba no meio do download → ao voltar, o download continua das partes já completas (teste e2e: abortar e retomar).
- Servidor responde `200` em vez de `206` a um `Range` → a parte é regravada do zero a partir do corpo inteiro? Não: abortar e reportar erro claro (teste unitário do validador de resposta).
- Cota de armazenamento insuficiente → erro claro antes de baixar (checagem com `navigator.storage.estimate()`).
- Trocar de arquivo enquanto transcreve → resultado antigo não aparece no arquivo novo (guarda por token de job, teste e2e).
- Palavras que começam com acento ("à", "é") mantêm o espaço antes (patch no tokenizer; teste unitário).

---

### Task 1: Dependências, patch do tokenizer, headers de isolamento

**Files:**
- Modify: `package.json` (deps `parakeet.js@1.4.4`, `onnxruntime-web@1.24.1`; script `test`), `patches/parakeet.js@1.4.4.patch` (via `bun patch`)
- Modify: `vite.config.ts` (headers COOP/COEP em `server` e `preview`; `optimizeDeps.exclude: ['onnxruntime-web']`)
- Modify: `public/_headers` (COOP `same-origin`, COEP `require-corp`; CSP `connect-src 'self' https://huggingface.co https://*.hf.co`, `worker-src 'self' blob:`)
- Test: `tests/tokenizer.test.ts`

- [ ] Teste: `ParakeetTokenizer.decode` com tokens `['▁sent','ados','▁à','▁por','ta',',']` → `'sentados à porta,'`; com `['▁ele','▁é','▁bom','.']` → `'ele é bom.'`. Importar de `node_modules/parakeet.js/src/tokenizer.js` (não exportado no mapa).
- [ ] Rodar `bun test` → falha (`sentadosà`).
- [ ] `bun patch parakeet.js`, trocar `/\s+(?=[^\w\s])/g` por `/\s+(?=[^\p{L}\p{N}_\s])/gu`, `bun patch --commit`.
- [ ] `bun test` passa. Commit.

### Task 2: Armazenamento do modelo (manifest + OPFS + download em partes)

**Files:**
- Create: `src/lib/transcription/model.ts` (manifest, partes, status, download, remoção, leitura)
- Test: `tests/model.test.ts`

**Interfaces (produz):**
- `type Device = 'cpu' | 'gpu'`
- `interface ModelFile { id: string; path: string; size: number }`; `modelFiles(device): ModelFile[]`; `totalBytes(device): number`
- `planParts(size: number, partSize = 64 * 2**20): { index: number; start: number; end: number }[]` (end inclusivo)
- `checkRangeResponse(res: Response, start: number, end: number): void` — lança se status ≠ 206 ou `Content-Range` não bate
- `getModelStatus(device): Promise<{ downloaded: number; total: number; complete: boolean }>`
- `downloadModel(device, { signal, onProgress(loaded, total) }): Promise<void>` — 3 partes em paralelo, pula partes completas, grava cada parte com `createWritable()` + `close()`
- `readModelBlob(file: ModelFile): Promise<Blob>` — `new Blob(partFiles)`
- `deleteModel(): Promise<void>`; `ensureQuota(bytesNeeded): Promise<void>`
- Pasta OPFS: `models/parakeet-ultra-1024c48e/`, parte = `${id}.${index:03}`

- [ ] Testes: `planParts(649431593)` → 10 partes, última `end = 649431592`; `planParts(93939)` → 1 parte; `checkRangeResponse` aceita 206 + `bytes 0-99/200`, rejeita 200 e rejeita `bytes 0-50/200`; `totalBytes('cpu') === 667729022`.
- [ ] Rodar → falha. Implementar. Rodar → passa. Commit.

### Task 3: Worker de transcrição + cliente

**Files:**
- Create: `src/lib/transcription/transcriber.worker.ts`, `src/lib/transcription/client.ts`
- Modify: `src/lib/audio/converter.ts` (exportar `decodeAudio(file, sampleRate, channels)` reaproveitado)

**Interfaces:**
- Worker recebe `{ type: 'load'; device }` | `{ type: 'transcribe'; id: number; pcm: Float32Array }`; responde `{ type: 'loaded'; device; ms }` | `{ type: 'result'; id; text; ms }` | `{ type: 'error'; id?; message }`.
- Worker define `ort.env.wasm.wasmPaths = { wasm: jsepWasmUrl }` (import `onnxruntime-web/ort-wasm-simd-threaded.jsep.wasm?url`), lê blobs do OPFS e chama `fromUrls` com `URL.createObjectURL`. Usa `transcribeLongAudio`.
- `client.ts`: `loadTranscriber(device): Promise<void>`, `transcribe(pcm): Promise<{ text: string; ms: number }>`, `disposeTranscriber()`. Um worker por sessão; recria se `device` muda.

- [ ] Verificação e2e (Task 5) cobre; aqui: `bun run check` sem erros. Commit.

### Task 4: Estado e UI

**Files:**
- Create: `src/lib/transcription/transcription.svelte.ts` (store), `src/lib/components/app/TranscriptPanel.svelte`, `src/lib/components/app/TranscriptionSettings.svelte`
- Modify: `src/lib/settings.svelte.ts` (`autoTranscribe: true`, `device: 'cpu'`), `src/lib/conversion.svelte.ts` (após `done`, auto-transcrever; `select/reset` limpam transcrição), `DoneStep.svelte`, `SettingsPanel.svelte` (renomear para "Configurações", seção "Transcrição")

**Store `transcription`:** `model: 'checking'|'absent'|'partial'|'downloading'|'ready'`, `download: { loaded; total; bytesPerSec }`, `job: 'idle'|'confirm'|'loading'|'transcribing'|'done'|'error'`, `text`, `error`, `ms`, `gpuAvailable`. Métodos: `refresh()`, `request(file)` (se modelo pronto → `run`, senão `job='confirm'`), `confirmDownload()`, `cancelDownload()`, `run(file)`, `reset()`, `removeModel()`, `copy()`, `downloadTxt(name)`. Guarda por `jobId` para descartar resultado antigo.

- [ ] UI conforme estados (confirmação com tamanho, progresso com MB e MB/s, "Continuar download" se parcial, texto com Copiar/Baixar .txt, erro com Tentar novamente). `bun run check` limpo. Commit.

### Task 5: E2E, docs, verificação final

**Files:**
- Create: `scratchpad/e2e/transcribe.mjs` (Playwright; `page.route('https://huggingface.co/**')` serve os arquivos locais com suporte a `Range`)
- Modify: `README.md`, `public/sw.js` (versão do cache), `src/App.svelte` (rodapé)

- [ ] E2E no build de produção servido com `_headers`: colar `voz.opus` → MP3 → confirmar download → texto contém "agrimensor"; segunda transcrição sem download; abortar download no meio e retomar; `crossOriginIsolated === true`; nenhum request a HF antes do clique.
- [ ] README: seção de transcrição, tamanhos, crédito CC-BY-4.0. `bun run build` limpo. Commit.
