<script lang="ts">
  import LoaderCircleIcon from '@lucide/svelte/icons/loader-circle';
  import XIcon from '@lucide/svelte/icons/x';
  import { Button } from '$lib/components/ui/button';
  import { Progress } from '$lib/components/ui/progress';
  import { conversion } from '$lib/conversion.svelte';
</script>

<div class="space-y-5 py-2" aria-live="polite">
  <div class="flex items-center gap-3">
    <LoaderCircleIcon class="size-5 shrink-0 animate-spin text-primary" />
    <p class="flex-1 truncate text-sm font-medium">{conversion.message || 'Preparando...'}</p>
    <span class="text-sm text-muted-foreground tabular-nums">{conversion.progress}%</span>
  </div>
  <Progress value={conversion.progress} aria-label="Progresso da conversão" class="h-2" />
  <Button variant="outline" class="w-full" onclick={() => conversion.cancel()}>
    <XIcon />
    Cancelar
  </Button>
</div>
