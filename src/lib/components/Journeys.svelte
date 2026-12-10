<script lang="ts">
  import {
    createJourney,
    journeyRound,
    journeyStats,
    validateJourney,
    matchesJourney,
  } from '../domain/journeys'
  import { targetFaceOptions } from '../domain/rounds'
  import { sessionStats } from '../domain/scoring'
  import type {
    EquipmentSetup,
    Journey,
    RoundDefinition,
    Session,
  } from '../domain/types'
  import EquipmentPicker from './EquipmentPicker.svelte'
  import Icon from './Icon.svelte'
  import { coachReport, sessionCsv, downloadReport } from '../domain/reports'

  let {
    journeys,
    equipmentSetups,
    onsaveequipment,
    sessions,
    currentRound,
    availableRounds,
    selectedId = $bindable(''),
    onsave,
    onstart,
    onopen,
    onexport,
    onimport,
    onadd,
    importBusy,
  }: {
    journeys: Journey[]
    equipmentSetups: EquipmentSetup[]
    onsaveequipment: (setup: EquipmentSetup) => void
    sessions: Session[]
    currentRound: RoundDefinition
    availableRounds: RoundDefinition[]
    selectedId?: string
    onsave: (journey: Journey) => void
    onstart: (journey: Journey) => void
    onopen: (session: Session) => void
    onexport: () => void
    onimport: () => void
    onadd: (journey: Journey, ids: string[]) => void
    importBusy: boolean
  } = $props()
  let draft = $state<Journey | null>(null)
  let editing = $state(false)
  let error = $state('')
  let showArchived = $state(false)
  let addingFor = $state('')
  let chosenSessions = $state<string[]>([])
  const visible = $derived(journeys.filter((j) => showArchived || !j.archived))
  const selected = $derived(
    visible.find((j) => j.id === selectedId) ?? visible[0]
  )
  const round = $derived(selected ? journeyRound(selected) : currentRound)
  const stats = $derived(selected ? journeyStats(selected, sessions) : null)
  const candidates = $derived(
    selected
      ? sessions.filter(
          (s) => s.journeyId !== selected.id && matchesJourney(s, selected)
        )
      : []
  )
  const chosen = $derived(
    candidates.filter((s) => chosenSessions.includes(s.id))
  )
  const draftRound = $derived(draft ? journeyRound(draft) : currentRound)
  const chartFloor = $derived(
    stats?.completed.length
      ? Math.max(
          0,
          Math.floor(
            (Math.min(
              ...stats.completed.map((e) => e.stats.total),
              selected?.goalScore ?? stats.max
            ) -
              stats.max * 0.04) /
              10
          ) * 10
        )
      : 0
  )
  const chartCeiling = $derived(
    stats
      ? Math.min(
          stats.max,
          Math.ceil(
            (Math.max(
              ...stats.completed.map((e) => e.stats.total),
              selected?.goalScore ?? 0
            ) +
              stats.max * 0.04) /
              10
          ) * 10
        )
      : 100
  )
  const x = (i: number) =>
    48 +
    (stats!.completed.length === 1
      ? 266
      : (i * 532) / (stats!.completed.length - 1))
  const y = (score: number) =>
    170 - ((score - chartFloor) / Math.max(1, chartCeiling - chartFloor)) * 140
  const line = $derived(
    stats?.completed.map((e, i) => `${x(i)},${y(e.stats.total)}`).join(' ') ??
      ''
  )
  const number = (v: number | null, digits = 1) =>
    v === null ? '—' : v.toFixed(digits)
  const date = (v: string) =>
    new Date(v.length === 10 ? v + 'T12:00:00' : v).toLocaleDateString(
      undefined,
      { month: 'short', day: 'numeric', year: 'numeric' }
    )

  function begin(j?: Journey) {
    editing = !!j
    draft = j
      ? {
          ...structuredClone(j),
          milestones: (j.milestones ?? []).map((m) => ({
            ...m,
            kind: m.kind ?? 'score',
            requiredHits: m.requiredHits ?? 1,
          })),
        }
      : createJourney(currentRound)
    error = ''
  }
  function format(id: string) {
    const chosen = availableRounds.find((r) => r.id === id)
    if (!chosen || !draft) return
    const next = createJourney(chosen)
    draft = {
      ...draft,
      roundId: next.roundId,
      targetFace: next.targetFace,
      customConfig: next.customConfig,
      goalScore: null,
      milestones: [],
    }
  }
  function save(event: SubmitEvent) {
    event.preventDefault()
    try {
      const next = validateJourney({
        ...draft,
        updatedAt: new Date().toISOString(),
      })
      onsave(next)
      selectedId = next.id
      draft = null
    } catch (e) {
      error = e instanceof Error ? e.message : 'Could not save journey.'
    }
  }
  function addMilestone() {
    if (!draft || (draft.milestones?.length ?? 0) >= 20) return
    draft.milestones = [
      ...(draft.milestones ?? []),
      {
        id: crypto.randomUUID(),
        name: `Milestone ${(draft.milestones?.length ?? 0) + 1}`,
        kind: 'score',
        requiredHits: 1,
        score:
          draftRound.ends * draftRound.arrowsPerEnd * draftRound.maxArrowScore,
        targetDate: '',
      },
    ]
  }
