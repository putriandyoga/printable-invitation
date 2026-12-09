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
import { putriYoga, createProject, referencePdf, studioPdf, comparePdfs, parityReady } from "./parity.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const themesDir = path.join(here, "..", "themes");
const MAP = path.join(here, "fixtures", "putri-yoga-map-v1.png");
const QR = path.join(here, "fixtures", "location.png");
const { themes, errors } = await loadThemes(themesDir);
const theme = themes.find((t) => t.id === "sunflower");
const piece = theme && theme.pieces.find((p) => p.id === "invitation-folded");

function render(project, options = {}) {
  const texts = resolveTexts(theme.texts, project.lang, project.texts);
  return piece.render({ project, texts, options, paper: piece.papers[0], lang: project.lang, theme, assetUrl: (f) => `/photos/${f}` });
}
const plain = (html) => html.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, "|");
const ENGLISH_BANNED = ["Dari", "Alamat", "Ucapan", "Siapa", "Kepada", "Januari", "Minggu", "Selesai", "Turut"];
// The page's own data (inventory 2.3): no nickname, the map and the QR on the venue.
const full = () => putriYoga({ nickname: "", islamic: true, bismillah: true, map: "putri-yoga-map-v1.png", qr: "location.png" });

test("the folded invitation piece loads", () => {
  assert.deepEqual(errors, []);
  assert.ok(piece, "invitation-folded piece loaded");
  assert.deepEqual(piece.papers, [{ id: "a4", w: 297, h: 210 }]);
  assert.deepEqual(piece.supports, { events: ["akad+resepsi", "resepsi"], langs: ["id", "en"] });
  const opt = (k) => piece.options.find((o) => o.key === k);
  assert.equal(opt("backCover").type, "choice");
  assert.equal(opt("backCover").default, "minimalist");
  assert.deepEqual(opt("backCover").choices.map((c) => c.value), ["minimalist", "quote"]);
  assert.ok(opt("backCover").choices.every((c) => typeof c.label === "string" && c.label));
  assert.equal(opt("quote").type, "text");
  assert.equal(opt("quote").default, "You are my sunshine, my only sunshine.");
  assert.equal(opt("swapOutside").type, "bool");
  assert.equal(opt("swapOutside").default, false);
  assert.equal(opt("nicknameStyle").default, "sticky");
  assert.deepEqual(opt("nicknameStyle").choices.map((c) => c.value), ["sticky", "hand", "below", "inline", "hidden"]);
  assert.equal(opt("guestLabelNumber").type, "text");
  for (const k of piece.textKeys) assert.ok(k in theme.texts.id && k in theme.texts.en, `${k} in both languages`);
  for (const k of ["invitation.qrCaption", "invitation.qrPlaceholder", "invitation.families", "invitation.closing"]) assert.ok(piece.textKeys.includes(k), k);
});

test("one A4 landscape sheet each side: outside, then inside flipping on the short edge", () => {
  const out = render(full());
  assert.equal(out.pages.length, 2);
  const [outside, inside] = out.pages;
  for (const p of out.pages) assert.ok(p.w === 297 && p.h === 210 && typeof p.html === "string");
  assert.ok(!outside.duplex);
  assert.equal(inside.duplex, "short");
  assert.ok(outside.html.includes('class="panel back with-families"') && outside.html.includes('class="panel front"'));
  assert.ok(inside.html.includes('class="panel ann"') && inside.html.includes('class="panel fam without-families"'));
  assert.ok(outside.html.indexOf("panel back") < outside.html.indexOf("panel front"), "back cover on the left");
  assert.ok(!outside.html.includes('class="cut"'));
});

