<script lang="ts">
  import { cn } from '$lib/utils';

  interface Props {
    class?: string;
  }

  let { class: className }: Props = $props();
</script>

<!-- mp3 (arquivo, técnico) → 2 → txt (texto, orgânico) -->
<span class={cn('inline-flex items-baseline leading-none select-none', className)}>
  <span class="font-mono font-semibold tracking-tighter">mp3</span>
  <span class="mx-[0.12em] font-mono text-[0.55em] font-medium text-muted-foreground">2</span>
  <span class="font-display text-[1.15em] tracking-tight italic">txt</span>
</span>
