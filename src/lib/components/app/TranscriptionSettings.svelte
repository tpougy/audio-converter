<script lang="ts">
  import { onMount } from 'svelte';
  import Trash2Icon from '@lucide/svelte/icons/trash-2';
  import { Button } from '$lib/components/ui/button';
  import { Label } from '$lib/components/ui/label';
  import { Switch } from '$lib/components/ui/switch';
  import * as ToggleGroup from '$lib/components/ui/toggle-group';
  import { formatFileSize } from '$lib/files';
  import { settings } from '$lib/settings.svelte';
  import { MODEL_NAME, type Device } from '$lib/transcription/model';
  import { transcription } from '$lib/transcription/transcription.svelte';

  const t = transcription;
  let removing = $state(false);

  // Only probe the GPU when the settings are opened
  onMount(() => void t.detectGpu());

  const status = $derived.by(() => {
    switch (t.model) {
      case 'ready':
        return `baixado (${formatFileSize(t.total)})`;
      case 'partial':
        return `download pela metade (${formatFileSize(t.stored)} de ${formatFileSize(t.total)})`;
      case 'downloading':
        return 'baixando…';
      case 'unsupported':
        return 'indisponível neste navegador';
      case 'checking':
        return '…';
      default:
        return `não baixado (${formatFileSize(t.total)})`;
    }
  });

  let removeError = $state<string | null>(null);
  async function remove() {
    removing = true;
    removeError = null;
    try {
      await t.removeModel();
    } catch (error) {
      removeError = error instanceof Error ? error.message : String(error);
    } finally {
      removing = false;
    }
  }
</script>

<div class="space-y-4">
  <h3 class="text-sm font-medium">Transcrição</h3>

  <div class="flex items-center justify-between gap-3">
    <Label for="auto-transcribe" class="font-normal">
      Transcrever automaticamente ao converter
    </Label>
    <Switch
      id="auto-transcribe"
      bind:checked={
        () => settings.value.autoTranscribe, (v) => settings.update({ autoTranscribe: v })
      }
    />
  </div>

  {#if t.gpuAvailable}
    <div class="space-y-2">
      <Label id="device-label">Processar na</Label>
      <ToggleGroup.Root
        type="single"
        variant="outline"
        class="w-full"
        aria-labelledby="device-label"
        disabled={t.busy}
        bind:value={() => settings.value.device, (v) => v && t.setDevice(v as Device)}
      >
        <ToggleGroup.Item value="cpu" class="flex-1">CPU</ToggleGroup.Item>
        <ToggleGroup.Item value="gpu" class="flex-1">GPU</ToggleGroup.Item>
      </ToggleGroup.Root>
      <p class="text-xs text-muted-foreground">
        A GPU (WebGPU) costuma ser mais rápida, mas usa outra versão do modelo, de 1,1 GB.
      </p>
    </div>
  {/if}

  <div class="flex items-center justify-between gap-3 text-xs text-muted-foreground">
    <span>Modelo {MODEL_NAME}: {status}</span>
    {#if t.stored > 0 || t.model === 'downloading'}
      <Button
        variant="ghost"
        size="sm"
        class="text-muted-foreground"
        disabled={removing}
        onclick={remove}
      >
        <Trash2Icon />
        Remover
      </Button>
    {/if}
  </div>
  {#if removeError}
    <p class="text-xs text-destructive" role="alert">{removeError}</p>
  {/if}
</div>
