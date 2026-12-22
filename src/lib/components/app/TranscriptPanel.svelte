<script lang="ts">
  import CheckIcon from '@lucide/svelte/icons/check';
  import CopyIcon from '@lucide/svelte/icons/copy';
  import DownloadIcon from '@lucide/svelte/icons/download';
  import FileTextIcon from '@lucide/svelte/icons/file-text';
  import LoaderCircleIcon from '@lucide/svelte/icons/loader-circle';
  import PauseIcon from '@lucide/svelte/icons/pause';
  import RotateCcwIcon from '@lucide/svelte/icons/rotate-ccw';
  import TriangleAlertIcon from '@lucide/svelte/icons/triangle-alert';
  import XIcon from '@lucide/svelte/icons/x';
  import { Button } from '$lib/components/ui/button';
  import { Progress } from '$lib/components/ui/progress';
  import { downloadBlob, formatFileSize } from '$lib/files';
  import { SLOW_LOAD_MS } from '$lib/transcription/errors';
  import { MODEL_NAME } from '$lib/transcription/model';
  import { transcription } from '$lib/transcription/transcription.svelte';

  interface Props {
    /** Audio to transcribe (the original file: better than the MP3) */
    file: File;
    /** Base name for the .txt download */
    fileName: string;
  }

  let { file, fileName }: Props = $props();

  const t = transcription;
  const mb = (bytes: number) => formatFileSize(bytes);
  const remaining = $derived(t.total - t.stored);
  const downloadPct = $derived(
    t.download.total ? Math.floor((t.download.loaded / t.download.total) * 100) : 0,
  );
  const seconds = (ms: number) => (ms / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 });

  // Elapsed time while transcribing
  let elapsed = $state(0);
  $effect(() => {
    if (!t.busy) return;
    const startedAt = performance.now();
    elapsed = 0;
    const timer = setInterval(() => (elapsed = performance.now() - startedAt), 250);
    return () => clearInterval(timer);
  });

  let copied = $state(false);
  async function copy() {
    copied = await t.copy();
    if (copied) setTimeout(() => (copied = false), 2000);
  }

  function downloadTxt() {
    const name = fileName.replace(/\.[^.]+$/, '') + '.txt';
    downloadBlob(new Blob([t.text + '\n'], { type: 'text/plain;charset=utf-8' }), name);
  }
</script>

{#if t.model !== 'unsupported' && t.model !== 'checking'}
  <section class="space-y-3" aria-label="Transcrição" aria-live="polite">
    {#if t.model === 'downloading'}
      <div class="space-y-3 rounded-lg border p-4">
        <div class="flex items-center gap-3">
          <LoaderCircleIcon class="size-4 shrink-0 animate-spin text-primary" />
          <p class="flex-1 text-sm font-medium">Baixando o modelo de transcrição…</p>
          <span class="text-sm text-muted-foreground tabular-nums">{downloadPct}%</span>
        </div>
        <Progress value={downloadPct} aria-label="Download do modelo" class="h-2" />
        <div class="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span class="tabular-nums">
            {mb(t.download.loaded)} de {mb(t.download.total)}
            {#if t.download.bytesPerSec > 0}· {mb(t.download.bytesPerSec)}/s{/if}
          </span>
          <Button variant="ghost" size="sm" onclick={() => t.cancelDownload()}>
            <PauseIcon />
            Pausar
          </Button>
        </div>
      </div>
    {:else if t.job === 'confirm'}
      <div class="space-y-3 rounded-lg border p-4">
        <p class="text-sm font-medium">Baixar o modelo de transcrição?</p>
        <p class="text-sm text-muted-foreground">
          Para transcrever, o opus2mp3 usa o {MODEL_NAME} ({mb(t.total)}), baixado
          <strong class="font-medium text-foreground">uma única vez</strong>. Ele fica salvo neste
          navegador e roda no seu computador: o áudio não sai daqui.
        </p>
        {#if t.downloadError}
          <p class="text-sm text-destructive" role="alert">{t.downloadError}</p>
        {/if}
        <div class="grid gap-2 sm:grid-cols-2">
          <Button onclick={() => t.confirmDownload()}>
            <DownloadIcon />
            {t.model === 'partial' ? `Continuar (faltam ${mb(remaining)})` : 'Baixar e transcrever'}
          </Button>
          <Button variant="ghost" onclick={() => t.reset()}>Agora não</Button>
        </div>
      </div>
    {:else if t.busy}
      <div class="space-y-3 rounded-lg border p-4">
        <div class="flex items-center gap-3">
          <LoaderCircleIcon class="size-4 shrink-0 animate-spin text-primary" />
          <p class="flex-1 text-sm font-medium">
            {t.job === 'loading' ? 'Carregando o modelo…' : 'Transcrevendo…'}
          </p>
          <span class="text-sm text-muted-foreground tabular-nums">{seconds(elapsed)}s</span>
        </div>
        {#if t.job === 'loading' && elapsed >= SLOW_LOAD_MS}
          <p class="text-sm text-muted-foreground">
            Está demorando mais que o normal. Pode estar faltando memória: fechar outras abas ajuda.
          </p>
        {/if}
        <Button variant="outline" class="w-full" onclick={() => t.cancel()}>
          <XIcon />
          Cancelar
        </Button>
      </div>
    {:else if t.job === 'done'}
      <div class="space-y-2">
        <div class="flex items-baseline justify-between gap-2">
          <h3 class="text-sm font-semibold">Transcrição</h3>
          <span class="text-xs text-muted-foreground">
            {seconds(t.ms)}s · {t.device === 'gpu' ? 'GPU' : 'CPU'}
          </span>
        </div>
        {#if t.text}
          <div
            class="max-h-72 overflow-y-auto rounded-lg border bg-muted/40 p-3 text-sm leading-relaxed whitespace-pre-wrap select-text"
            data-testid="transcript"
          >
            {t.text}
          </div>
          <div class="grid grid-cols-2 gap-2">
            <Button variant="secondary" onclick={copy}>
              {#if copied}
                <CheckIcon />
                Copiado!
              {:else}
                <CopyIcon />
                Copiar texto
              {/if}
            </Button>
            <Button variant="outline" onclick={downloadTxt}>
              <DownloadIcon />
              Baixar .txt
            </Button>
          </div>
        {:else}
          <p class="rounded-lg border p-3 text-sm text-muted-foreground">
            Nenhuma fala reconhecida neste áudio.
          </p>
        {/if}
      </div>
    {:else if t.job === 'error'}
      <div class="space-y-3 rounded-lg border border-destructive/40 p-4" role="alert">
        <p class="flex items-start gap-2 text-sm">
          <TriangleAlertIcon class="mt-0.5 size-4 shrink-0 text-destructive" />
          {t.error}
        </p>
        <Button variant="outline" class="w-full" onclick={() => t.retry()}>
          <RotateCcwIcon />
          Tentar novamente
        </Button>
      </div>
    {:else}
      <Button variant="secondary" size="lg" class="w-full" onclick={() => t.request(file)}>
        <FileTextIcon />
        Transcrever
      </Button>
      {#if t.downloadError}
        <p class="text-sm text-destructive" role="alert">{t.downloadError}</p>
      {/if}
    {/if}
  </section>
{/if}
