<script lang="ts" module>
  // Only one player plays at a time (e.g. comparing original vs MP3)
  let activePlayer = $state<symbol | null>(null);
</script>

<script lang="ts">
  import PauseIcon from '@lucide/svelte/icons/pause';
  import PlayIcon from '@lucide/svelte/icons/play';
  import { Button } from '$lib/components/ui/button';
  import { Slider } from '$lib/components/ui/slider';

  interface Props {
    blob: Blob;
    /** Short label shown before the time, e.g. "Original" or "MP3" */
    label?: string;
  }

  let { blob, label }: Props = $props();

  const id = Symbol('player');
  let url = $state<string>();
  let paused = $state(true);
  let currentTime = $state(0);
  let duration = $state(0);
  let failed = $state(false);

  // One object URL per blob, revoked when the blob changes or the player unmounts
  $effect(() => {
    const objectUrl = URL.createObjectURL(blob);
    url = objectUrl;
    failed = false;
    return () => URL.revokeObjectURL(objectUrl);
  });

  $effect(() => {
    if (!paused) activePlayer = id;
  });

  $effect(() => {
    if (activePlayer !== id) paused = true;
  });

  const seekable = $derived(Number.isFinite(duration) && duration > 0);

  function format(seconds: number): string {
    if (!Number.isFinite(seconds)) return '--:--';
    const s = Math.floor(seconds);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }
</script>

<audio
  src={url}
  preload="metadata"
  bind:paused
  bind:currentTime
  bind:duration
  onended={() => (currentTime = 0)}
  onerror={() => (failed = true)}
></audio>

<div class="flex items-center gap-3 rounded-lg border bg-background p-2 pr-3">
  <Button
    size="icon"
    variant="secondary"
    class="shrink-0 rounded-full"
    disabled={failed}
    aria-label={paused ? `Tocar ${label ?? 'áudio'}` : `Pausar ${label ?? 'áudio'}`}
    onclick={() => (paused = !paused)}
  >
    {#if paused}
      <PlayIcon class="translate-x-px" />
    {:else}
      <PauseIcon />
    {/if}
  </Button>

  <div class="min-w-0 flex-1 space-y-1.5">
    <div class="flex items-baseline justify-between gap-2 text-xs text-muted-foreground">
      {#if label}<span class="font-medium text-foreground">{label}</span>{/if}
      <span class="ml-auto tabular-nums">
        {#if failed}
          Seu navegador não toca este formato
        {:else}
          {format(currentTime)} / {format(duration)}
        {/if}
      </span>
    </div>
    <Slider
      type="single"
      min={0}
      max={seekable ? duration : 1}
      step={0.01}
      disabled={!seekable || failed}
      aria-label={`Posição de ${label ?? 'áudio'}`}
      bind:value={() => (seekable ? currentTime : 0), (v) => (currentTime = v)}
    />
  </div>
</div>
