<script lang="ts">
  import type { Session, Journey } from '../domain/types'
  import { dashboardStats } from '../domain/dashboard'
  import { journeyStats, journeyRound } from '../domain/journeys'
  import { sessionRound } from '../domain/rounds'
  import { sessionStats } from '../domain/scoring'
  import Icon from './Icon.svelte'
  let {
    sessions,
    journeys,
    onstart,
    onopen,
    onjourneys,
    onhistory,
  }: {
    sessions: Session[]
    journeys: Journey[]
    onstart: (j: Journey) => void
    onopen: (s: Session) => void
    onjourneys: (id?: string) => void
    onhistory: () => void
  } = $props()
  const data = $derived(dashboardStats(sessions, journeys))
  let formatKey = $state('')
  const format = $derived(
    data.formats.find((f) => f.key === formatKey) ?? data.formats[0]
  )
  const journey = $derived(data.topJourney)
  const progress = $derived(journey ? journeyStats(journey, sessions) : null)
  const last = $derived(data.lastSession)
  const lastStats = $derived(last ? sessionStats(last) : null)
  const n = (value: number | null) => (value === null ? '—' : value.toFixed(1))
  const date = (value: string) =>
    new Date(value).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
  const chart = $derived(format?.completed.slice(-12) ?? [])
  const points = $derived(
    chart
      .map(
        (e, i) =>
          `${40 + (i * 520) / Math.max(1, chart.length - 1)},${180 - (e.stats.total / (format?.max ?? 1)) * 150}`
      )
      .join(' ')
  )
</script>

