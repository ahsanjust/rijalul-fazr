import type { ReactNode } from "react";
import Image from "next/image";

interface AtmosphericHeaderProps {
  imageSrc?: string;
  imageAlt?: string;
  priority?: boolean;
  as?: "header" | "section";
  className?: string;
  children: ReactNode;
}

/**
 * Shared emerald-and-gold glassmorphic hero container used across the
 * authenticated dashboard, progress, profile, and admin pages so the inside
 * experience matches the landing page's visual warmth and depth.
 */
export function AtmosphericHeader({
  imageSrc,
  imageAlt = "",
  priority = false,
  as = "header",
  className = "",
  children,
}: AtmosphericHeaderProps) {
  const Tag = as;

  return (
    <Tag
      className={`relative overflow-hidden bg-[#0a462d] text-white shadow-[0_14px_36px_rgba(8,46,30,0.2)] ${className}`}
    >
      {imageSrc ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 select-none [mask-image:linear-gradient(to_left,rgba(0,0,0,0.9)_0%,rgba(0,0,0,0.4)_52%,transparent_88%)]"
        >
          <Image
            src={imageSrc}
            alt={imageAlt}
            fill
            priority={priority}
            sizes="(max-width: 768px) 100vw, 1024px"
            quality={80}
            className="object-cover object-[center_42%] opacity-50"
          />
        </div>
      ) : null}

      {/* Deep emerald atmospheric scrim (crisp contrast on left, soft reveal on right) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#072d1d]/95 via-[#0b442b]/68 to-[#062417]/50"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#062417]/60 via-transparent to-transparent"
      />

      {/* Subtle gold & diamond-lattice Islamic accent matching landing hero */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            'radial-gradient(circle at 86% 14%, rgba(232, 197, 92, 0.16) 0%, transparent 45%), url("data:image/svg+xml,%3Csvg width=\'56\' height=\'56\' viewBox=\'0 0 56 56\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cpath d=\'M28 4 L34 22 L52 28 L34 34 L28 52 L22 34 L4 28 L22 22 Z\' fill=\'none\' stroke=\'rgba(255,255,255,0.06)\' stroke-width=\'1.2\'/%3E%3C/svg%3E")',
        }}
      />

      <div className="relative z-10">{children}</div>
    </Tag>
  );
}
