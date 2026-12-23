<script lang="ts">
  import CircleCheckIcon from '@lucide/svelte/icons/circle-check';
  import DownloadIcon from '@lucide/svelte/icons/download';
  import Share2Icon from '@lucide/svelte/icons/share-2';
  import { Button } from '$lib/components/ui/button';
  import AudioPlayer from './AudioPlayer.svelte';
  import TranscriptPanel from './TranscriptPanel.svelte';
  import type { ConversionOutput } from '$lib/conversion.svelte';
  import { conversion } from '$lib/conversion.svelte';
  import { MODE_COPY, transcribes } from '$lib/mode';
  import { formatFileSize } from '$lib/files';
  import { canShareFiles } from '$lib/pwa';

  interface Props {
    output: ConversionOutput;
    /** Source file, for an A/B comparison with the MP3 */
    original?: File | null;
  }

  let { output, original = null }: Props = $props();

  const shareable = canShareFiles();
  const seconds = $derived(
    (output.durationMs / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }),
  );
</script>

<div class="space-y-5">
  <div class="flex flex-col items-center gap-2 text-center">
    <CircleCheckIcon class="size-12 text-emerald-600 dark:text-emerald-500" />
    <h2 class="text-lg font-semibold">MP3 pronto!</h2>
    <p class="max-w-full truncate text-sm text-muted-foreground" title={output.fileName}>
      {output.fileName}
    </p>
    <p class="text-xs text-muted-foreground">
      {formatFileSize(output.blob.size)} · {output.summary} · {seconds}s
    </p>
  </div>
  <div class="space-y-2">
    <AudioPlayer blob={output.blob} label="MP3" />
    {#if original}
      <AudioPlayer blob={original} label="Original" />
    {/if}
  </div>
  {#if original && transcribes(conversion.mode)}
    <TranscriptPanel file={original} fileName={output.fileName} />
  {/if}
  <div class="grid gap-2">
    <Button size="lg" onclick={() => conversion.download()}>
      <DownloadIcon />
      Baixar MP3
    </Button>
    {#if shareable}
      <Button variant="outline" onclick={() => conversion.share()}>
        <Share2Icon />
        Compartilhar
      </Button>
    {/if}
    <Button variant="ghost" onclick={() => conversion.reset()}>
      {MODE_COPY[conversion.nextMode].again}
    </Button>
  </div>
</div>
