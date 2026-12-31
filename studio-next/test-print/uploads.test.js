// Uploads over 10 MB through the built server. Next buffers a body that passes the proxy
// (src/proxy.ts) and cut it at 10 MB without an error, so a big QR was stored cut off; the route
// tests call the handlers directly and can't see that. Each file must arrive whole, or be refused.
//   node test-print/run.mjs test-print/uploads.test.js
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { zipSync } from "fflate";
import sharp from "sharp";
import { J, baseOf, startStudio } from "./helpers.js";

let srv;
before(async () => {
  srv = await startStudio({ ghostscript: false });
});
after(async () => {
  if (srv) await srv.close();
});

// a noisy, barely compressed image: about 21 MB, 7.2 megapixels
const bigPng = () => sharp({ create: { width: 3000, height: 2400, channels: 3, noise: { type: "gaussian", mean: 128, sigma: 60 } } }).png({ compressionLevel: 0 }).toBuffer();
const create = async () => (await (await fetch(baseOf(srv) + "/api/projects", { method: "POST", headers: J, body: JSON.stringify({ themeId: "sunflower", bride: "Putri", groom: "Yoga", lang: "id" }) })).json()).id;
const upload = (id, name, bytes, q = "") => fetch(`${baseOf(srv)}/api/projects/${id}/photos?name=${name}${q}`, { method: "POST", body: bytes });
const served = async (id, file) => Buffer.from(await (await fetch(`${baseOf(srv)}/api/projects/${id}/photos/${encodeURIComponent(file)}`)).arrayBuffer());

test("a 21 MB QR and a 21 MB photo arrive whole", { timeout: 120000 }, async () => {
  const png = await bigPng();
  assert.ok(png.length > 20 * 1024 * 1024, `${png.length} bytes`);
  const id = await create();
  for (const q of ["&for=qr", ""]) {
    const r = await upload(id, "big.png", png, q);
    const body = await r.json();
    assert.equal(r.status, 201, JSON.stringify(body));
    assert.ok((await served(id, body.file)).equals(png), `${q || "photo"}: the stored file is the uploaded one`);
  }
});

test("a photo over 25 MB is refused with 413", { timeout: 120000 }, async () => {
  const id = await create();
  const r = await upload(id, "huge.jpg", Buffer.alloc(26 * 1024 * 1024, 1));
  assert.equal(r.status, 413);
  assert.deepEqual(await r.json(), { error: "Photo is larger than 25 MB", code: "too_large" });
});

test("a 21 MB zip backup is brought back whole", { timeout: 120000 }, async () => {
  const png = await bigPng();
  const project = { themeId: "sunflower", lang: "id", couple: { bride: { short: "Putri" }, groom: { short: "Yoga" } }, photos: ["big.png"], photoMeta: { "big.png": { role: "prewedding" } } };
  const zip = Buffer.from(zipSync({ "project.json": Buffer.from(JSON.stringify(project)), "photos/big.png": [png, { level: 0 }] }));
  assert.ok(zip.length > 20 * 1024 * 1024);
  const r = await fetch(baseOf(srv) + "/api/import", { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: zip });
  const body = await r.json();
  assert.equal(r.status, 201, JSON.stringify(body));
  assert.deepEqual(body.missingPhotos ?? [], []);
  assert.ok((await served(body.project.id, "big.png")).equals(png));
});
