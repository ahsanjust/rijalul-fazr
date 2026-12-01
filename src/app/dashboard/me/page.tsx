import type { Metadata } from "next";
import { ProfileView } from "@/components/me/ProfileView";

export const metadata: Metadata = {
  title: "আমি | ফজর ক্যাম্পেইনস",
};

export default function MePage() {
  return <ProfileView />;
}
