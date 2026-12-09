import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { loadThemes } from "../server/themes.js";
import { startServer } from "../server/http.js";
import { resolveTexts } from "../shared/project.js";
import { frame } from "../shared/page.js";
import { baseOf } from "./helpers.js";
import { clock } from "../themes/sunflower/pieces/invitation/parts.js";
import { putriYoga, createProject, referencePdf, studioPdf, comparePdfs, parityReady } from "./parity.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const themesDir = path.join(here, "..", "themes");
const MAP = path.join(here, "fixtures", "putri-yoga-map.png");
const { themes, errors } = await loadThemes(themesDir);
const theme = themes.find((t) => t.id === "sunflower");
const piece = theme && theme.pieces.find((p) => p.id === "invitation-flat");

function render(project, options = {}, paperId = "a4") {
  const texts = resolveTexts(theme.texts, project.lang, project.texts);
  const paper = piece.papers.find((p) => p.id === paperId);
  return piece.render({ project, texts, options, paper, lang: project.lang, theme, assetUrl: (f) => `/photos/${f}` });
}
const plain = (html) => html.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, "|");
const ENGLISH_BANNED = ["Dari", "Alamat", "Ucapan", "Siapa", "Kepada", "Januari", "Minggu", "Selesai", "Turut"];
const full = () => putriYoga({ nickname: "Kano-kano", islamic: true, bismillah: true, map: "putri-yoga-map.png" });

test("the flat invitation piece loads", () => {
  assert.deepEqual(errors, []);
  assert.ok(piece, "invitation-flat piece loaded");
  assert.ok(theme.pieces.some((p) => p.id === "invitation-flat"));
  assert.deepEqual(piece.papers, [{ id: "a4", w: 297, h: 210 }, { id: "f4", w: 330, h: 215 }, { id: "a5", w: 148, h: 210 }]);
  assert.deepEqual(piece.supports, { events: ["akad+resepsi", "resepsi"], langs: ["id", "en"] });
  const nick = piece.options.find((o) => o.key === "nicknameStyle");
  assert.equal(nick.type, "choice");
  assert.equal(nick.default, "sticky");
  assert.deepEqual(nick.choices.map((c) => c.value), ["sticky", "hand", "below", "inline", "hidden"]);
  assert.ok(nick.choices.every((c) => typeof c.label === "string" && c.label));
  const num = piece.options.find((o) => o.key === "guestLabelNumber");
  assert.equal(num.type, "text");
  assert.equal(num.default, "");
  for (const k of piece.textKeys) {
    assert.ok(k.startsWith("invitation."), k);
    assert.ok(k in theme.texts.id && k in theme.texts.en, `${k} in both languages`);
  }
  for (const k of ["invitation.kepada", "invitation.apology", "invitation.salam", "invitation.dengan", "invitation.closing", "invitation.timeOpen", "invitation.openingPlain"]) {
    assert.ok(piece.textKeys.includes(k), k);
  }
  assert.equal(theme.texts.id["invitation.timeOpen"], "{start} - Selesai");
  assert.equal(theme.texts.en["invitation.timeOpen"], "{start} until finish");
});

test("times read like the source: 07:00 AM", () => {
  assert.equal(clock("07.00"), "07:00 AM");
  assert.equal(clock("8:00"), "08:00 AM");
  assert.equal(clock("13.30"), "01:30 PM");
  assert.equal(clock("00.15"), "12:15 AM");
  assert.equal(clock(""), "");
});

test("A4 and F4: a front and a back sheet of two cards; A5: one card per page; backs flip on the short edge", () => {
  for (const [paper, w, h, cards] of [["a4", 297, 210, 2], ["f4", 330, 215, 2], ["a5", 148, 210, 1]]) {
    const out = render(full(), {}, paper);
    assert.equal(out.pages.length, 2, paper);
    const [front, back] = out.pages;
    for (const p of out.pages) assert.ok(p.w === w && p.h === h && typeof p.html === "string", paper);
    assert.equal((front.html.match(/class="panel front"/g) || []).length, cards, paper);
    assert.equal((back.html.match(/class="panel ann bk"/g) || []).length, cards, paper);
    assert.equal(back.duplex, "short");
    assert.equal(front.html.includes('class="cut"'), cards === 2, `${paper} cut line`);
  }
});

