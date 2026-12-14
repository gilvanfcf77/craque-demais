<script>
  // Placeholder avatar until the image decision is made: initials + country colours.
  let { name, nationality, size = 88 } = $props();

  const COLORS = {
    BRA: ['#ffdf00', '#009c3b'],
    ARG: ['#75aadb', '#ffffff'],
    DEU: ['#1a1a1a', '#dd0000'],
    FRA: ['#0055a4', '#ef4135'],
    ITA: ['#009246', '#ce2b37'],
    ENG: ['#ffffff', '#cf081f'],
    POR: ['#006600', '#ff0000'],
    HUN: ['#cd2a3e', '#436f4d'],
    PER: ['#d91023', '#ffffff'],
    POL: ['#ffffff', '#dc143c'],
    CMR: ['#007a5e', '#ce1126'],
  };

  const initials = $derived(
    name
      .split(/\s+/)
      .filter((w) => w.length > 2 || w === w.toUpperCase())
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase(),
  );
  const [c1, c2] = $derived(COLORS[nationality] ?? ['#555', '#999']);
</script>

<div class="avatar" style:width="{size}px" style:height="{size}px" style:--c1={c1} style:--c2={c2}>
  <span style:font-size="{size * 0.36}px">{initials}</span>
</div>

<style>
  .avatar {
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: linear-gradient(135deg, var(--c1) 0 50%, var(--c2) 50% 100%);
    border: 3px solid rgba(255, 255, 255, 0.85);
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.35);
    flex-shrink: 0;
  }
  span {
    font-weight: 900;
    color: #fff;
    text-shadow: 0 2px 4px rgba(0, 0, 0, 0.7);
    letter-spacing: -0.02em;
  }
</style>
