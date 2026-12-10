<script lang="ts">
  import { bowTypes, type EquipmentSetup } from '../domain/types'
  import { validateEquipment } from '../domain/equipment'

  let {
    setups,
    value,
    onselect,
    onsave,
    onremove,
    selectionOnly = false,
  }: {
    setups: EquipmentSetup[]
    value?: EquipmentSetup
    onselect: (setup?: EquipmentSetup) => void
    onsave?: (setup: EquipmentSetup) => void
    onremove?: (setup: EquipmentSetup) => void
    selectionOnly?: boolean
  } = $props()
  let draft = $state<EquipmentSetup | null>(null)
  let error = $state('')
  const fields = [
    ['limbWeightLb', 'Limb weight or draw weight (lb)'],
    ['bowLengthIn', 'Bow length (in)'],
    ['arrowLengthIn', 'Arrow length (in)'],
    ['arrowSpine', 'Arrow spine'],
    ['arrowMaterial', 'Arrow material'],
  ] as const

  function edit(setup?: EquipmentSetup) {
    error = ''
    draft = setup
      ? { ...setup }
      : {
          id: crypto.randomUUID(),
          name: '',
          bowType: 'Barebow',
          limbWeightLb: '',
          arrowDiameterMm: null,
          arrowLengthIn: '',
          arrowSpine: '',
          bowLengthIn: '',
          arrowMaterial: '',
          notes: '',
        }
  }

  function save() {
    try {
      const setup = validateEquipment({
        ...draft,
        arrowDiameterMm: draft?.arrowDiameterMm ?? null,
      })
      onsave?.(setup)
      onselect(setup)
      draft = null
    } catch (e) {
      error = e instanceof Error ? e.message : 'Could not save equipment setup.'
    }
  }
</script>

<fieldset class="equipment-picker">
  <legend
    >{onremove
      ? 'Saved equipment setups'
      : 'Equipment setup (optional)'}</legend
  >
  <label
    >Saved setup
    <select
      disabled={!!draft}
      value={value?.id ?? ''}
      onchange={(e) =>
        onselect(setups.find((setup) => setup.id === e.currentTarget.value))}
    >
      <option value=""
        >{onremove ? 'Choose a setup to manage' : 'No equipment setup'}</option
      >
      {#if value && !setups.some((setup) => setup.id === value?.id)}
        <option value={value.id}>{value.name} · Saved with this record</option>
      {/if}
      {#each setups as setup (setup.id)}<option value={setup.id}
          >{setup.name} · {setup.bowType}</option
        >{/each}
    </select>
  </label>
  {#if value}<p>
      {value.name} · {value.bowType}{value.arrowDiameterMm
        ? ` · ${value.arrowDiameterMm} mm shaft`
        : ''}
    </p>{/if}
  {#if !selectionOnly && !draft}<div class="equipment-actions">
      <button type="button" class="secondary" onclick={() => edit()}
        >Add equipment setup</button
      >
      {#if value}<button
          type="button"
          class="secondary"
          onclick={() =>
            edit(setups.find((setup) => setup.id === value?.id) ?? value)}
          >Edit setup</button
        >{/if}
      {#if value && onremove}<button
          type="button"
          class="secondary"
          onclick={() => value && onremove?.(value)}>Remove setup</button
        >{/if}
    </div>
  {/if}
  {#if draft}
    <div class="equipment-fields">
      <label>Setup name<input maxlength="80" bind:value={draft.name} /></label>
      <label
        >Bow type<select bind:value={draft.bowType}
          >{#each bowTypes as bow}<option value={bow}>{bow}</option
            >{/each}</select
        ></label
      >
      <label
        >Arrow diameter (mm)<input
          type="number"
          min="0.1"
          max="15"
          step="any"
          bind:value={draft.arrowDiameterMm}
        /></label
      >
      {#each fields as [field, label]}<label
          >{label}<input
            maxlength={field === 'arrowMaterial' ? 80 : 60}
            bind:value={draft[field]}
          /></label
        >{/each}
      <label class="wide"
        >Other equipment details<textarea
          rows="2"
          maxlength="500"
          bind:value={draft.notes}></textarea></label
      >
    </div>
    {#if error}<p role="alert">{error}</p>{/if}
    <div class="equipment-actions">
      <button type="button" class="primary" onclick={save}
        >Save equipment setup</button
      >
      <button type="button" class="secondary" onclick={() => (draft = null)}
        >Cancel setup edit</button
      >
    </div>
  {/if}
</fieldset>

<style>
  fieldset {
    min-width: 0;
    margin: 0 0 16px;
    padding: 14px;
    border: 1px solid var(--line);
    border-radius: 8px;
  }
  legend {
    padding: 0 6px;
    font-weight: 600;
  }
  label {
    display: grid;
    gap: 6px;
    font-size: 13px;
    min-width: 0;
  }
  input,
  select,
  textarea {
    width: 100%;
    min-width: 0;
    min-height: 44px;
    padding: 8px;
    border: 1px solid var(--line);
    border-radius: 6px;
    background: var(--surface, #fff);
    color: var(--text);
    font: inherit;
  }
  p {
    font-size: 13px;
    overflow-wrap: anywhere;
  }
  .equipment-fields {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 180px), 1fr));
    gap: 12px;
    margin-top: 12px;
  }
  .wide {
    grid-column: 1 / -1;
  }
  .equipment-actions {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    margin-top: 10px;
  }
  button {
    min-height: 44px;
  }
</style>
