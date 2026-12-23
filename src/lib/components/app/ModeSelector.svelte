<script lang="ts">
  import * as ToggleGroup from '$lib/components/ui/toggle-group';
  import { conversion } from '$lib/conversion.svelte';
  import { MODE_COPY, MODES, transcribes, type Mode } from '$lib/mode';
  import { settings } from '$lib/settings.svelte';
  import { transcription } from '$lib/transcription/transcription.svelte';

  interface Props {
    disabled?: boolean;
  }

  let { disabled = false }: Props = $props();

  const unsupported = $derived(transcription.model === 'unsupported');
  const hint = $derived.by(() => {
    if (unsupported) return 'Este navegador não consegue transcrever, só converter.';
    if (conversion.status === 'done' && conversion.mode !== conversion.nextMode) {
      return 'Vale para o próximo áudio.';
    }
    return MODE_COPY[conversion.nextMode].hint;
  });
</script>

<div class="space-y-2">
  <ToggleGroup.Root
    type="single"
    variant="outline"
    class="w-full"
    aria-label="O que fazer com o áudio"
    {disabled}
    bind:value={() => conversion.nextMode, (v) => v && settings.update({ mode: v as Mode })}
  >
    {#each MODES as mode (mode)}
      <ToggleGroup.Item
        value={mode}
        class="flex-auto data-[state=on]:bg-primary data-[state=on]:text-primary-foreground max-sm:px-1! max-sm:text-xs"
        disabled={disabled || (unsupported && transcribes(mode))}
      >
        {MODE_COPY[mode].label}
      </ToggleGroup.Item>
    {/each}
  </ToggleGroup.Root>
  <p class="text-center text-xs text-muted-foreground">{hint}</p>
</div>
