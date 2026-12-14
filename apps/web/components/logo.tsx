/** "Lior" wordmark with antennae on the o. Drawn as paths so it does not depend on a font. */
export function Logo() {
  return (
    <svg width="68" height="36" viewBox="0 0 76 40" fill="none" role="img" aria-label="Lior" strokeLinecap="round" strokeLinejoin="round">
      <g stroke="var(--heading)" strokeWidth="5.500">
        <path d="M5 11v24h11" />
        <path d="M27 22v13" />
        <circle cx="45" cy="27" r="8" />
        <path d="M62 35V20M62 26c1-5 5-7 10-6" />
      </g>
      <circle cx="27" cy="13" r="3.200" fill="var(--heading)" />
      <g stroke="var(--accent)" strokeWidth="2.600">
        <path d="M41.500 16c-.5-5-3-8-7-9M48.500 16c.5-5 3-8 7-9" />
      </g>
      <g fill="var(--accent)">
        <circle cx="34.500" cy="7" r="3.400" />
        <circle cx="55.500" cy="7" r="3.400" />
      </g>
    </svg>
  );
}
