/**
 * The one illustration on the Progress screen: a mosque dome and crescent over a horizon.
 * Line art, 1.5px stroke (non-scaling, so it stays 1.5px at any size) in --brand at 60%.
 * Inline SVG, well under 3KB.
 */
export function HorizonIllustration({ size = 56, className }: { size?: number; className?: string }) {
  const line = {
    fill: "none",
    strokeWidth: 1.5,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    vectorEffect: "non-scaling-stroke" as const,
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 112 112"
      className={className}
      aria-hidden="true"
      focusable="false"
      style={{ stroke: "var(--brand)", opacity: 0.6 }}
    >
      {/* horizon */}
      <path d="M6 88H106" {...line} />
      {/* dome, walls, door */}
      <path d="M38 68C38 52 46 44 56 40C66 44 74 52 74 68Z" {...line} />
      <path d="M38 68V88M74 68V88" {...line} />
      <path d="M51 88V80A5 5 0 0 1 61 80V88" {...line} />
      {/* finial + crescent */}
      <path d="M56 40V30" {...line} />
      <path d="M62 18.5A7 7 0 1 0 62 29.5A5.5 5.5 0 1 1 62 18.5Z" {...line} />
      {/* minarets */}
      <path d="M18 88V56M26 88V56M18 56C18 50 22 47 22 47C22 47 26 50 26 56M22 47V42" {...line} />
      <path d="M86 88V56M94 88V56M86 56C86 50 90 47 90 47C90 47 94 50 94 56M90 47V42" {...line} />
      {/* two small stars */}
      <path d="M96 20V26M93 23H99M14 28V32M12 30H16" {...line} />
    </svg>
  );
}