test("the Indonesian invitation carries the source wording, the couple, the map and the QR", () => {
  const [outside, inside] = render(full()).pages.map((p) => p.html);
  for (const s of ["The wedding of", ">PUTRI<", ">YOGA<", "Minggu, 17 Januari 2027", "Kepada Yth,", "Bapak/Ibu/Saudara/i",
    "Mohon maaf apabila ada kesalahan dalam penulisan nama/gelar.", 'P <span class="amp">&amp;</span> Y', "17 · 01 · 2027",
    "Turut Mengundang Keluarga Besar", "Bapak H. Juni Mada (Alm) dan Hj. Juminah (Alm)"]) assert.ok(outside.includes(s), `outside: ${s}`);
  for (const s of ["Bismillahirrahmanirrahim", "Assalamualaikum Warrahmatullahi Wabarakatuh", "ridho Allah SWT",
    "Putri Nabella", "Muhammad Yoga Adha Pratama", '<span class="etitle">S.Kom</span>',
    'Putri Sulung dari <span class="nb">Bapak Samsi (Anci Bengkel)</span> <span class="nb">&amp; Ibu Rusinah</span>',
    "Yang InsyaAllah dilaksanakan pada:", "Akad Nikah", "Resepsi", "07:00 AM", "08:00 AM - Selesai", "Lokasi",
    "Kediaman Keluarga Mempelai Wanita", "Gang 99", "Scan untuk petunjuk arah", "Merupakan kehormatan",
    "Wassalamualaikum Warrahmatullahi Wabarakatuh", '<img src="/photos/putri-yoga-map-v1.png"', '<img src="/photos/location.png"']) {
    assert.ok(inside.includes(s), `inside: ${s}`);
  }
  assert.ok(!inside.includes("Turut Mengundang"), "the families print on the back cover only");
  assert.ok(!inside.includes("postit"), "no nickname: no note");
});

test("no QR image: the page's placeholder box", () => {
  const inside = render(putriYoga({ map: "putri-yoga-map-v1.png" })).pages[1].html;
  assert.ok(inside.includes('<div class="qr-ph" style="width:100%;height:100%">Insert<br>location<br>QR code<br>here</div>'));
  assert.ok(!inside.includes('alt="Location QR code"'));
});

test("religious lines only when the project turns them on", () => {
  const inside = render(putriYoga()).pages[1].html;
  for (const s of ["Bismillah", "Assalamualaikum", "Allah SWT", "InsyaAllah", "Wassalamualaikum"]) assert.ok(!inside.includes(s), s);
  assert.ok(inside.includes(theme.texts.id["invitation.openingPlain"]));
});

test("swapOutside puts the front cover on the left and the back cover on the right", () => {
  const html = render(full(), { swapOutside: true }).pages[0].html;
  assert.ok(html.indexOf('class="panel front"') < html.indexOf('class="panel back'), "front cover first");
  const inside = render(full(), { swapOutside: true }).pages[1].html;
  assert.equal(inside, render(full()).pages[1].html, "the inside does not change");
});

test("backCover: minimalist initials by default, the quote card when chosen", () => {
  const min = render(full()).pages[0].html;
  assert.ok(min.includes('class="bc-min"') && !min.includes("bc-quote"));
  const q = render(full(), { backCover: "quote" }).pages[0].html;
  assert.ok(q.includes('class="bc-quote"') && !q.includes("bc-min"));
  assert.ok(q.includes('<span class="qtext">You are my sunshine, my only sunshine.</span>'));
  assert.ok(q.includes('<symbol id="sprig"'), "the quote's sprigs have their symbol");
  const own = render(full(), { backCover: "quote", quote: "Two hearts, <one> forever." }).pages[0].html;
  assert.ok(own.includes('<span class="qtext">Two hearts, &lt;one&gt; forever.</span>'));
});

test("the guest label number and the nickname styles", () => {
  assert.ok(render(full(), { guestLabelNumber: "103" }).pages[0].html.includes('<span class="gl-no">103</span>'));
  const nick = putriYoga({ nickname: "Kano-kano" });
  assert.ok(render(nick).pages[1].html.includes('class="postit">Kano-kano<'));
  assert.ok(render(nick, { nicknameStyle: "hand" }).pages[1].html.includes('class="postit pos-hand">Kano-kano<'));
  assert.ok(!render(nick, { nicknameStyle: "hidden" }).pages[1].html.includes("Kano-kano"));
});

test("resepsi only: no Akad anywhere, one time column", () => {
  const out = render(putriYoga({ resepsiOnly: true, islamic: true }));
  for (const p of out.pages) assert.ok(!/akad/i.test(p.html), "Akad on a resepsi-only invitation");
  const inside = out.pages[1].html;
  const block = inside.match(/<div class="times[^"]*">([\s\S]*?)<\/div><\/div>/)[0];
  assert.ok(block.startsWith('<div class="times one">'));
  assert.equal((block.match(/<span class="tm"/g) || []).length, 1);
  assert.ok(inside.includes("08:00 AM - Selesai"));
});

