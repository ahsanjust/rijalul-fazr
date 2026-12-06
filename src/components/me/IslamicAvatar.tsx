import { memo } from "react";
import type { Gender } from "@/types/amal";

interface IslamicAvatarProps {
  gender: Gender;
  size?: "md" | "lg";
}

/**
 * Dignified, minimalist Islamic vector silhouette avatars tailored for
 * brothers (kufi cap + beard silhouette) and sisters (modest hijab drape),
 * replacing plain alphabet placeholders.
 */
export const IslamicAvatar = memo(function IslamicAvatar({
  gender,
  size = "lg",
}: IslamicAvatarProps) {
  const isFemale = gender === "female";
  const boxClass = size === "lg" ? "h-14 w-14" : "h-11 w-11";

  return (
    <div
      aria-hidden="true"
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-accent-line text-accent ${boxClass} ${
        isFemale
          ? "bg-gradient-to-br from-accent/18 via-accent-soft to-amber-500/15"
          : "bg-gradient-to-br from-accent/22 via-accent-soft to-emerald-500/10"
      }`}
    >
      {isFemale ? (
        /* Modest hijab / khimar minimalist geometric silhouette */
        <svg
          viewBox="0 0 48 48"
          fill="none"
          className="h-10 w-10"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Outer hijab drape */}
          <path
            d="M24 8C15.8 8 11.5 14 11.5 22.5V34.5C11.5 36.2 12.8 37.5 14.5 37.8C17.4 38.4 20.7 39 24 39C27.3 39 30.6 38.4 33.5 37.8C35.2 37.5 36.5 36.2 36.5 34.5V22.5C36.5 14 32.2 8 24 8Z"
            fill="currentColor"
            fillOpacity="0.22"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Inner face veil opening (clean minimalist silhouette) */}
          <ellipse
            cx="24"
            cy="20.5"
            rx="5.6"
            ry="6.6"
            fill="currentColor"
            fillOpacity="0.48"
          />
          {/* Subtle hijab fold line */}
          <path
            d="M15.5 29.5C18.2 31.8 21 32.6 24 32.6C27 32.6 29.8 31.8 32.5 29.5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeOpacity="0.75"
          />
        </svg>
      ) : (
        /* Brother kufi cap + dignified beard & shoulder silhouette */
        <svg
          viewBox="0 0 48 48"
          fill="none"
          className="h-10 w-10"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Shoulders / Panjabi collar */}
          <path
            d="M11 39.5C11.6 33.4 16.9 30 24 30C31.1 30 36.4 33.4 37 39.5"
            fill="currentColor"
            fillOpacity="0.22"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          {/* Collar accent */}
          <path
            d="M21 30.5L24 34.5L27 30.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity="0.8"
          />
          {/* Head & beard silhouette */}
          <path
            d="M17.5 18.5C17.5 22.8 19.8 27.2 24 27.2C28.2 27.2 30.5 22.8 30.5 18.5V16.8H17.5V18.5Z"
            fill="currentColor"
            fillOpacity="0.38"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          {/* Kufi / Topi */}
          <path
            d="M16.5 16.8C16.5 11.9 19.6 9 24 9C28.4 9 31.5 11.9 31.5 16.8H16.5Z"
            fill="currentColor"
            fillOpacity="0.78"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </div>
  );
});
