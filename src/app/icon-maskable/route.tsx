import { buildBrandIconResponse } from "@/lib/pwaIcon";

export function GET() {
  return buildBrandIconResponse(512, { maskable: true });
}
