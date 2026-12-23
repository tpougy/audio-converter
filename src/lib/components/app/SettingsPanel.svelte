<script lang="ts">
  import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
  import Settings2Icon from '@lucide/svelte/icons/settings-2';
  import { Button } from '$lib/components/ui/button';
  import * as Collapsible from '$lib/components/ui/collapsible';
  import { Label } from '$lib/components/ui/label';
  import * as Select from '$lib/components/ui/select';
  import { Switch } from '$lib/components/ui/switch';
  import * as ToggleGroup from '$lib/components/ui/toggle-group';
  import { Separator } from '$lib/components/ui/separator';
  import TranscriptionSettings from './TranscriptionSettings.svelte';
  import { conversion } from '$lib/conversion.svelte';
  import { makesMp3 } from '$lib/mode';
  import {
    BITRATES,
    MAX_BITRATE_LOW_RATE,
    SAMPLE_RATES,
    formatSampleRate,
    settings,
    type Bitrate,
    type ChannelMode,
    type SampleRate,
  } from '$lib/settings.svelte';

  interface Props {
    disabled?: boolean;
  }

  let { disabled = false }: Props = $props();

  let open = $state(false);
  const lowRate = $derived(settings.value.sampleRate < 32000);
</script>

<Collapsible.Root bind:open class="w-full">
  <Collapsible.Trigger
    class="flex w-full items-center gap-2 rounded-md text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
  >
    <Settings2Icon class="size-4 shrink-0" />
    <span class="font-medium whitespace-nowrap">Configurações</span>
    <span class="hidden truncate text-xs sm:inline">
      {makesMp3(conversion.nextMode) ? `(${settings.summary})` : ''}
    </span>
    <ChevronDownIcon
      class="ml-auto size-4 shrink-0 transition-transform {open ? 'rotate-180' : ''}"
    />
  </Collapsible.Trigger>

  <Collapsible.Content>
    <fieldset class="mt-4 space-y-5" {disabled}>
      <h3 class="text-sm font-medium">MP3</h3>
      <div class="space-y-2">
        <Label id="channels-label">Canais</Label>
        <ToggleGroup.Root
          type="single"
          variant="outline"
          class="w-full"
          aria-labelledby="channels-label"
          {disabled}
          bind:value={
            () => settings.value.channels,
            (v) => v && settings.update({ channels: v as ChannelMode })
          }
        >
          <ToggleGroup.Item value="mono" class="flex-1">Mono</ToggleGroup.Item>
          <ToggleGroup.Item value="stereo" class="flex-1">Estéreo</ToggleGroup.Item>
        </ToggleGroup.Root>
        <p class="text-xs text-muted-foreground">
          Mono basta para transcrição. Use estéreo só se o app de destino exigir.
        </p>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <div class="space-y-2">
          <Label for="bitrate-trigger">Bitrate</Label>
          <Select.Root
            type="single"
            {disabled}
            bind:value={
              () => String(settings.effectiveBitrate),
              (v) => settings.update({ bitrate: Number(v) as Bitrate })
            }
          >
            <Select.Trigger id="bitrate-trigger" class="w-full">
              {settings.effectiveBitrate} kbps
            </Select.Trigger>
            <Select.Content>
              {#each BITRATES as rate (rate)}
                <Select.Item
                  value={String(rate)}
                  label="{rate} kbps"
                  disabled={lowRate && rate > MAX_BITRATE_LOW_RATE}
                />
              {/each}
            </Select.Content>
          </Select.Root>
        </div>

        <div class="space-y-2">
          <Label for="samplerate-trigger">Amostragem</Label>
          <Select.Root
            type="single"
            {disabled}
            bind:value={
              () => String(settings.value.sampleRate),
              (v) => settings.update({ sampleRate: Number(v) as SampleRate })
            }
          >
            <Select.Trigger id="samplerate-trigger" class="w-full">
              {formatSampleRate(settings.value.sampleRate)}
            </Select.Trigger>
            <Select.Content>
              {#each SAMPLE_RATES as rate (rate)}
                <Select.Item value={String(rate)} label={formatSampleRate(rate)} />
              {/each}
            </Select.Content>
          </Select.Root>
        </div>
      </div>
      {#if lowRate}
        <p class="-mt-3 text-xs text-muted-foreground">
          Em 16 kHz o MP3 aceita no máximo {MAX_BITRATE_LOW_RATE} kbps.
        </p>
      {/if}

      <div class="flex items-center justify-between gap-3">
        <Label for="auto-download" class="font-normal">Baixar o MP3 automaticamente</Label>
        <Switch
          id="auto-download"
          {disabled}
          bind:checked={
            () => settings.value.autoDownload, (v) => settings.update({ autoDownload: v })
          }
        />
      </div>

      <Button
        variant="link"
        size="sm"
        class="h-auto px-0"
        {disabled}
        onclick={() => settings.resetMp3()}
      >
        Restaurar padrão
      </Button>
    </fieldset>
    <Separator class="my-5" />
    <TranscriptionSettings />
  </Collapsible.Content>
</Collapsible.Root>
