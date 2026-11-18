<script lang="ts">
  import type { RoundDefinition } from '../domain/types'
  let { round }: { round: RoundDefinition } = $props()
</script>

<p>
  {round.ends} ends × {round.arrowsPerEnd} arrows at {round.distance}. Maximum {round.ends *
    round.arrowsPerEnd *
    10} points. A shaft touching a scoring boundary earns the higher value; misses
  score zero.
</p>
{#if round.family === 'usaa-indoor'}
  <p>
    Indoor 600 is 60 arrows; Indoor 1200 combines two 60-arrow rounds. The
    second round starts at end 21. These presets use 18 meters and a 40 cm face.
  </p>
  <p>
    {round.innerTen
      ? 'Compound uses a 2 cm inner 10-ring; the rest of the gold scores 9.'
      : 'Recurve and barebow use a 4 cm 10-ring. Fixed pins also uses this outer-10 scoring.'}
    Count 10s and 9s, with no X score indoors.
  </p>
  <p>
    A full face scores 1–10. Each triple spot keeps only zones 6–10, with a 20
    cm scoring diameter and centers 22 cm apart. Shoot one arrow per spot in any
    order. If plotted arrows share a spot, only the lowest counts; all others
    score Miss. Button entries must be final judged scores.
  </p>
  <p>
    The 2026 Indoor Nationals offers single or triangle faces; the vertical
    option is provided for practice. These presets do not cover JOAD youth 60 cm
    faces or age-specific distances.
  </p>
  <a
    class="rules-source"
    href="https://www.usarchery.org/resources/2026-usa-archery-indoor-nationals-format-and-rules-101025144125.pdf"
    target="_blank"
    rel="noreferrer">USA Archery Indoor Nationals format</a
  >
{:else}
  <p>
    These Outdoor 720 presets use senior qualification distances: recurve 70
    meters on 122 cm, barebow 50 meters on 122 cm, and compound 50 meters on an
    80 cm six-ring face.
  </p>
  <p>
    {round.targetDiameterCm === 80
      ? 'The six-ring face keeps zones 5–10; its visible scoring diameter is 48 cm. Outside the blue 5-zone is a miss.'
      : 'The full face scores 1–10.'} X is 10 points and is counted both as an X and
    a 10. The X-ring diameter is half the 10-ring diameter.
  </p>
  <p>
    Youth and masters distances, elimination matches, and shoot-offs are not
    included in these presets.
  </p>
  <a
    class="rules-source"
    href="https://www.worldarchery.sport/sport/disciplines/target-archery"
    target="_blank"
    rel="noreferrer">World Archery target rounds</a
  >
{/if}
<p>
  <a
    href="https://extranet.worldarchery.sport/documents/index.php/Rules/Rule_Book_versions/2026-08-15/EN/EN-Book_2_-_2026-08-15_Version.pdf"
    target="_blank"
    rel="noreferrer">World Archery Book 2 · target faces</a
  >
  ·
  <a
    href="https://extranet.worldarchery.sport/documents/index.php/?doc=7626&amp;inline=1"
    target="_blank"
    rel="noreferrer">Book 3 · scoring</a
  >
</p>
<p class="muted">
  Rules checked November 17, 2026. This is a practice scorecard; officials make
  competition scoring decisions.
</p>
