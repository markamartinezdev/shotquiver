<script lang="ts">
  import type { Session, Journey, SessionContext } from '../domain/types'
  import { emptyContext } from '../domain/context'
  let {
    session,
    journey,
    onchange,
  }: {
    session: Session
    journey?: Journey
    onchange: (context: SessionContext) => void
  } = $props()
  const context = $derived(session.context ?? emptyContext())
  const milestones = $derived(
    journey?.milestones?.filter((m) => m.kind === 'process') ?? []
  )
  function update(patch: Partial<SessionContext>) {
    onchange({ ...context, ...patch })
  }
</script>

<details class="session-context">
  <summary>Session details &amp; process check-in</summary>
  <p class="muted">Optional context for your progress and coach report.</p>
  <label
    >Session type<select
      value={session.context?.type ?? ''}
      onchange={(e) =>
        update({ type: e.currentTarget.value as SessionContext['type'] })}
      ><option value="" disabled>Choose session type</option><option
        value="practice">Practice</option
      ><option value="competition">Competition</option></select
    ></label
  >
  {#each ['equipment', 'conditions', 'focus'] as field}
    <label
      >{field === 'equipment'
        ? 'Equipment setup'
        : field === 'conditions'
          ? 'Conditions'
          : 'Training focus'}<input
        maxlength="500"
        value={context[field as 'equipment' | 'conditions' | 'focus']}
        onchange={(e) => update({ [field]: e.currentTarget.value })}
      /></label
    >
  {/each}
  {#if milestones.length}
    <label
      >Process milestone<select
        value={context.processMilestoneId}
        onchange={(e) =>
          update({
            processMilestoneId: e.currentTarget.value,
            processCompleted: false,
          })}
        ><option value="">Choose a process milestone</option
        >{#each milestones as m}<option value={m.id}>{m.name}</option
          >{/each}</select
      ></label
    >
    {#if milestones.some((m) => m.id === context.processMilestoneId)}
      <label class="check"
        ><input
          type="checkbox"
          checked={context.processCompleted}
          onchange={(e) =>
            update({ processCompleted: e.currentTarget.checked })}
        /> I met this process milestone during this session</label
      >
      <p class="muted">
        Self-reported. Counts once per session with at least one scored arrow.
      </p>
    {/if}
  {/if}
</details>

<style>
  details {
    margin-bottom: 1.25rem;
  }
  summary {
    cursor: pointer;
    padding: 0.75rem 0;
    font-weight: 700;
  }
  label {
    display: grid;
    gap: 0.4rem;
    margin: 0.75rem 0;
  }
  input,
  select {
    width: 100%;
    min-width: 0;
  }
  .check {
    display: flex;
    align-items: center;
  }
  .check input {
    width: auto;
  }
</style>
