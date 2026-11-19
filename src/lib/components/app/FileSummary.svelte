<script lang="ts">
  import FileMusicIcon from '@lucide/svelte/icons/file-music';
  import { formatFileSize } from '$lib/files';

  interface Props {
    file: File;
  }

  let { file }: Props = $props();
</script>

<div class="flex items-center gap-3 rounded-lg border p-3">
  <span
    class="flex size-11 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary"
  >
    <FileMusicIcon class="size-5" />
  </span>
  <div class="min-w-0">
    <p class="truncate font-medium" title={file.name}>{file.name}</p>
    <p class="text-sm text-muted-foreground">
      {formatFileSize(file.size)}{file.type ? ` · ${file.type}` : ''}
    </p>
  </div>
</div>
