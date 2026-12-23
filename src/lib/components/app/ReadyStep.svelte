<script lang="ts">
  import AudioLinesIcon from '@lucide/svelte/icons/audio-lines';
  import { Button } from '$lib/components/ui/button';
  import AudioPlayer from './AudioPlayer.svelte';
  import FileSummary from './FileSummary.svelte';
  import { conversion } from '$lib/conversion.svelte';
  import { MODE_COPY, makesMp3 } from '$lib/mode';
  import { settings } from '$lib/settings.svelte';

  interface Props {
    file: File;
  }

  let { file }: Props = $props();
</script>

<div class="space-y-4">
  <FileSummary {file} />
  <AudioPlayer blob={file} label="Original" />
  <div class="grid gap-2">
    <Button size="lg" onclick={() => conversion.start()}>
      <AudioLinesIcon />
      {MODE_COPY[conversion.nextMode].action}
    </Button>
    <Button variant="ghost" onclick={() => conversion.reset()}>Escolher outro arquivo</Button>
  </div>
  {#if makesMp3(conversion.nextMode)}
    <p class="text-center text-xs text-muted-foreground">Saída: {settings.summary}</p>
  {/if}
</div>
