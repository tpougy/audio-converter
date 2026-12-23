<script lang="ts">
  import DownloadIcon from '@lucide/svelte/icons/download';
  import LoaderCircleIcon from '@lucide/svelte/icons/loader-circle';
  import { Button } from '$lib/components/ui/button';
  import AudioPlayer from './AudioPlayer.svelte';
  import FileSummary from './FileSummary.svelte';
  import TranscriptPanel from './TranscriptPanel.svelte';
  import { conversion } from '$lib/conversion.svelte';
  import { MODE_COPY } from '$lib/mode';

  interface Props {
    file: File;
  }

  let { file }: Props = $props();
</script>

<div class="space-y-5">
  <div class="space-y-2">
    <FileSummary {file} />
    <AudioPlayer blob={file} label="Original" />
  </div>
  <TranscriptPanel {file} fileName={file.name} />
  <div class="grid gap-2">
    <Button variant="outline" onclick={() => conversion.reset()}>
      {MODE_COPY[conversion.nextMode].again}
    </Button>
    <Button
      variant="ghost"
      class="text-muted-foreground"
      disabled={conversion.makingMp3}
      onclick={() => conversion.downloadAsMp3()}
    >
      {#if conversion.makingMp3}
        <LoaderCircleIcon class="animate-spin" />
        Convertendo… {conversion.progress}%
      {:else}
        <DownloadIcon />
        Baixar em MP3
      {/if}
    </Button>
    {#if conversion.error}
      <p class="text-center text-sm text-destructive" role="alert">{conversion.error}</p>
    {/if}
  </div>
</div>