test("no families: the back cover shows only the initials", () => {
  const outside = render(putriYoga({ project: { families: ["", "  "] } })).pages[0].html;
  assert.ok(!outside.includes("Turut Mengundang"));
  assert.ok(!outside.includes("tm-block"));
  assert.ok(outside.includes('class="panel back"'));
  const blanks = render(putriYoga({ project: { families: ["Bapak A", "", "Bapak B"] } })).pages[0].html;
  assert.equal((blanks.match(/<li>/g) || []).length, 2, "blank lines are dropped");
});

test("no map: the location card keeps the venue, the address and the QR", () => {
  const inside = render(putriYoga({ qr: "location.png" })).pages[1].html;
  assert.ok(!inside.includes("mapbox"));
  assert.ok(inside.includes('class="pc-in nomap"'));
  assert.ok(inside.includes("Kediaman Keluarga Mempelai Wanita") && inside.includes("Gang 99") && inside.includes("/photos/location.png"));
});

test("missing date: a warning", () => {
  const p = putriYoga();
  p.events = p.events.map((e) => ({ ...e, date: "" }));
  const out = render(p);
  assert.ok(out.warnings.some((w) => /date/i.test(w)));
  assert.ok(!out.pages[0].html.includes('class="bc-date"'), "no empty date in the ring");
});

test("an English project prints no Indonesian", () => {
  const out = render(putriYoga({ lang: "en", nickname: "Kano-kano", islamic: true, bismillah: true }));
  for (const p of out.pages) {
    const text = plain(p.html);
    for (const w of ENGLISH_BANNED) assert.ok(!text.includes(w), `"${w}" on an English page`);
  }
  assert.ok(out.pages[0].html.includes("Sunday, 17 January 2027"));
  assert.ok(out.pages[1].html.includes("08:00 AM until finish"));
  assert.ok(out.pages[1].html.includes("Scan for directions"));
  assert.ok(out.pages[0].html.includes("Also inviting, our families"));
});

test("names print as text, escaped", () => {
  const p = putriYoga({ project: { couple: { bride: { short: "<b>x</b>", full: "<b>x</b>", nickname: "<i>n</i>" }, groom: { short: 'A & "B"', full: 'A & "B"' } }, families: ["<script>f</script>"] } });
  p.events = p.events.map((e) => ({ ...e, venue: "<u>v</u>", qr: '"><x' }));
  const out = render(p);
  for (const pg of out.pages) {
    assert.ok(!pg.html.includes("<b>x</b>") && !pg.html.includes("<script>") && !pg.html.includes("<i>n</i>") && !pg.html.includes("<u>v</u>") && !pg.html.includes('"><x'), "raw markup");
  }
  assert.ok(out.pages[0].html.includes("&lt;B&gt;X&lt;/B&gt;"));
  assert.ok(out.pages[0].html.includes("A &amp; &quot;B&quot;"));
  assert.ok(out.pages[0].html.includes("&lt;script&gt;f&lt;/script&gt;"));
  assert.ok(out.pages[1].html.includes("&lt;b&gt;x&lt;/b&gt;"));
  assert.ok(out.pages[1].html.includes("A &amp; &quot;B&quot;"));
  assert.ok(out.pages[1].html.includes("&lt;u&gt;v&lt;/u&gt;"));
});

test("framing with bleed keeps an HTML page", () => {
  const fr = frame(render(full()).pages[1], { bleed: true });
  assert.ok(fr.html.includes("inv ivv"));
});

let dataDir, srv;
before(async () => {
  dataDir = await fs.mkdtemp(path.join(os.tmpdir(), "studio-inv-folded-"));
  srv = await startServer({ port: 0, dataDir, themesDir, onThemeErrors: () => {} });
});
after(async () => {
  await srv.close();
  await fs.rm(dataDir, { recursive: true, force: true });
});

