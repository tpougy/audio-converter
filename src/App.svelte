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
  import ModeSelector from '$lib/components/app/ModeSelector.svelte';
  import SettingsPanel from '$lib/components/app/SettingsPanel.svelte';
  import TranscriptStep from '$lib/components/app/TranscriptStep.svelte';
  import ThemeToggle from '$lib/components/app/ThemeToggle.svelte';
  import Wordmark from '$lib/components/app/Wordmark.svelte';
  import { conversion } from '$lib/conversion.svelte';
  import { MODE_COPY } from '$lib/mode';
  import { readPastedAudio } from '$lib/clipboard';
  import { registerServiceWorker, takeSharedFile } from '$lib/pwa';

  const busy = $derived(conversion.status === 'converting');
  const again = $derived(MODE_COPY[conversion.nextMode].again);

  // Page-wide drag & drop: on desktop, drop the audio anywhere in the window
  let dragDepth = $state(0);
  const hasFiles = (e: DragEvent) => e.dataTransfer?.types.includes('Files') ?? false;

  // Ctrl+V anywhere: e.g. WhatsApp Desktop → Compartilhar → Copiar.
  function handlePaste(event: ClipboardEvent) {
    if (busy) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest('input, textarea, [contenteditable="true"]')) return;

    const result = readPastedAudio(event.clipboardData);
    event.preventDefault();
    if (result.kind === 'file') {
      conversion.open(result.file);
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
    // Opened from the Android share sheet: start right away
    void takeSharedFile().then(async (file) => {
      await modelChecked;
      if (file) conversion.open(file);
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
    if (file && !busy) conversion.open(file);
  }}
/>

<div class="flex min-h-dvh flex-col bg-muted/40">
  <header class="mx-auto flex w-full max-w-lg items-start gap-3 px-4 pt-10 pb-6">
    <div class="flex-1 space-y-1.5">
      <h1 class="text-4xl">
        {#if conversion.status === 'done'}
          <!-- When done, the logo works like the "outro áudio" button -->
          <button
            type="button"
            class="cursor-pointer rounded-md transition-opacity outline-none hover:opacity-70 focus-visible:ring-[3px] focus-visible:ring-ring/50"
            title={again}
            onclick={() => conversion.reset()}
          >
            <Wordmark />
            <span class="sr-only">— {again.toLowerCase()}</span>
          </button>
        {:else}
          <Wordmark />
        {/if}
        <span class="sr-only">— áudios do WhatsApp em texto e em MP3</span>
      </h1>
      <p class="text-sm text-muted-foreground">Áudios do WhatsApp em texto e em MP3</p>
    </div>
    <div class="pt-0.5"><ThemeToggle /></div>
  </header>

  <main class="mx-auto w-full max-w-lg flex-1 px-4">
    <Card.Root>
      <Card.Content>
        {#if conversion.status === 'idle'}
          <DropZone onfile={(file) => conversion.open(file)} />
        {:else if conversion.status === 'ready' && conversion.file}
          <ReadyStep file={conversion.file} />
        {:else if conversion.status === 'converting'}
          <ProgressStep />
        {:else if conversion.status === 'done' && conversion.file && conversion.mode === 'transcribe'}
          <TranscriptStep file={conversion.file} />
        {:else if conversion.status === 'done' && conversion.output}
          <DoneStep output={conversion.output} original={conversion.file} />
        {:else if conversion.status === 'error'}
          <ErrorStep
            message={conversion.error ?? 'Erro desconhecido'}
            canRetry={conversion.file !== null}
          />
        {/if}
      </Card.Content>
      <Card.Content>
        <ModeSelector disabled={busy} />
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
      <p class="text-lg font-medium">{MODE_COPY[conversion.nextMode].drop}</p>
    </div>
  </div>
{/if}