</script>

<div class="journeys">
  <div class="journey-toolbar">
    <p>
      Choose a competition format, give your practice a purpose, and see the
      work add up.
    </p>
    <button class="primary" onclick={() => begin()}
      ><Icon name="plus" size={18} /> Create journey</button
    >
  </div>

  {#if draft}
    <form
      class="panel journey-form"
      onsubmit={save}
      aria-label={editing ? 'Edit journey' : 'Create journey'}
    >
      <h2>{editing ? 'Refine your goal.' : 'Where are you heading?'}</h2>
      <div class="journey-fields">
        <label class="wide"
          >Journey name<input
            required
            maxlength="80"
            placeholder="Indoor championship preparation"
            bind:value={draft.name}
          /></label
        >
        <label class="wide"
          >Competition format<select
            value={draftRound.id}
            disabled={editing}
            onchange={(e) => format(e.currentTarget.value)}
            >{#each availableRounds as r}<option value={r.id}>{r.name}</option
              >{/each}</select
          ></label
        >
        <label class="wide"
          >Target face<select bind:value={draft.targetFace} disabled={editing}
            >{#each targetFaceOptions(draftRound) as face}<option
                value={face.id}>{face.label}</option
              >{/each}</select
          ></label
        >
        <label
          >Competition date (optional)<input
            type="date"
            bind:value={draft.competitionDate}
          /></label
        >
        <label
          >Goal score (optional)<input
            type="number"
            min="1"
            max={draftRound.ends *
              draftRound.arrowsPerEnd *
              draftRound.maxArrowScore}
            step="1"
            value={draft.goalScore ?? ''}
            oninput={(e) =>
              draft &&
              (draft.goalScore =
                e.currentTarget.value === ''
                  ? null
                  : e.currentTarget.valueAsNumber)}
          /></label
        >
        <label class="wide"
          >Bow / division / equipment<input
            maxlength="120"
            placeholder="Barebow · current indoor setup"
            bind:value={draft.equipment}
          /></label
        >
        <label class="wide"
          >Practice focus<textarea
            maxlength="2000"
            rows="3"
            placeholder="A repeatable anchor and a calm finish. Note what worked after each session."
            bind:value={draft.focus}></textarea></label
        >
      </div>
      <EquipmentPicker
        setups={equipmentSetups}
        value={draft.equipmentSetup}
        onselect={(setup) => {
          if (draft) draft.equipmentSetup = setup
        }}
        onsave={onsaveequipment}
      />
      <fieldset class="milestone-editor">
        <legend>Milestones (optional)</legend>
        <p class="journey-help">
          Build stepping stones toward your competition. Use these instead of,
          or alongside, an overall goal score. A completed round at or above the
          score counts toward score milestones. Process milestones use your
          session check-in. Repetitions count across the whole journey, not
          consecutive sessions.
        </p>
        {#each draft.milestones ?? [] as milestone, i (milestone.id)}
          <div class="milestone-fields">
            <label
              >Milestone {i + 1} type<select bind:value={milestone.kind}
                ><option value="score">Score</option><option value="process"
                  >Process</option
                ></select
              ></label
            >
            <label
              >Milestone {i + 1} name<input
                required
                maxlength="80"
                bind:value={milestone.name}
              /></label
            >
            {#if milestone.kind !== 'process'}<label
                >Milestone {i + 1} score<input
                  required
                  type="number"
                  min="1"
                  max={draftRound.ends *
                    draftRound.arrowsPerEnd *
                    draftRound.maxArrowScore}
                  step="1"
                  bind:value={milestone.score}
                /></label
              >{/if}
            <label
              >Milestone {i + 1} repetitions<input
                required
                type="number"
                min="1"
                max="100"
                step="1"
                bind:value={milestone.requiredHits}
              /></label
            >
            <label
              >Milestone {i + 1} date (optional)<input
                type="date"
                bind:value={milestone.targetDate}
              /></label
            >
            <button
              class="secondary"
              type="button"
              aria-label={`Remove milestone ${i + 1}`}
              onclick={() =>
                draft &&
                (draft.milestones = draft.milestones?.filter(
                  (m) => m.id !== milestone.id
                ))}>Remove</button
            >
          </div>
        {/each}
        <button
          class="secondary"
          type="button"
          disabled={(draft.milestones?.length ?? 0) >= 20}
          onclick={addMilestone}
          ><Icon name="plus" size={16} /> Add milestone</button
        >
      </fieldset>
      <p class="journey-help">
        {draftRound.distance} · {draftRound.ends} × {draftRound.arrowsPerEnd} arrows
        · maximum {draftRound.ends *
          draftRound.arrowsPerEnd *
          draftRound.maxArrowScore}. Round and face stay fixed after creation to
        keep comparisons meaningful. For a custom format, build a custom round
        in Practice first.
      </p>
      {#if error}<p role="alert">{error}</p>{/if}
      <div class="journey-actions">
        <button class="primary" type="submit">Save journey</button><button
          class="secondary"
          type="button"
          onclick={() => (draft = null)}>Cancel</button
        >
      </div>
    </form>
  {/if}

  <div class="journey-picker">
    <label
      >Journey<select
        value={selected?.id ?? ''}
        onchange={(e) => (selectedId = e.currentTarget.value)}
        disabled={!visible.length}
        >{#if !visible.length}<option value="">No active journeys yet</option
          >{/if}{#each visible as j}<option value={j.id}
            >{j.name}{j.archived ? ' · archived' : ''}</option
          >{/each}</select
      ></label
    >
    <label class="archive-toggle"
      ><input type="checkbox" bind:checked={showArchived} /> Show archived</label
    >
  </div>

  {#if selected && stats}
    <section class="panel journey-overview" aria-labelledby="journey-name">
      <div class="journey-overview-heading">
        <div>
          <span class="eyebrow"
            >{selected.archived
              ? 'ARCHIVED JOURNEY'
              : 'YOUR NEXT CHAPTER'}</span
          >
          <h2 id="journey-name">{selected.name}</h2>
          <p>{round.name} · {round.distance}<br />{round.targetFace?.label}</p>
        </div>
        <button
          class="primary"
          disabled={selected.archived}
          onclick={() => onstart(selected)}
          >Start journey session <Icon name="arrow" size={18} /></button
        >
      </div>
      {#if selected.competitionDate}<p>
          Competition: <strong>{date(selected.competitionDate)}</strong>
        </p>{/if}
      {#if selected.equipment}<p>{selected.equipment}</p>{/if}
      {#if selected.equipmentSetup}<p>
          Equipment setup: {selected.equipmentSetup.name} · {selected
            .equipmentSetup.bowType}
        </p>{/if}
      {#if selected.focus}<p class="journey-focus">
          <strong>Your practice focus</strong><br />{selected.focus}
        </p>{/if}
      {#if selected.goalScore !== null}<div class="journey-goal">
          <div>
            <strong>Goal: {selected.goalScore} / {stats.max}</strong><span
              >{stats.goalHits} of {stats.completed.length} completed rounds at goal</span
            >
          </div>
          <progress
            max={selected.goalScore}
            value={Math.min(selected.goalScore, stats.recent ?? 0)}
            aria-label="Recent average toward goal"
          ></progress><small
            >Latest {Math.min(3, stats.completed.length)} completed rounds average:
            {number(stats.recent)}. This is practice progress, not a competition
            prediction.</small
          >
        </div>{/if}
      <div class="journey-actions">
        <button
          class="secondary"
          disabled={selected.archived}
          onclick={() => {
            addingFor = addingFor === selected.id ? '' : selected.id
            chosenSessions = []
          }}>Add sessions</button
        >
        <button class="secondary" onclick={() => begin(selected)}
          >Edit goal & details</button
        ><button
          class="secondary"
          onclick={() =>
            onsave({
              ...selected,
              archived: !selected.archived,
              updatedAt: new Date().toISOString(),
            })}
          >{selected.archived ? 'Restore journey' : 'Archive journey'}</button
        ><button class="secondary" onclick={onexport}>Export journal</button>
        <button
          class="secondary"
          onclick={() =>
            selected &&
            downloadReport(
              coachReport(selected, sessions),
              'shotquiver-coach-report.html',
              'text/html'
            )}>Coach report</button
        >
        <button
          class="secondary"
          onclick={() =>
            selected &&
            downloadReport(
              sessionCsv(selected, sessions),
              'shotquiver-sessions.csv',
              'text/csv'
            )}>Session CSV</button
        >
      </div>
    </section>

    {#if addingFor === selected.id && !selected.archived}
      <section
        class="panel journey-import"
        aria-labelledby="add-sessions-heading"
      >
        <h2 id="add-sessions-heading">Add practice to this journey</h2>
        <p>
          Choose past sessions below, or import a JSON backup and then select
          the sessions to add. Only matching rounds and target faces appear.
        </p>
        <div class="journey-actions">
          <button class="secondary" disabled={importBusy} onclick={onimport}
            >{importBusy ? 'Importing…' : 'Import JSON backup'}</button
          ><button
            class="secondary"
            disabled={!candidates.length}
            onclick={() => (chosenSessions = candidates.map((s) => s.id))}
            >Select all matching</button
          ><button class="secondary" onclick={() => (chosenSessions = [])}
            >Clear selection</button
          >
        </div>
        {#if !candidates.length}<p class="journey-help">
            No matching sessions to add yet. Sessions already in this journey
            are not repeated.
          </p>{/if}
        <div class="journey-import-list">
          {#each candidates as s}{@const result =
              sessionStats(s)}{@const previous = journeys.find(
              (j) => j.id === s.journeyId
            )}
            <label class="journey-import-row"
              ><input
                type="checkbox"
                checked={chosenSessions.includes(s.id)}
                onchange={(e) =>
                  (chosenSessions = e.currentTarget.checked
                    ? [...chosenSessions, s.id]
                    : chosenSessions.filter((id) => id !== s.id))}
              /><span
                ><strong
                  >{date(s.createdAt)} · {result.total} / {result.max}</strong
                ><small
                  >{result.complete ? 'Complete' : 'In progress'} · {result.count}
                  arrows{previous
                    ? ` · Move from ${previous.name}`
                    : ' · Independent practice'}</small
                >{#if s.notes}<small>{s.notes}</small>{/if}</span
              ></label
            >
          {/each}
        </div>
        <p class="journey-help">
          Adding keeps scores and notes unchanged. Selected sessions already in
          another journey move to this one; you can reassign them later.
        </p>
        <div class="journey-actions">
          <button
            class="primary"
            disabled={!chosen.length || importBusy}
            onclick={() => {
              onadd(
                selected,
                chosen.map((s) => s.id)
              )
              chosenSessions = []
              addingFor = ''
            }}
            >Add {chosen.length} selected {chosen.length === 1
              ? 'session'
              : 'sessions'}</button
          ><button class="secondary" onclick={() => (addingFor = '')}
            >Cancel adding sessions</button
          >
        </div>
      </section>
    {/if}

    {#if stats.milestones.length}
      <section
        class="panel journey-milestones"
        aria-labelledby="milestones-heading"
      >
        <h2 id="milestones-heading">Your milestones</h2>
        <p class="journey-help">
          {stats.milestones.filter((m) => m.reachedAt).length} of {stats
            .milestones.length} reached. Score milestones require completed rounds.
          Process milestones count self-reported check-ins on sessions with scored
          arrows.
        </p>
        {#each stats.milestones as milestone}
          <article class:reached={!!milestone.reachedAt}>
            <div>
              <strong>{milestone.name}</strong><span
                >{milestone.hits} / {milestone.requiredHits ?? 1}
                {milestone.kind === 'process'
                  ? 'check-ins'
                  : `rounds ≥ ${milestone.score}`}</span
              >
            </div>
            <progress
              max={milestone.requiredHits ?? 1}
              value={Math.min(milestone.requiredHits ?? 1, milestone.hits)}
              aria-label={`${milestone.name} progress`}
            ></progress>
            <p>
              {milestone.reachedAt
                ? `Reached ${date(milestone.reachedAt)}`
                : 'In progress'}{milestone.targetDate
                ? ` · Target ${date(milestone.targetDate)}`
                : ''}
            </p>
          </article>
        {/each}
      </section>
    {/if}

    <div class="journey-metrics" aria-label="Journey statistics">
      <div class="panel">
        <span>PERSONAL BEST</span><strong
          >{number(stats.best, 0)}<small> / {stats.max}</small></strong
        >
        <p>Completed rounds only</p>
      </div>
      <div class="panel">
        <span>RECENT AVERAGE</span><strong>{number(stats.recent)}</strong>
        <p>Latest {Math.min(3, stats.completed.length)} completed rounds</p>
      </div>
      <div class="panel">
        <span>RECENT CHANGE</span><strong
          >{stats.change === null
            ? '—'
            : (stats.change > 0 ? '+' : '') + number(stats.change)}</strong
        >
        <p>Last 3 vs previous 3; needs 6 completed rounds</p>
      </div>
      <div class="panel">
        <span>ROUND CONSISTENCY</span><strong
          >{number(stats.spread)}<small> pts</small></strong
        >
        <p>
          Score standard deviation; lower means steadier. Needs 2 completed
          rounds.
        </p>
      </div>
    </div>

    <section class="panel journey-chart" aria-label="Score trend">
      <div class="journey-section-heading">
        <h2>Every round tells a story.</h2>
        <span
          >{stats.completed.length} complete · {stats.entries.length -
            stats.completed.length} in progress</span
        >
      </div>
      {#if stats.completed.length}
        <svg
          viewBox="0 0 640 205"
          role="img"
          aria-label={`Completed round score trend, from ${stats.completed[0].stats.total} to ${stats.latest}. All scores are listed below.`}
        >
          {#each [chartFloor, (chartFloor + chartCeiling) / 2, chartCeiling] as tick}<line
              x1="48"
              y1={y(tick)}
              x2="580"
              y2={y(tick)}
              class="chart-grid"
            /><text x="39" y={y(tick) + 4} text-anchor="end"
              >{number(tick, 0)}</text
            >{/each}
          {#if selected.goalScore !== null}<line
              x1="48"
              y1={y(selected.goalScore)}
              x2="580"
              y2={y(selected.goalScore)}
              class="chart-goal"
            /><text x="586" y={y(selected.goalScore) + 4}>Goal</text>{/if}
          <polyline points={line} class="chart-line" />
          {#each stats.completed as entry, i}<circle
              cx={x(i)}
              cy={y(entry.stats.total)}
              r="4"
              class="chart-point"
              ><title
                >{date(entry.session.createdAt)}: {entry.stats.total} / {stats.max}</title
              ></circle
            >{/each}
          <text x="48" y="197"
            >{date(stats.completed[0].session.createdAt)}</text
          ><text x="580" y="197" text-anchor="end"
            >{date(stats.completed.at(-1)!.session.createdAt)}</text
          >
        </svg>
        <p class="journey-help">
          Rounds are ordered by session start time. The score axis is zoomed;
          partial sessions are excluded.
        </p>
      {:else}<p class="journey-empty">
          Finish your first journey round to start the trend. You can still
          track arrows and review partial sessions below.
        </p>{/if}
    </section>

    <section class="panel journey-breakdown" aria-label="Practice metrics">
      <h2>The details behind your score.</h2>
      <p class="journey-help">
        All linked sessions, including unfinished practice. Misses and
        triple-spot penalties count in scoring statistics.
      </p>
      <dl class="journey-numbers">
        <div>
          <dt>Arrows shot</dt>
          <dd>{stats.count}</dd>
        </div>
        <div>
          <dt>Points per arrow</dt>
          <dd>{number(stats.arrowAverage, 2)} / {round.maxArrowScore}</dd>
        </div>
        <div>
          <dt>Miss rate</dt>
          <dd>{number(stats.missRate)}%</dd>
        </div>
        {#if round.family === 'usaa-indoor'}<div>
            <dt>10 rate</dt>
            <dd>
              {stats.count ? number((stats.tens / stats.count) * 100) : '—'}%
            </dd>
          </div>
          <div>
            <dt>9 count</dt>
            <dd>{stats.nines}</dd>
          </div>{:else if round.scores.includes('X')}<div>
            <dt>X rate</dt>
            <dd>
              {stats.count ? number((stats.xs / stats.count) * 100) : '—'}%
            </dd>
          </div>{/if}
        {#if round.family === 'usaa-outdoor'}<div>
            <dt>10 count (includes X)</dt>
            <dd>{stats.tens}</dd>
          </div>{/if}
      </dl>
      <div class="score-distribution" aria-label="Score distribution">
        {#each round.scores as score}<div>
            <span>{score === 'M' ? 'Miss' : score}</span><progress
              max={Math.max(stats.count, 1)}
              value={stats.distribution[score]}
              aria-label={`${score} scores`}
            ></progress><strong>{stats.distribution[score]}</strong>
          </div>{/each}
      </div>
      {#if !round.stations}<dl class="journey-numbers">
          <div>
            <dt>Mean distance from target center</dt>
            <dd>{number(stats.centerDistance, 2)} cm</dd>
          </div>
          <div>
            <dt>Within-end group spread (RMS)</dt>
            <dd>{number(stats.groupSpread, 2)} cm</dd>
          </div>
        </dl>
        <p class="journey-help">
          Center distance uses {stats.plotted} plotted arrows of {stats.count}.
          Group spread uses {stats.groupArrows} plotted arrows across {stats.groupEnds}
          ends with at least 3 placements. It measures distance from each end’s group
          center, not group diameter. Smaller is tighter. Spots are aligned to their
          own centers. Button-only arrows have no position data.
        </p>{/if}
    </section>

    <section class="panel journey-insights" aria-labelledby="insights-heading">
      <h2 id="insights-heading">Your training insights</h2>
      <p>
        Compare practice with competition. These use the same round and face;
        equipment and conditions can still differ.
      </p>
      <div class="context-comparison">
        {#each stats.contexts as context}
          <article>
            <h3>
              {context.type === 'practice'
                ? 'Practice'
                : context.type === 'competition'
                  ? 'Competition'
                  : 'Type not recorded'}
            </h3>
            <strong
              >{number(context.average)}
              <small>/ {stats.max} average</small></strong
            >
            <p>
              {context.completed} completed rounds · {context.sessions} sessions<br
              />Best: {context.best ?? '—'}
            </p>
          </article>
        {/each}
      </div>
      {#if stats.contexts[0].average !== null && stats.contexts[1].average !== null}
        <p>
          <strong
            >Competition average is {Math.abs(
              stats.contexts[1].average - stats.contexts[0].average
            ).toFixed(1)} points {stats.contexts[1].average >=
            stats.contexts[0].average
              ? 'higher'
              : 'lower'} than practice.</strong
          > This describes these sessions; it does not identify a cause or predict
          your next score.
        </p>
      {:else}<p class="journey-help">
          Record completed practice and competition rounds to see the average
          difference. Older sessions stay “Type not recorded” until you add
          their session details.
        </p>{/if}
      <p class="journey-help">
        Averages and best scores exclude unfinished rounds. Review the sample
        counts before drawing conclusions. Use the session review below to
        compare conditions, setup, focus, and process check-ins.
      </p>
      <details>
        <summary>What to work on next</summary>
        <ul>
          <li>
            Use your recent average and score variation alongside your personal
            best. Repeated qualifying scores count toward your score milestones.
          </li>
          <li>
            Review your miss rate and score distribution to choose a specific
            focus for your next session.
          </li>
          <li>
            Compare group spread with distance from center. Tight groups can
            still be off-center; manually placed arrows are approximate.
          </li>
          <li>
            Choose a process you can observe, such as following your shot
            routine. Check it in after practice and review it alongside scores.
          </li>
        </ul>
      </details>
      <p class="journey-help">
        To share these insights, download the Coach report or Session CSV above.
        Open the report in a browser to print or save as PDF.
      </p>
    </section>

    <section
      class="panel journey-sessions"
      aria-labelledby="journey-sessions-heading"
    >
      <h2 id="journey-sessions-heading">Session review</h2>
      {#if !stats.entries.length}<p>
          No sessions yet. Start a journey session above, or link matching past
          sessions from Practice.
        </p>{/if}{#each [...stats.entries].reverse() as entry}<article>
          <div>
            <strong
              >{date(entry.session.createdAt)} · {entry.stats.total} / {stats.max}</strong
            >
            <p>
              {entry.stats.complete ? 'Complete' : 'In progress'} · {entry.stats
                .count} arrows · {entry.stats.average.toFixed(2)} per arrow
            </p>
            {#if entry.session.notes}<p class="journey-session-note">
                {entry.session.notes}
              </p>{/if}
            <details class="session-review-details">
              <summary
                >{entry.session.context?.type === 'competition'
                  ? 'Competition'
                  : entry.session.context?.type === 'practice'
                    ? 'Practice'
                    : 'Type not recorded'} · Session details</summary
              >
              <p>
                <strong>Equipment:</strong>
                {entry.session.equipmentSetup?.name ||
                  entry.session.context?.equipment ||
                  'Not recorded'}<br />
                <strong>Conditions:</strong>
                {entry.session.context?.conditions || 'Not recorded'}<br />
                <strong>Focus:</strong>
                {entry.session.context?.focus || 'Not recorded'}
              </p>
              {#if entry.session.context?.processMilestoneId}
                <p>
                  <strong>Process:</strong>
                  {selected.milestones?.find(
                    (m) => m.id === entry.session.context?.processMilestoneId
                  )?.name ?? 'Milestone no longer in this journey'} — {entry
                    .session.context.processCompleted
                    ? 'Met (self-reported)'
                    : 'Not marked met'}
                </p>
              {/if}
              <p class="journey-help">
                Use {entry.stats.complete ? 'Review' : 'Resume'} to update these details.
              </p>
            </details>
          </div>
          <button class="secondary" onclick={() => onopen(entry.session)}
            >{entry.stats.complete ? 'Review' : 'Resume'}</button
          >
        </article>{/each}
    </section>
  {:else if !draft}<section class="panel journey-empty">
      <Icon name="chart" size={36} />
      <h2>Give your practice a direction.</h2>
      <p>
        Create a journey for your next competition or a personal goal. Each
        session will use the same round and target face, keeping your progress
        comparable.
      </p>
    </section>{/if}

  <details class="panel journey-learn">
    <summary>How to use your training statistics</summary>
    <p>
      Use your recent average alongside your best score. A single personal best
      is encouraging; repeated scores near your goal show consistency. Review
      misses and score distribution to choose a focus, then record conditions
      and technique observations in session notes.
    </p>
    <p>
      Score standard deviation here describes variation across completed
      practice rounds. These statistics are descriptive, not an official
      handicap or a readiness rating. A tighter group can still be off-center,
      so read group spread alongside center distance.
    </p>
    <p>
      USA Archery’s <a
        href="https://www.usarchery.org/news/end-of-season-evaluation-and-planning"
        target="_blank"
        rel="noreferrer">goal-setting guidance</a
      > recommends working backward from a season goal and reviewing progress. Pair
      a score goal with a process focus you can act on each session.
    </p>
    <h3>Learn from other archers</h3>
    <p>
      In World Archery’s <a
        href="https://www.worldarchery.sport/news/126545/top-tips-preparing-big-archery-competition"
        target="_blank"
        rel="noreferrer">competition preparation interviews</a
      >, Reo Wilde describes practicing the actual event format, and Crystal
      Gauvin explains simulating matches against past competition results. Use
      the principles to plan your own practice; this tracker compares you with
      your own history.
    </p>
  </details>
</div>
