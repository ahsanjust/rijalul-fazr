import type { Metadata } from "next";
import { ProfileView } from "@/components/me/ProfileView";

export const metadata: Metadata = {
  title: "আমি | Rijalul-Fazr · JUST IKSS",
};

export default function MePage() {
  return <ProfileView />;
}
