<script lang="ts">
  import TriangleAlertIcon from '@lucide/svelte/icons/triangle-alert';
  import RotateCcwIcon from '@lucide/svelte/icons/rotate-ccw';
  import { Button } from '$lib/components/ui/button';
  import { conversion } from '$lib/conversion.svelte';

  interface Props {
    message: string;
    canRetry: boolean;
  }

  let { message, canRetry }: Props = $props();
</script>

<div class="space-y-5" role="alert">
  <div class="flex flex-col items-center gap-2 text-center">
    <TriangleAlertIcon class="size-12 text-destructive" />
    <h2 class="text-lg font-semibold">Algo deu errado</h2>
    <p class="text-sm text-muted-foreground">{message}</p>
  </div>
  <div class="grid gap-2">
    {#if canRetry}
      <Button onclick={() => conversion.retry()}>
        <RotateCcwIcon />
        Tentar novamente
      </Button>
    {/if}
    <Button variant={canRetry ? 'ghost' : 'default'} onclick={() => conversion.reset()}>
      Escolher outro arquivo
    </Button>
  </div>
</div>
