<script lang="ts">
  import type { Arrow, Position, RoundDefinition } from '../domain/types'
  import { targetHotspots } from '../domain/target-review'
  let {
    round,
    arrows,
    selected,
    interactive,
    shaftDiameterMm,
    onplace,
    onselect,
    compactMargin = false,
    hotspots = false,
    denseMarkers = false,
  }: {
    round: RoundDefinition
    arrows: (Arrow | null)[]
    selected: number | null
    interactive: boolean
    shaftDiameterMm: number
    onplace: (position: Position) => void
    onselect: (index: number) => void
    compactMargin?: boolean
    hotspots?: boolean
    denseMarkers?: boolean
  } = $props()
  const shadowId = $props.id()
  const heat = $derived(
    hotspots
      ? targetHotspots(arrows.flatMap((a) => (a?.position ? [a.position] : [])))
      : []
  )
  let svg: SVGSVGElement
  let dragging = $state<number | null>(null)
  let draft = $state<Position | null>(null)
  let start: Position | null = null
  let moved = false
  const layout = $derived(
    round.targetFace ?? {
      id: 'single',
      centers: [{ x: 0, y: 0 }],
      radius: 1,
      boardDiameterCm: round.targetDiameterCm,
    }
  )

  function position(event: PointerEvent): Position {
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(
      svg.getScreenCTM()!.inverse()
    )
    return {
      x: Math.max(-1.2, Math.min(1.2, point.x / 100)),
      y: Math.max(-1.2, Math.min(1.2, point.y / 100)),
    }
  }
  function down(event: PointerEvent) {
    if (!interactive || event.button !== 0) return
    const marker = (event.target as Element).closest('[data-arrow]')
    if (marker) {
      dragging = Number(marker.getAttribute('data-arrow'))
    } else dragging = -1
    start = position(event)
    moved = false
    draft = start
    svg.setPointerCapture(event.pointerId)
  }
  function up(event: PointerEvent) {
    if (dragging === null) return
    if (
      dragging >= 0 &&
      (moved || selected === dragging || !arrows.some((a) => a === null))
    )
      onselect(dragging)
    onplace(position(event))
    dragging = null
    draft = null
  }
</script>

<div class:interactive class="target-surface">
  <!-- Score buttons provide the keyboard-accessible equivalent of spatial placement. -->
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <svg
    bind:this={svg}
    class="target"
    viewBox={compactMargin ? '-104 -104 208 208' : '-125 -125 250 250'}
    role="img"
    aria-label={`${round.name}, ${layout.id} target, ${round.targetDiameterCm} cm. Use score buttons for keyboard scoring.`}
    onpointerdown={down}
    onpointermove={(e) => {
      if (dragging !== null) {
        draft = position(e)
        if (start && Math.hypot(draft.x - start.x, draft.y - start.y) > 0.025)
          moved = true
      }
    }}
    onpointerup={up}
    onpointercancel={() => {
      dragging = null
      draft = null
    }}
  >
    <defs
      ><filter id={shadowId} x="-30%" y="-30%" width="160%" height="160%"
        ><feDropShadow
          dx="0"
          dy="3"
          stdDeviation="4"
          flood-opacity=".12"
        /></filter
      ><filter
        id={`${shadowId}-heat`}
        x="-10%"
        y="-10%"
        width="120%"
        height="120%"><feGaussianBlur stdDeviation="1.4" /></filter
      ></defs
    >
    {#if layout.id === 'five-spot'}<rect
        x="-100"
        y="-100"
        width="200"
        height="200"
        fill="#426a93"
      />{/if}
    {#if layout.id === 'triangle-three-spot' || layout.id === 'vertical-three-spot'}
      <rect x="-102" y="-102" width="204" height="204" rx="2" fill="#ffffff" />
    {/if}
    {#each layout.centers as center}
      <g
        class="scoring-face"
        transform={`translate(${center.x * 100},${center.y * 100}) scale(${layout.radius})`}
      >
        <circle r="101" fill="#fafbf5" filter={`url(#${shadowId})`} />
        {#each [...round.rings].reverse() as ring}
          <circle
            r={ring.radius * 100}
            fill={ring.fill}
            stroke={ring.stroke}
            stroke-width=".65"
          />
        {/each}
        {#if round.family === 'usaa-indoor' && layout.id === 'single'}
          <circle
            r={round.innerTen ? 10 : 5}
            fill="none"
            stroke="#171717"
            stroke-width=".65"
          />
        {/if}
        {#if round.family.startsWith('usaa-')}
          {@const cross = 40 / (layout.boardDiameterCm * layout.radius)}
          <path
            d={`M${-cross} 0h${cross * 2} M0 ${-cross}v${cross * 2}`}
            stroke="#171717"
            stroke-width=".4"
          />
        {/if}
        {#if round.scores.includes('X') && !round.family.startsWith('usaa-')}<path
            d="M-2-2 2 2 M2-2-2 2"
            stroke={round.rings[0].stroke}
            stroke-width=".65"
          />{/if}
        {#each round.rings as ring, i}{#if ring.score !== 'X'}<text
              x={round.family === 'usaa-indoor' &&
              layout.id === 'single' &&
              !round.innerTen &&
              i === 0
                ? 7.5
                : ((round.rings[i - 1]?.radius ?? 0) + ring.radius) * 50}
              y="2"
              text-anchor="middle"
              fill={ring.textColor ??
                (ring.fill === '#fafbf5' ? '#333' : '#fafbf5')}
              font-size="5">{ring.score}</text
            >{/if}{/each}
      </g>{/each}
    {#if hotspots}<g
        class="hotspot-layer"
        filter={`url(#${shadowId}-heat)`}
        pointer-events="none"
        aria-label="Arrow concentration hotspots"
      >
        {#each heat as cell}<rect
            x={cell.x * 100 - 2.5}
            y={cell.y * 100 - 2.5}
            width="5.1"
            height="5.1"
            fill={`hsl(${50 * (1 - cell.intensity)} 100% 50%)`}
            opacity={cell.intensity * 0.8}
          />{/each}
      </g>{/if}
    {#each arrows as arrow, i}
      {#if arrow?.position && dragging !== i}
        <g
          data-arrow={i}
          class:selected={selected === i}
          class="arrow-marker"
          transform={`translate(${arrow.position.x * 100},${arrow.position.y * 100})`}
        >
          {#if denseMarkers && !interactive}
            <circle
              r="1.8"
              fill="#172e34"
              stroke="#fff"
              stroke-width=".5"
            /><title>Arrow {i + 1}: {arrow.score}</title>
          {:else}
            <circle r="18" fill="transparent" />
            <circle
              r={Math.max((shaftDiameterMm * 10) / layout.boardDiameterCm, 1)}
              fill="#182d27"
              stroke="#f4ff96"
              stroke-width=".7"
            />
            <circle
              r="5"
              fill={selected === i ? '#e8f795' : '#233f34'}
              stroke="#f9fff0"
              stroke-width=".7"
            />
            <text
              y="1.8"
              text-anchor="middle"
              font-size="5.5"
              font-weight="700"
              fill={selected === i ? '#233f34' : '#fff'}>{i + 1}</text
            >
          {/if}
        </g>
      {/if}
    {/each}
    {#if draft}
      <g
        transform={`translate(${draft.x * 100},${draft.y * 100})`}
        pointer-events="none"
      >
        <circle r="5" fill="#e8f795" stroke="#233f34" />
        <path d="M-9 0h18 M0-9v18" stroke="#233f34" stroke-width=".5" />
      </g>
    {/if}
  </svg>
</div>
