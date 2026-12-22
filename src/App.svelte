<script lang="ts">
  import { onMount } from 'svelte';
  import { transcription } from '$lib/transcription/transcription.svelte';
  import { ModeWatcher } from 'mode-watcher';
  import LockIcon from '@lucide/svelte/icons/lock';
  import UploadIcon from '@lucide/svelte/icons/upload';
  import * as Card from '$lib/components/ui/card';
  import DoneStep from '$lib/components/app/DoneStep.svelte';
  import DropZone from '$lib/components/app/DropZone.svelte';
  import ErrorStep from '$lib/components/app/ErrorStep.svelte';
  import ProgressStep from '$lib/components/app/ProgressStep.svelte';
  import ReadyStep from '$lib/components/app/ReadyStep.svelte';
  import SettingsPanel from '$lib/components/app/SettingsPanel.svelte';
  import ThemeToggle from '$lib/components/app/ThemeToggle.svelte';
  import Wordmark from '$lib/components/app/Wordmark.svelte';
  import { conversion } from '$lib/conversion.svelte';
  import { readPastedAudio } from '$lib/clipboard';
  import { registerServiceWorker, takeSharedFile } from '$lib/pwa';

  const busy = $derived(conversion.status === 'converting');

  // Page-wide drag & drop: on desktop, drop the audio anywhere in the window
  let dragDepth = $state(0);
  const hasFiles = (e: DragEvent) => e.dataTransfer?.types.includes('Files') ?? false;

  function selectAndConvert(file: File) {
    if (conversion.select(file)) void conversion.start();
  }

  // Ctrl+V anywhere: e.g. WhatsApp Desktop → Compartilhar → Copiar.
  // Pasting is an explicit "convert this" gesture, so start right away.
  function handlePaste(event: ClipboardEvent) {
    if (busy) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest('input, textarea, [contenteditable="true"]')) return;

    const result = readPastedAudio(event.clipboardData);
    event.preventDefault();
    if (result.kind === 'file') {
      selectAndConvert(result.file);
    } else {
      console.debug('[paste] clipboard types:', result.types);
      conversion.showError(
        'A área de transferência não tem um arquivo de áudio. ' +
          'No WhatsApp Desktop: botão direito no áudio → Compartilhar → Copiar, e então Ctrl+V aqui.' +
          (result.types.length ? ` (Conteúdo encontrado: ${result.types.join(', ')})` : ''),
      );
    }
  }

  onMount(() => {
    void registerServiceWorker();
    // Is the transcription model already downloaded? (a few OPFS lookups)
    const modelChecked = transcription.refresh();
    // Opened from the Android share sheet: convert right away
    void takeSharedFile().then(async (file) => {
      await modelChecked;
      if (file) selectAndConvert(file);
    });
  });
</script>

<ModeWatcher defaultMode="system" />

<svelte:window
  onpaste={handlePaste}
  ondragenter={(e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepth++;
  }}
  ondragleave={(e) => {
    if (hasFiles(e)) dragDepth = Math.max(0, dragDepth - 1);
  }}
  ondragover={(e) => {
    if (hasFiles(e)) e.preventDefault();
  }}
  ondrop={(e) => {
    e.preventDefault();
    dragDepth = 0;
    const file = e.dataTransfer?.files[0];
    if (file && !busy) conversion.select(file);
  }}
/>

<div class="flex min-h-dvh flex-col bg-muted/40">
  <header class="mx-auto flex w-full max-w-lg items-start gap-3 px-4 pt-10 pb-6">
    <div class="flex-1 space-y-1.5">
      <h1 class="text-4xl">
        {#if conversion.status === 'done'}
          <!-- After a conversion the logo works like "Converter outro áudio" -->
          <button
            type="button"
            class="cursor-pointer rounded-md transition-opacity outline-none hover:opacity-70 focus-visible:ring-[3px] focus-visible:ring-ring/50"
            title="Converter outro áudio"
            onclick={() => conversion.reset()}
          >
            <Wordmark />
            <span class="sr-only">— converter outro áudio</span>
          </button>
        {:else}
          <Wordmark />
        {/if}
        <span class="sr-only">— áudios do WhatsApp em mp3 e em texto</span>
      </h1>
      <p class="text-sm text-muted-foreground">Áudios do WhatsApp em MP3 e em texto</p>
    </div>
    <div class="pt-0.5"><ThemeToggle /></div>
  </header>

  <main class="mx-auto w-full max-w-lg flex-1 px-4">
    <Card.Root>
      <Card.Content>
        {#if conversion.status === 'idle'}
          <DropZone onfile={(file) => conversion.select(file)} />
        {:else if conversion.status === 'ready' && conversion.file}
          <ReadyStep file={conversion.file} />
        {:else if conversion.status === 'converting'}
          <ProgressStep />
        {:else if conversion.status === 'done' && conversion.output}
          <DoneStep output={conversion.output} original={conversion.file} />
        {:else if conversion.status === 'error'}
          <ErrorStep
            message={conversion.error ?? 'Erro desconhecido'}
            canRetry={conversion.file !== null}
          />
        {/if}
      </Card.Content>
      <Card.Footer class="border-t">
        <SettingsPanel disabled={busy} />
      </Card.Footer>
    </Card.Root>
  </main>

  <footer class="flex items-center justify-center gap-1.5 px-4 py-6 text-xs text-muted-foreground">
    <LockIcon class="size-3.5" />
    Processamento 100% local — nada sai do seu computador. Funciona offline.
  </footer>
</div>

{#if dragDepth > 0 && !busy}
  <div
    class="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-6 backdrop-blur-sm"
  >
    <div
      class="flex w-full max-w-md flex-col items-center gap-3 rounded-xl border-2 border-dashed border-primary p-12 text-primary"
    >
      <UploadIcon class="size-10" />
      <p class="text-lg font-medium">Solte o áudio para converter</p>
    </div>
  </div>
{/if}
