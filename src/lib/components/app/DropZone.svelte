<script lang="ts">
  import UploadIcon from '@lucide/svelte/icons/upload';
  import { Badge } from '$lib/components/ui/badge';
  import { Kbd } from '$lib/components/ui/kbd';
  import { ACCEPT_ATTRIBUTE } from '$lib/files';

  interface Props {
    onfile: (file: File) => void;
  }

  let { onfile }: Props = $props();

  // Drops are handled page-wide in App.svelte; this is the click-to-pick target.
  let input = $state<HTMLInputElement>();

  function handleChange(event: Event & { currentTarget: HTMLInputElement }) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (file) onfile(file);
  }
</script>

<button
  type="button"
  class="group flex w-full flex-col items-center gap-3 rounded-lg border-2 border-dashed px-6 py-12 text-center transition-colors outline-none hover:border-primary/60 hover:bg-muted/60 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
  onclick={() => input?.click()}
>
  <span
    class="flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary transition-transform group-hover:scale-105"
  >
    <UploadIcon class="size-6" />
  </span>
  <span class="space-y-1">
    <span class="block font-medium">Arraste o áudio aqui</span>
    <span class="block text-sm text-muted-foreground">ou clique para escolher o arquivo</span>
  </span>
  <span class="flex flex-wrap items-center justify-center gap-1 text-xs text-muted-foreground">
    Copiou no WhatsApp? Cole com <Kbd>Ctrl</Kbd>+<Kbd>V</Kbd>
  </span>
  <span class="flex gap-1.5">
    <Badge variant="secondary">.opus</Badge>
    <Badge variant="secondary">.ogg</Badge>
  </span>
</button>

<input
  bind:this={input}
  type="file"
  class="sr-only"
  tabindex="-1"
  accept={ACCEPT_ATTRIBUTE}
  aria-label="Selecionar arquivo de áudio"
  onchange={handleChange}
/>