test("the Indonesian cards carry the source wording, the couple and the religious lines", () => {
  const [front, back] = render(full()).pages.map((p) => p.html);
  for (const s of ["The wedding of", ">PUTRI<", ">YOGA<", "Minggu, 17 Januari 2027", "Kepada Yth,", "Bapak/Ibu/Saudara/i",
    "Mohon maaf apabila ada kesalahan dalam penulisan nama/gelar."]) assert.ok(front.includes(s), `front: ${s}`);
  for (const s of ["Bismillahirrahmanirrahim", "Assalamualaikum Warrahmatullahi Wabarakatuh", "ridho Allah SWT",
    "Putri Nabella", "Muhammad Yoga Adha Pratama", '<span class="etitle">S.Kom</span>', "Kano-kano",
    'Putri Sulung dari <span class="nb">Bapak Samsi (Anci Bengkel)</span> <span class="nb">&amp; Ibu Rusinah</span>',
    "Putra Bungsu dari", "dengan", "Yang InsyaAllah dilaksanakan pada:", "Akad Nikah", "Resepsi", "07:00 AM", "08:00 AM - Selesai",
    "Wassalamualaikum Warrahmatullahi Wabarakatuh", "Lokasi", "Kediaman Keluarga Mempelai Wanita",
    "Turut Mengundang Keluarga Besar", "Bapak Samsudin dan Istri", '<img src="/photos/putri-yoga-map.png"']) {
    assert.ok(back.includes(s), `back: ${s}`);
  }
  assert.ok(back.includes('class="postit"'), "sticky note by default");
});

test("religious lines only when the project turns them on", () => {
  const back = render(putriYoga()).pages[1].html;
  for (const s of ["Bismillah", "Assalamualaikum", "Allah SWT", "InsyaAllah", "Wassalamualaikum"]) assert.ok(!back.includes(s), s);
  assert.ok(back.includes(theme.texts.id["invitation.openingPlain"]));
  const only = render(putriYoga({ bismillah: true })).pages[1].html;
  assert.ok(only.includes("Bismillahirrahmanirrahim") && !only.includes("Assalamualaikum"));
});

test("nickname styles", () => {
  const html = (style) => render(full(), { nicknameStyle: style }).pages[1].html;
  assert.ok(html("hand").includes('class="postit pos-hand">Kano-kano<'));
  assert.ok(html("hand").includes("nm-wrap hand-note"));
  assert.ok(html("below").includes('class="postit pos-below">biasa disapa “Kano-kano”<'));
  assert.ok(html("inline").includes("Putri Nabella (Kano-kano)"));
  assert.ok(!html("inline").includes("postit"));
  assert.ok(!html("hidden").includes("Kano-kano"));
  assert.ok(!render(putriYoga()).pages[1].html.includes("postit"), "no nickname: no note");
});

test("the guest label number prints when given", () => {
  assert.ok(render(full(), { guestLabelNumber: "17" }).pages[0].html.includes('<span class="gl-no">17</span>'));
  assert.ok(!render(full()).pages[0].html.includes("gl-no"));
});

test("resepsi only: no Akad anywhere, one time column", () => {
  const out = render(putriYoga({ resepsiOnly: true, islamic: true }));
  for (const p of out.pages) assert.ok(!/akad/i.test(p.html), "Akad on a resepsi-only card");
  const back = out.pages[1].html;
  const block = back.match(/<div class="times[^"]*">([\s\S]*?)<\/div><\/div>/)[0];
  assert.ok(block.startsWith('<div class="times one">'));
  assert.equal((block.match(/<span class="tm"/g) || []).length, 1);
  assert.ok(back.includes("08:00 AM - Selesai"));
});

test("no families: no families heading, the location stands alone", () => {
  const p = putriYoga({ map: "putri-yoga-map.png", project: { families: ["", "  "] } });
  const back = render(p).pages[1].html;
  assert.ok(!back.includes("Turut Mengundang"));
  assert.ok(!back.includes("tm-block"));
  assert.ok(back.includes('class="bk-bot solo"'));
  assert.ok(back.includes('data-max="4.4" data-min="3.6"'));
  const blanks = putriYoga({ project: { families: ["Bapak A", "", "Bapak B"] } });
  assert.equal((render(blanks).pages[1].html.match(/<li>/g) || []).length, 4, "blank lines are dropped (2 per card)");
});

