import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defaultProject } from "../shared/project.js";

const here = path.dirname(fileURLToPath(import.meta.url));
export const repoRoot = path.join(here, "..", "..");
export const J = { "Content-Type": "application/json" };
export const VENUE = "Kediaman Keluarga Mempelai Wanita";
export const ADDRESS = "Jl. A. Yani KM 14.400, Gang 99, samping DHL Express";
export const baseOf = (s) => s.url.replace(/\/$/, "");

export async function makeProject(srv, themeId, withQr) {
  const base = baseOf(srv);
  const p = defaultProject({ themeId, lang: "en", bride: "Putri", groom: "Yoga" });
  p.events[0] = { ...p.events[0], date: "2027-01-17", start: "07.00", venue: VENUE, address: ADDRESS };
  p.events[1] = { ...p.events[1], date: "2027-01-17", start: "08.00", venue: VENUE, address: ADDRESS };
  p.rsvpBy = "2027-01-03";
  p.texts = { venueMap: ["Jl. A. Yani", "KM 14.400", "Gang 99", "DHL Express"] };
  let r = await fetch(base + "/api/projects", { method: "POST", headers: J, body: JSON.stringify({ themeId, lang: "en", bride: "Putri", groom: "Yoga" }) });
  const created = await r.json();
  if (withQr) {
    // Copy the QR file straight into the photos folder (ruling R6): an upload would also add it
    // to the photo list, and saves never drop listed photos, so it would fill a photo frame.
    const { dataDir } = await (await fetch(base + "/api/system")).json();
    const photos = path.join(dataDir, "projects", created.id, "photos");
    await fs.mkdir(photos, { recursive: true });
    await fs.copyFile(path.join(repoRoot, "img", "location.png"), path.join(photos, "location.png"));
    p.events[1].qr = "location.png";
  }
  r = await fetch(base + `/api/projects/${created.id}`, { method: "PUT", headers: J, body: JSON.stringify({ ...p, id: created.id }) });
  assert.equal(r.status, 200);
  return created.id;
}
export const exportReq = (srv, id, body) => fetch(baseOf(srv) + `/api/projects/${id}/export`, { method: "POST", headers: J, body: JSON.stringify(body) });