<div class="dashboard">
  <section class="dashboard-quick" aria-label="Quick start">
    <article class="panel dashboard-feature">
      <span class="eyebrow">YOUR TOP JOURNEY</span>
      {#if journey && progress}
        <h2>{journey.name}</h2>
        <p>
          {journeyRound(journey).name} · {journeyRound(journey).targetFace
            ?.label}
        </p>
        <div class="dashboard-mini">
          <strong>{progress.completed.length}</strong> completed rounds
          <span>·</span>
          <strong
            >{progress.milestones.filter((m) => m.reachedAt).length}/{progress
              .milestones.length}</strong
          > milestones
        </div>
        {#if journey.focus}<p class="dashboard-focus">{journey.focus}</p>{/if}
        <div class="dashboard-actions">
          <button class="primary" onclick={() => onstart(journey)}
            >Start Journey session <Icon name="arrow" size={17} /></button
          ><button class="secondary" onclick={() => onjourneys(journey.id)}
            >View Journey</button
          >
        </div>
        <p class="dashboard-help">
          Your most recently practiced active Journey, or your latest updated
          Journey if none has scored sessions.
        </p>
      {:else}
        <h2>Give your practice a direction.</h2>
        <p>
          Journeys are optional. Set milestones for an upcoming competition or
          keep practicing independently.
        </p>
        <button class="secondary" onclick={() => onjourneys()}
          >Explore Journeys <Icon name="arrow" size={17} /></button
        >
      {/if}
    </article>
    <article class="panel">
      <span class="eyebrow">YOUR LAST SESSION</span>
      {#if last && lastStats}
        <h2>{sessionRound(last).name}</h2>
        <p>{date(last.createdAt)} · {sessionRound(last).targetFace?.label}</p>
        <div class="dashboard-score">
          <strong>{lastStats.total}</strong><span
            >/ {sessionRound(last).ends *
              sessionRound(last).arrowsPerEnd *
              sessionRound(last).maxArrowScore}</span
          >
        </div>
        <p>
          {lastStats.complete ? 'Completed' : 'In progress'} · {lastStats.count} arrows
          · {lastStats.completedEnds}/{last.ends.length} ends saved
        </p>
        <div class="dashboard-actions">
          <button class="primary" onclick={() => onopen(last)}
            >{lastStats.complete
              ? 'Review last session'
              : 'Resume last session'}
            <Icon name="arrow" size={17} /></button
          ><button class="secondary" onclick={onhistory}>Session history</button
          >
        </div>
      {:else}<h2>Your first arrow starts here.</h2>
        <p>
          Choose New session above to start scoring. Your latest scored session
          will appear here, ready to resume or review.
        </p>{/if}
    </article>
  </section>

  <section aria-labelledby="overall-heading">
    <h2 id="overall-heading">Your practice at a glance</h2>
    <div class="dashboard-metrics">
      <article class="panel">
        <span>Arrows scored</span><strong>{data.arrows.toLocaleString()}</strong
        ><small>All rounds · all time</small>
      </article>
      <article class="panel">
        <span>Sessions</span><strong>{data.entries.length}</strong><small
          >{data.completed} completed · {data.entries.length - data.completed} in
          progress</small
        >
      </article>
      <article class="panel">
        <span>Arrows in the last 30 days</span><strong
          >{data.recentArrows.toLocaleString()}</strong
        ><small>Includes today</small>
      </article>
      <article class="panel">
        <span>Shooting days</span><strong>{data.practiceDays}</strong><small
          >Last 30 days · session start dates</small
        >
      </article>
    </div>
  </section>

  <section class="panel" aria-labelledby="performance-heading">
    <div class="dashboard-section-heading">
      <div>
        <span class="eyebrow">SEE THE WORK ADD UP</span>
        <h2 id="performance-heading">Overall performance</h2>
      </div>
      {#if format}<label
          >Compare a round &amp; face<select
            value={format.key}
            onchange={(e) => (formatKey = e.currentTarget.value)}
            >{#each data.formats as f}<option value={f.key}
                >{f.round.name} · {f.round.targetFace?.label} · {f.round
                  .distance}</option
              >{/each}</select
          ></label
        >{/if}
    </div>
    {#if format}
      <p>
        Includes independent sessions and all Journeys. Scores are compared only
        within the same round, target face, and custom configuration.
      </p>
      <div class="dashboard-metrics performance-metrics">
        <div>
          <span>Personal best</span><strong>{format.best ?? '—'}</strong><small
            >out of {format.max}</small
          >
        </div>
        <div>
          <span>Average score</span><strong>{n(format.average)}</strong><small
            >{format.completed.length} completed rounds</small
          >
        </div>
        <div>
          <span>Recent average</span><strong>{n(format.recentAverage)}</strong
          ><small
            >Last {Math.min(3, format.completed.length)} completed rounds</small
          >
        </div>
        <div>
          <span>Recent change</span><strong
            >{format.change !== null && format.change > 0 ? '+' : ''}{n(
              format.change
            )}</strong
          ><small>Last 3 vs previous 3</small>
        </div>
      </div>
      {#if chart.length}
        <svg
          viewBox="0 0 600 210"
          role="img"
          aria-label="Scores from up to 12 recent completed rounds, oldest to newest"
          ><path
            d="M40 30V180H570"
            fill="none"
            stroke="currentColor"
            opacity=".3"
          /><text x="0" y="35">{format.max}</text><text x="12" y="180">0</text
          ><polyline
            {points}
            fill="none"
            stroke="currentColor"
            stroke-width="3"
          />{#each chart as entry, i}<circle
              cx={40 + (i * 520) / Math.max(1, chart.length - 1)}
              cy={180 - (entry.stats.total / format.max) * 150}
              r="4"
              fill="currentColor"
              ><title
                >{date(entry.session.createdAt)}: {entry.stats.total}</title
              ></circle
            >{/each}</svg
        >
        <details>
          <summary>Recent scores · oldest to newest</summary>
          <ul class="dashboard-scores">
            {#each chart as entry}<li>
                <button class="secondary" onclick={() => onopen(entry.session)}
                  >{date(entry.session.createdAt)}
                  <strong>{entry.stats.total}/{format.max}</strong></button
                >
              </li>{/each}
          </ul>
        </details>
      {:else}<p class="dashboard-help">
          Finish a round to see your score trend, personal best, and averages.
        </p>{/if}
      <p class="dashboard-help">
        {format.sessions} scored sessions · {format.arrows} arrows in this format.
        Score variation (population standard deviation): {n(format.spread)} points.
        Averages exclude unfinished rounds; recent change requires 6 completed rounds.
        The chart shows up to 12 completed rounds on a full score scale.
      </p>
    {:else}<p>
        Your performance summary will appear after you score some arrows. No
        Journey is required.
      </p>{/if}
  </section>
</div>

<style>
  .dashboard {
    overflow-wrap: anywhere;
  }
  .dashboard .panel {
    padding: 24px;
    margin-bottom: 20px;
  }
  h2 {
    font-size: 22px;
    margin: 10px 0;
  }
  p {
    line-height: 1.65;
  }
  .dashboard-quick {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 20px;
  }
  .dashboard-feature {
    border-top: 3px solid var(--accent, #287b73);
  }
  .dashboard-actions {
    display: flex;
    gap: 10px;
    flex-wrap: wrap;
    margin-top: 20px;
  }
  button {
    min-height: 44px;
  }
  .dashboard-help {
    font-size: 12px;
    color: var(--muted);
  }
  .dashboard-mini {
    line-height: 1.8;
  }
  .dashboard-mini span {
    margin: 0 8px;
  }
  .dashboard-focus {
    white-space: pre-wrap;
  }
  .dashboard-score strong {
    font-size: 48px;
  }
  .dashboard-score span {
    color: var(--muted);
    margin-left: 8px;
  }
  .dashboard-metrics {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 16px;
  }
  .dashboard-metrics strong {
    display: block;
    font-size: 30px;
    margin: 12px 0;
  }
  .dashboard-metrics span,
  .dashboard-metrics small {
    display: block;
    font-size: 12px;
    color: var(--muted);
    line-height: 1.6;
  }
  .dashboard-section-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
  }
  label {
    display: grid;
    gap: 8px;
    font-size: 12px;
    max-width: 50%;
    min-width: 0;
  }
  select {
    min-width: 0;
    width: 100%;
    max-width: 100%;
    padding: 12px;
    border: 1px solid var(--line);
    border-radius: 6px;
    color: var(--text);
    background: var(--surface);
  }
  svg {
    display: block;
    width: 100%;
    max-width: 800px;
    margin: 20px auto;
    color: var(--accent, #287b73);
  }
  svg text {
    font-size: 12px;
    fill: var(--muted);
  }
  summary {
    cursor: pointer;
    padding: 12px 0;
  }
  .dashboard-scores {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
    gap: 8px;
    list-style: none;
    padding: 0;
  }
  .dashboard-scores button {
    width: 100%;
    display: flex;
    justify-content: space-between;
    gap: 12px;
  }
  @media (max-width: 900px) {
    .dashboard-quick {
      grid-template-columns: 1fr;
      gap: 0;
    }
    .dashboard-metrics {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .dashboard-section-heading {
      display: block;
    }
    label {
      max-width: 100%;
    }
  }
  @media (max-width: 400px) {
    .dashboard .panel {
      padding: 16px;
    }
    .dashboard-metrics {
      gap: 10px;
    }
    .dashboard-metrics strong {
      font-size: 26px;
    }
    .dashboard-actions button {
      width: 100%;
    }
  }
</style>