// Renders pages in a shadow root with the theme fonts, measures before(root), runs fit, measures after(root).
async function inBrowser(pages, measure) {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(`${baseOf(srv)}/web/project.html`);
    return await page.evaluate(async ({ pages, measure }) => {
      const { default: inv } = await import("/themes/sunflower/pieces/invitation-folded.js");
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = "/themes/sunflower/fonts.css";
      document.head.appendChild(link);
      await new Promise((r) => (link.onload = r));
      await Promise.all([...document.fonts].map((f) => f.load().catch(() => {})));
      const m = new Function("root", "phase", measure);
      return pages.map((html) => {
        const d = document.createElement("div");
        document.body.appendChild(d);
        const root = d.attachShadow({ mode: "open" });
        root.innerHTML = `<style>${inv.css}</style>${html}`;
        const before = m(root, "before");
        inv.fit(root);
        return { before, after: m(root, "after") };
      });
    }, { pages, measure });
  } finally {
    await browser.close();
  }
}

test("long names and a long venue: before fit the fitted text spills; after fit nothing does (browser)", { timeout: 120000 }, async () => {
  const p = putriYoga({ islamic: true, bismillah: true, map: "putri-yoga-map-v1.png", qr: "location.png",
    project: {
      couple: {
        bride: { short: "Anastasia", full: "Putri Nabella Anggraini Kusumawardhani Saputri Rahmawati Ningsih", title: "S.Kom., M.Kom.", father: "Samsi Abdurrahman Hidayatullah Wicaksono (Anci Bengkel)", mother: "Rusinah Binti Haji Abdul Karim Sulaiman" },
        groom: { short: "Bartholomew", full: "Muhammad Yoga Adha Pratama Wijaya Kusuma Atmaja Hadiningrat", title: "S.Kom., M.T.", father: "Priyo Gunawan Sasmita Wijaya Kusuma Atmaja", mother: "Nani Elliawati Binti Haji Abdul Rahman Hakim" },
      },
      families: [
        "Bapak Syahran Abdurrahman dan Ibu Fatimah Azzahra", "Bapak H. Juni Mada (Alm) dan Hj. Juminah (Alm)", "Bapak Arsyad Kurniawan dan Ibu Noor Halidah",
        "Bapak Samsudin dan Istri", "Bapak Haji Muhammad Ridwan dan Ibu Hajjah Siti Aminah", "Keluarga Besar Bani Abdullah Kediaman Gambut",
        "Bapak Rahmat Hidayat dan Ibu Nurul Hikmah", "Bapak Ahmad Fauzi dan Ibu Siti Rahmah", "Keluarga Besar Haji Sulaiman Banjarmasin",
      ],
    } });
  p.events = p.events.map((e) => ({ ...e, start: e.type === "akad" ? "07.00" : "08.00", end: e.type === "akad" ? "07.45" : "13.30", venue: "Gedung Serbaguna Kediaman Keluarga Besar Mempelai Wanita Gambut Kalimantan Selatan" }));
  const pages = render(p).pages.map((pg) => pg.html);
  const measure = `
    const MM = 96 / 25.4;
    const fit = [...root.querySelectorAll("[data-fit]")].map((el) => ({
      cls: el.className, text: el.textContent, sw: el.scrollWidth, cw: el.clientWidth || el.parentElement.clientWidth,
      size: parseFloat(el.style.fontSize), max: parseFloat(el.dataset.max), min: parseFloat(el.dataset.min), wrap: el.classList.contains("wrap"),
      inColumn: (() => { const r = el.getBoundingClientRect(); const c = el.parentElement.getBoundingClientRect(); return r.left >= c.left - 1 && r.right <= c.right + 1; })(),
    }));
    const list = root.querySelector(".panel.back .tm-list");
    const famBottom = list ? (list.offsetTop + list.offsetHeight) / MM : null;
    const panels = [...root.querySelectorAll(".panel .content")].map((c) => {
      const box = c.closest(".panel").getBoundingClientRect();
      const bad = [...c.querySelectorAll("p, span, li")].filter((e) => { const r = e.getBoundingClientRect(); return r.height && !(r.top >= box.top - 1 && r.bottom <= box.bottom + 1); }).map((e) => e.className + ":" + e.textContent.slice(0, 30) + ":" + ((e.getBoundingClientRect().bottom - box.top) / MM).toFixed(1)); return bad;
    });
    // fitAnnouncement's own test: the groups plus 2 mm gaps within the .content box's padding
    const ann = root.querySelector(".panel.ann");
    const annOver = ann && (() => {
      const c = ann.querySelector(".content"), cs = getComputedStyle(c), kids = [...c.children];
      return kids.reduce((a, k) => a + k.getBoundingClientRect().height, 0) + (kids.length - 1) * 2 * MM >
        c.getBoundingClientRect().height - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) + 0.5;
    })();
    return { fit, famBottom, cols: !!(list && list.classList.contains("cols")), panels, annOver, k: ann && ann.style.getPropertyValue("--k") };`;
  const [outside, inside] = await inBrowser(pages, measure);
  // before fit: the times sit at 7 mm, wider than their columns; the families run past 172 mm
  assert.ok(inside.before.fit.some((f) => f.cls.includes("tm") && f.sw > f.cw + 1), "the long times spill before fit");
  assert.ok(outside.before.famBottom > 172, `the family list runs to ${outside.before.famBottom} mm before fit`);
  assert.equal(inside.before.annOver, true, "the long names overflow the announcement before fit");
  assert.ok(inside.before.panels.flat().length > 0, "lines run off the announcement panel before fit");
  // after fit
  assert.ok(outside.after.famBottom <= 172 + 0.5 || outside.after.cols, "the family list shrinks or falls back to two columns");
  assert.ok(outside.after.cols, "nine long families need two columns");
  for (const side of [outside, inside]) {
    assert.ok(side.after.fit.length >= 1);
    for (const f of side.after.fit) {
      assert.ok(f.size <= f.max && f.size >= f.min - 0.31, `${f.text}: ${f.size} mm outside ${f.min}..${f.max}`);
      if (f.wrap) {
        assert.ok(f.inColumn, `${f.text} wraps inside its column`);
        continue;
      }
      assert.ok(f.sw <= f.cw + 1, `${f.text}: ${f.sw} > ${f.cw}`);
    }
    assert.deepEqual(side.after.panels.flat(), [], "every line stays inside its panel");
  }
  assert.equal(inside.after.annOver, false, "after fit the announcement fits its panel");
  assert.ok(parseFloat(inside.after.k) < 1 && parseFloat(inside.after.k) >= 0.7, `--k ${inside.after.k} shrinks the announcement, not below 0.7`);
  const tms = inside.after.fit.filter((f) => f.cls.includes("tm"));
  assert.equal(tms.length, 2);
  assert.ok(tms[0].size < 7 && tms[0].size === tms[1].size, "the times shrink to one shared size");
});

