import type { Metadata } from "next";
import { ProfileView } from "@/components/me/ProfileView";

export const metadata: Metadata = {
  title: "প্রোফাইল | রিজালুল-ফজর · JUST IKSS",
};

export default function MePage() {
  return <ProfileView />;
}
