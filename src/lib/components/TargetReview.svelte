<script lang="ts">
  import type { Session } from '../domain/types'
  import { targetReview } from '../domain/target-review'
  import { endStats } from '../domain/scoring'
  import Target from './Target.svelte'
  let {
    session,
    selectedEnd = $bindable(0),
    unitLabel,
    onedit,
  }: {
    session: Session
    selectedEnd?: number
    unitLabel: string
    onedit: (index: number) => void
  } = $props()
  let hotspots = $state(false)
  const allEnds = $derived(selectedEnd === -1)
  const showHotspots = $derived(allEnds && hotspots)
  const groups = $derived(targetReview(session, selectedEnd))
  const plotted = $derived(groups.reduce((sum, g) => sum + g.plotted, 0))
</script>

<section class="panel review-target" aria-label="End target review">
  <div class="panel-heading">
    <h2>
      {selectedEnd === -1 ? 'All ends' : `${unitLabel} ${selectedEnd + 1}`}
    </h2>
    <label
      >Review {unitLabel.toLowerCase()}<select bind:value={selectedEnd}
        ><option value={-1}>All ends · Entire round</option
        >{#each session.ends as end, i}<option value={i}
            >{unitLabel}
            {i + 1}{end.arrows.some(Boolean) ? '' : ' · No scores'}</option
          >{/each}</select
      ></label
    >
  </div>
  {#if allEnds}<button
      class="secondary hotspot-toggle"
      class:enabled={hotspots}
      aria-pressed={hotspots}
      disabled={!plotted}
      onclick={() => (hotspots = !hotspots)}
      >Hotspots {hotspots ? 'on' : 'off'}</button
    >{/if}
  {#if showHotspots && plotted}<p class="heatmap-help">
      <span class="heatmap-key"></span> Yellow → red: higher local concentration.
      Colors are relative within each target; this is a smoothed view of recorded
      placements, not a score map.
    </p>{/if}
  {#if groups.length > 1}<p>
      Different distances or target faces are shown separately so unlike Field
      stations are not combined.
    </p>{/if}
  {#each groups as group}
    <article class="review-group">
      {#if groups.length > 1}<h3>
          {group.round.distance} · {group.round.targetDiameterCm} cm · {group
            .round.targetFace?.label}
        </h3>
        <p>{unitLabel}s {group.ends.join(', ')}</p>{/if}
      <Target
        round={group.round}
        arrows={group.arrows}
        selected={null}
        interactive={false}
        shaftDiameterMm={session.shaftDiameterMm}
        onplace={() => {}}
        onselect={() => {}}
        hotspots={showHotspots && group.plotted > 0}
        denseMarkers={allEnds}
      />
      <p>
        {group.round.targetFace?.label} · {group.round.distance} · {group.total} points
      </p>
      <p class="muted">
        {group.plotted} of {group.count} scored arrows have recorded positions.{selectedEnd ===
        -1
          ? ' Dots show placements across all included ends.'
          : ''}
      </p>
      {#if selectedEnd !== -1}<div
          class="review-arrow-scores"
          aria-label="Reviewed arrow scores"
        >
          {#each endStats(session.ends[selectedEnd], group.round).arrows as arrow, i}<span
              >{i + 1}: <strong>{arrow?.score ?? '—'}</strong></span
            >{/each}
        </div>{/if}
      {#if !group.plotted}<p class="muted">
          {group.count
            ? 'Scores were entered without positions. No arrow locations to display.'
            : 'No arrows recorded yet.'}
        </p>{/if}
    </article>
  {/each}
  {#if selectedEnd !== -1}<button
      class="secondary"
      onclick={() => onedit(selectedEnd)}
      >Edit this {unitLabel.toLowerCase()}</button
    >{/if}
</section>

<style>
  .hotspot-toggle {
    min-height: 44px;
    margin-bottom: 8px;
  }
  .hotspot-toggle.enabled {
    border-color: var(--green);
  }
  .heatmap-help {
    font-size: 12px;
    line-height: 1.6;
  }
  .heatmap-key {
    display: inline-block;
    width: 64px;
    height: 10px;
    background: linear-gradient(90deg, #ffe000, #ff2500);
    margin-right: 6px;
    border-radius: 5px;
  }
  .review-group {
    margin: 14px 0;
  }
  .review-group + .review-group {
    border-top: 1px solid var(--line);
    padding-top: 16px;
  }
  h3 {
    font-size: 16px;
  }
</style>
