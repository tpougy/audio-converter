<script lang="ts">
  import { cn } from '$lib/utils';

  interface Props {
    class?: string;
  }

  let { class: className }: Props = $props();
</script>

<!-- opus (voz, orgânico) → 2 → mp3 (arquivo, técnico) -->
<span class={cn('inline-flex items-baseline leading-none select-none', className)}>
  <span class="font-display text-[1.15em] tracking-tight italic">opus</span>
  <span class="mx-[0.12em] font-mono text-[0.55em] font-medium text-muted-foreground">2</span>
  <span class="font-mono font-semibold tracking-tighter">mp3</span>
</span>
