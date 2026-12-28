import { listThemes, publicTheme } from "@/themes/registry";
import { json } from "@/server/respond";

export const runtime = "nodejs";

export function GET() {
  return json(listThemes().map(publicTheme));
}