test("the quote shrinks to its card (browser)", { timeout: 120000 }, async () => {
  const long = "Every love story is beautiful, but ours is my favorite, today, tomorrow and every single day after that, forever and always.";
  const [outside] = render(full(), { backCover: "quote", quote: long }).pages.map((pg) => pg.html);
  const [r] = await inBrowser([outside], `
    const q = root.querySelector(".qtext");
    return { size: parseFloat(getComputedStyle(q).fontSize) * 25.4 / 96, over: q.scrollHeight > q.clientHeight + 1 };`);
  assert.equal(r.before.over, true, "the long quote overflows at 9 mm");
  assert.equal(r.after.over, false);
  assert.ok(r.after.size < 9 && r.after.size >= 4 - 0.01, `quote at ${r.after.size} mm`);
});

test("parity: outside and inside match invitation-v1.html", { timeout: 240000, skip: parityReady }, async () => {
  const id = await createProject(srv, full(), { assets: [["putri-yoga-map-v1.png", MAP], ["location.png", QR]] });
  const studio = await studioPdf(srv, id, { pieceId: "invitation-folded", paper: "a4" });
  const reference = await referencePdf("invitation-v1.html");
  assert.deepEqual(reference.blocked, []);
  const cmp = await comparePdfs(studio, reference);
  console.log(`invitation-folded parity: worst ${(cmp.worst * 100).toFixed(3)}% (${cmp.diffs.map((d) => (d * 100).toFixed(3)).join(", ")}) over pages ${cmp.pages.join(" vs ")}`);
  assert.deepEqual(cmp.pages, [2, 2]);
  assert.ok(cmp.ink.every((i) => i > 0.02), "a side looks blank");
  assert.ok(cmp.worst <= 0.015, `${(cmp.worst * 100).toFixed(2)}% of pixels differ`);
});