test("no map and no QR: the location card shows the venue and address only", () => {
  const back = render(putriYoga()).pages[1].html;
  assert.ok(!back.includes("mapbox"));
  assert.ok(!back.includes("<img"));
  assert.ok(back.includes("Kediaman Keluarga Mempelai Wanita") && back.includes("Gang 99"));
  assert.ok(back.includes('class="pc-in nomap"'));
});

test("missing parents print no empty labels", () => {
  const p = putriYoga({ project: { couple: { groom: { father: "", mother: "" }, bride: { father: "", mother: "Rusinah" } } } });
  const back = render(p).pages[1].html;
  assert.ok(!back.includes("Putra Bungsu dari"), "no parents: no line");
  assert.ok(back.includes('Putri Sulung dari <span class="nb">Ibu Rusinah</span>'));
  assert.ok(!back.includes("Bapak  "));
});

test("an English project prints no Indonesian", () => {
  const out = render(putriYoga({ lang: "en", nickname: "Kano-kano", islamic: true, bismillah: true }));
  for (const p of out.pages) {
    const text = plain(p.html);
    for (const w of ENGLISH_BANNED) assert.ok(!text.includes(w), `"${w}" on an English page`);
  }
  assert.ok(out.pages[0].html.includes("Sunday, 17 January 2027"));
  assert.ok(out.pages[1].html.includes("08:00 AM until finish"));
  assert.ok(out.pages[1].html.includes("Location"));
});

test("names print as text, escaped", () => {
  const p = putriYoga({ project: { couple: { bride: { short: "<b>x</b>", full: "<b>x</b>", nickname: "<i>n</i>" }, groom: { short: 'A & "B"', full: 'A & "B"' } }, families: ["<script>f</script>"] } });
  const out = render(p);
  for (const pg of out.pages) {
    assert.ok(!pg.html.includes("<b>x</b>") && !pg.html.includes("<script>") && !pg.html.includes("<i>n</i>"), "raw markup");
  }
  assert.ok(out.pages[0].html.includes("&lt;B&gt;X&lt;/B&gt;"));
  assert.ok(out.pages[0].html.includes("A &amp; &quot;B&quot;"));
  assert.ok(out.pages[1].html.includes("&lt;b&gt;x&lt;/b&gt;"));
  assert.ok(out.pages[1].html.includes("A &amp; &quot;B&quot;"));
  assert.ok(out.pages[1].html.includes("&lt;script&gt;f&lt;/script&gt;"));
});

test("framing with bleed keeps an HTML page", () => {
  const fr = frame(render(full()).pages[1], { bleed: true });
  assert.equal(fr.w, 313);
  assert.ok(fr.html.includes("inv ivf"));
});

let dataDir, srv;
before(async () => {
  dataDir = await fs.mkdtemp(path.join(os.tmpdir(), "studio-inv-flat-"));
  srv = await startServer({ port: 0, dataDir, themesDir, onThemeErrors: () => {} });
});
after(async () => {
  await srv.close();
  await fs.rm(dataDir, { recursive: true, force: true });
});

test("long names: before fit the back overflows; fit shrinks it (--k < 1) and no fitted text spills (browser)", { timeout: 120000 }, async () => {
  const p = putriYoga({ nickname: "Kano-kano", islamic: true, bismillah: true, longNames: true, map: "putri-yoga-map.png",
    project: {
      couple: {
        bride: { full: "Putri Nabella Anggraini Kusumawardhani Saputri Rahmawati Ningsih", title: "S.Kom., M.Kom.", father: "Samsi Abdurrahman Hidayatullah Wicaksono (Anci Bengkel)", mother: "Rusinah Binti Haji Abdul Karim Sulaiman" },
        groom: { full: "Muhammad Yoga Adha Pratama Wijaya Kusuma Atmaja Hadiningrat", title: "S.Kom., M.T.", father: "Priyo Gunawan Sasmita Wijaya Kusuma Atmaja", mother: "Nani Elliawati Binti Haji Abdul Rahman Hakim" },
      },
    } });
  p.events = p.events.map((e) => ({ ...e, venue: "Gedung Serbaguna Kediaman Keluarga Besar Mempelai Wanita" }));
  const html = render(p).pages[1].html;
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(`${baseOf(srv)}/web/project.html`);
    const out = await page.evaluate(async ({ html }) => {
      const { default: inv } = await import("/themes/sunflower/pieces/invitation-flat.js");
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = "/themes/sunflower/fonts.css";
      document.head.appendChild(link);
      await new Promise((r) => (link.onload = r));
      await Promise.all([...document.fonts].map((f) => f.load().catch(() => {})));
      const d = document.createElement("div");
      document.body.appendChild(d);
      const root = d.attachShadow({ mode: "open" });
      root.innerHTML = `<style>${inv.css}</style>${html}`;
      const MM = 96 / 25.4;
      // fitBack's own test: the announcement's children plus 2 mm gaps within the area
      const overflows = () => [...root.querySelectorAll(".bk-top")].map((top) => {
        const kids = [...top.children];
        return kids.reduce((a, c) => a + c.offsetHeight, 0) + (kids.length - 1) * 2 * MM > top.clientHeight || top.scrollHeight > top.clientHeight + 1;
      });
      const venueSpills = () => [...root.querySelectorAll(".venue")].some((v) => v.scrollWidth > v.clientWidth + 1);
      const before = { over: overflows(), venueSpills: venueSpills() };
      inv.fit(root);
      const fitted = [...root.querySelectorAll("[data-fit]")].map((el) => ({
        text: el.textContent, sw: el.scrollWidth, cw: el.clientWidth || el.parentElement.clientWidth,
        size: parseFloat(el.style.fontSize), max: parseFloat(el.dataset.max), min: parseFloat(el.dataset.min), wrap: el.classList.contains("wrap"),
        inColumn: (() => { const r = el.getBoundingClientRect(); const c = el.parentElement.getBoundingClientRect(); return r.left >= c.left - 1 && r.right <= c.right + 1; })(),
      }));
      const ks = [...root.querySelectorAll(".bk")].map((b) => b.style.getPropertyValue("--k"));
      return { before, after: overflows(), fitted, ks };
    }, { html });
    assert.deepEqual(out.before.over, [true, true], "the long names overflow the announcement before fit");
    assert.equal(out.before.venueSpills, true, "the long venue is wider than its column before fit");
    assert.deepEqual(out.after, [false, false], "after fit the announcement fits its area");
    for (const k of out.ks) assert.ok(parseFloat(k) < 1 && parseFloat(k) >= 0.7, `--k ${k} shrinks the text, not below 0.7`);
    assert.ok(out.fitted.length >= 8, "dates, times and venues are fitted");
    for (const f of out.fitted) {
      assert.ok(f.size <= f.max && f.size >= f.min - 0.31, `${f.text}: ${f.size} mm outside ${f.min}..${f.max}`);
      if (f.wrap) {
        assert.ok(f.inColumn, `${f.text} wraps inside its column`);
        continue;
      }
      assert.ok(f.sw <= f.cw + 1, `${f.text}: ${f.sw} > ${f.cw}`);
    }
    const venues = out.fitted.filter((f) => f.text.startsWith("Gedung"));
    assert.equal(venues.length, 2);
    for (const v of venues) assert.ok(v.size < v.max && v.wrap, "the long venue shrinks to its minimum, then wraps");
  } finally {
    await browser.close();
  }
});

for (const [paper, setup] of [
  ["a4", undefined],
  ["f4", async (page) => {
    await page.click('#paperTabs [data-paper="f4"]');
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  }],
]) {
  test(`parity: ${paper.toUpperCase()} front and back match aa-undangan-bigger.html`, { timeout: 240000, skip: parityReady }, async () => {
    const id = await createProject(srv, full(), { assets: [["putri-yoga-map.png", MAP]] });
    const studio = await studioPdf(srv, id, { pieceId: "invitation-flat", paper });
    const reference = await referencePdf("aa-undangan-bigger.html", { setup });
    assert.deepEqual(reference.blocked, []);
    const cmp = await comparePdfs(studio, reference);
    console.log(`invitation-flat ${paper} parity: worst ${(cmp.worst * 100).toFixed(3)}% (${cmp.diffs.map((d) => (d * 100).toFixed(3)).join(", ")}) over pages ${cmp.pages.join(" vs ")}`);
    assert.deepEqual(cmp.pages, [2, 2]);
    assert.ok(cmp.ink.every((i) => i > 0.02), "a side looks blank");
    assert.ok(cmp.worst <= 0.015, `${(cmp.worst * 100).toFixed(2)}% of pixels differ`);
  });
}
