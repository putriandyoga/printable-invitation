// Left panel, first half: the couple, language, theme, events, reply date, bismillah and photos.
import { api } from "/web/api.js";
import { el, textInput, textArea, select, checkbox, section } from "/web/project/dom.js";

const EVENT_TYPES = [
  { value: "akad", label: "Akad nikah" },
  { value: "pemberkatan", label: "Pemberkatan" },
  { value: "ceremony", label: "Ceremony" },
  { value: "resepsi", label: "Resepsi" },
  { value: "other", label: "Other" },
];
const typeName = (type) => (EVENT_TYPES.find((t) => t.value === type) || { label: "" }).label;
const PERSON_FIELDS = [
  ["short", "Short name", "As it shows on most cards"],
  ["full", "Full name"],
  ["title", "Title", undefined, "S.Pd."],
  ["father", "Father", undefined, "Mr. …"],
  ["mother", "Mother", undefined, "Mrs. …"],
  ["relation", "Relation", undefined, "First daughter of"],
  ["nickname", "Nickname"],
  ["nicknamePrefix", "Nickname intro (e.g. biasa disapa)", undefined, "biasa disapa"],
  ["instagram", "Instagram", undefined, "@name"],
];
const photoUrl = (ctx, file) => `/files/${encodeURIComponent(ctx.id)}/photos/${encodeURIComponent(file)}`;

// kind "qr" or "map": the file is stored with the project but does not join its photos.
function upload(ctx, files, status, kind) {
  const list = [...files];
  return (async () => {
    const added = [];
    const errors = [];
    for (let i = 0; i < list.length; i++) {
      const f = list[i];
      status.textContent = list.length > 1 ? `Uploading ${i + 1} of ${list.length}…` : "Uploading…";
      try {
        const r = await api.upload(`/api/projects/${encodeURIComponent(ctx.id)}/photos?name=${encodeURIComponent(f.name)}${kind ? `&for=${kind}` : ""}`, f);
        added.push(r.file);
      } catch (e) {
        errors.push(`${f.name}: ${e.message}`);
      }
    }
    if (added.length && !kind) await ctx.mergePhotos(added);
    status.textContent = errors.join(" ");
    status.classList.toggle("error", errors.length > 0);
    return added;
  })();
}

// A visually hidden file input behind a label that looks like a button.
function fileButton(label, onFiles, { multiple = false, ariaLabel } = {}) {
  const input = el("input", { type: "file", class: "visually-hidden", accept: "image/jpeg,image/png,image/webp", multiple, "aria-label": ariaLabel });
  input.addEventListener("change", async () => {
    const files = input.files;
    if (!files || !files.length) return;
    await onFiles(files);
    input.value = "";
  });
  return el("label", { class: "btn file-btn" }, input, el("span", { "aria-hidden": ariaLabel ? "true" : undefined }, label));
}

function coupleSection(ctx) {
  const person = (who, legend) => el("fieldset", { class: "group" },
    el("legend", {}, legend),
    ...PERSON_FIELDS.map(([key, label, hint, placeholder]) => textInput({
      label, hint, placeholder, value: ctx.project.couple[who][key],
      onInput: (v) => {
        ctx.project.couple[who][key] = v;
        if (key === "short") ctx.refresh.names();
        ctx.changed();
      },
    })));
  return section("Couple", person("bride", "Bride"), person("groom", "Groom"));
}

function languageAndTheme(ctx) {
  const lang = select({
    label: "Language", value: ctx.project.lang,
    options: [{ value: "en", label: "English" }, { value: "id", label: "Indonesian" }],
    onChange: (v) => {
      ctx.project.lang = v;
      ctx.refresh.texts();
      ctx.refresh.output();
      ctx.changed();
    },
  });
  const themeSelect = select({
    label: "Theme", value: ctx.project.themeId,
    options: ctx.themes.map((t) => ({ value: t.id, label: t.name })),
    hint: ctx.themes.length < 2 ? "This is the only theme installed." : "Details and texts carry over to the new theme.",
    onChange: async (v, s) => {
      const to = ctx.themes.find((t) => t.id === v);
      const ok = await ctx.confirm({
        title: `Change to ${to.name}?`,
        body: "The couple's details, events and texts carry over. Pieces the new theme doesn't have stay in the list as not available.",
        ok: "Change theme",
      });
      if (!ok) {
        s.value = ctx.project.themeId;
        return;
      }
      ctx.project.themeId = v;
      const t = ctx.theme();
      if (!t.pieces.some((p) => p.id === ctx.pieceId)) ctx.pieceId = t.pieces.length ? t.pieces[0].id : "";
      await ctx.loadThemeTexts();
      ctx.refresh.pieces();
      ctx.refresh.output();
      ctx.changed();
    },
  });
  return section("Language and theme", lang, themeSelect);
}

function eventsSection(ctx) {
  const list = el("div", { class: "events" });
  const render = (focus) => {
    list.replaceChildren(...ctx.project.events.map((ev, i) => eventCard(ctx, ev, i, render)));
    if (focus) {
      const target = document.querySelector(focus);
      if (target) target.focus();
    }
  };
  ctx.refresh.events = render;
  render();
  const add = el("button", {
    type: "button", class: "btn", id: "add-event", onclick: () => {
      const taken = new Set(ctx.project.events.map((e) => e.id));
      let n = ctx.project.events.length + 1;
      while (taken.has(`event-${n}`)) n++;
      ctx.project.events.push({ id: `event-${n}`, type: "other", name: "", date: "", start: "", end: "", venue: "", address: "", mapUrl: "", qr: "", map: "" });
      render(`[data-event="${ctx.project.events.length - 1}"] select`);
      ctx.refresh.output();
      ctx.changed();
    },
  }, "Add an event");
  return section("Events", list, add);
}

function eventCard(ctx, ev, i, render) {
  const events = ctx.project.events;
  const legend = el("legend", {});
  const label = () => ev.name || typeName(ev.type) || "this event";
  // the legend and the buttons' names follow the event's name and type as they change
  const relabel = () => {
    legend.textContent = `${i + 1}. ${ev.name || typeName(ev.type) || "Event"}`;
    up.setAttribute("aria-label", `Move ${label()} up`);
    down.setAttribute("aria-label", `Move ${label()} down`);
    remove.setAttribute("aria-label", `Remove ${label()}`);
    qrUpload.querySelector("input").setAttribute("aria-label", `Upload a location QR for ${label()}`);
    mapUpload.querySelector("input").setAttribute("aria-label", `Venue map image for ${label()}`);
  };
  const set = (key) => (v) => {
    ev[key] = v;
    if (key === "name") relabel();
    ctx.changed();
  };
  const nameInput = textInput({ label: "Name", value: ev.name, onInput: set("name"), placeholder: typeName(ev.type) });
  const type = select({
    label: "Type", value: ev.type, options: EVENT_TYPES,
    onChange: (v) => {
      const before = typeName(ev.type);
      ev.type = v;
      // a name that was just the type's own name follows the type
      if (!ev.name || ev.name === before) {
        ev.name = typeName(v);
        nameInput.querySelector("input").value = ev.name;
      }
      relabel();
      ctx.refresh.output();
      ctx.changed();
    },
  });
  const date = textInput({ label: "Date", type: "date", value: ev.date, onInput: (v) => { set("date")(v); ctx.refresh.output(); } });
  const start = textInput({ label: "Start", value: ev.start, onInput: set("start"), placeholder: "07.00", inputmode: "numeric" });
  const end = textInput({ label: "End", value: ev.end, onInput: set("end"), placeholder: "09.00", inputmode: "numeric" });

  // QR images are not photos: the list is the photos (older files kept their QR there) plus every event's QR
  const qrFiles = [...new Set([...ctx.project.photos, ...ctx.project.events.map((e) => e.qr), ev.qr].filter(Boolean))];
  const qrOptions = () => [{ value: "", label: "None" }, ...qrFiles.map((f) => ({ value: f, label: f }))];
  const qr = select({ label: "Location QR", value: ev.qr || "", options: qrOptions(), onChange: (v) => set("qr")(v) });
  const qrStatus = el("span", { class: "hint", role: "status" });
  const qrUpload = fileButton("Upload", async (files) => {
    const added = await upload(ctx, files, qrStatus, "qr");
    if (added.length) {
      ev.qr = added[0];
      render(`[data-event="${i}"] .qr select`);
      ctx.changed();
    }
  }, { ariaLabel: "Upload a location QR" });

  const mapStatus = el("span", { class: "hint", role: "status" });
  const mapName = el("span", { class: "map-name" }, ev.map);
  const mapUpload = fileButton(ev.map ? "Replace" : "Upload", async (files) => {
    const added = await upload(ctx, files, mapStatus, "map");
    if (added.length) {
      ev.map = added[0];
      ctx.changed();
      render(`[data-event="${i}"] .map input`);
    }
  }, { ariaLabel: "Venue map image" });
  const mapClear = el("button", {
    type: "button", class: "btn small", hidden: !ev.map, onclick: () => {
      ev.map = "";
      ctx.changed();
      render(`[data-event="${i}"] .map input`);
    },
  }, "Remove map");

  const move = (to) => {
    const [item] = events.splice(i, 1);
    events.splice(to, 0, item);
    // keep focus on the same button unless the event reached an end, where that one is disabled
    let dir = to > i ? "down" : "up";
    if (to === 0) dir = "down";
    if (to === events.length - 1) dir = "up";
    if (events.length === 1) dir = null;
    render(dir ? `[data-event="${to}"] [data-move="${dir}"]` : null);
    ctx.refresh.output();
    ctx.changed();
  };
  const up = el("button", { type: "button", class: "btn small", "data-move": "up", disabled: i === 0, onclick: () => move(i - 1) }, "Move up");
  const down = el("button", { type: "button", class: "btn small", "data-move": "down", disabled: i === events.length - 1, onclick: () => move(i + 1) }, "Move down");
  const remove = el("button", {
    type: "button", class: "btn small danger",
    onclick: async () => {
      const ok = await ctx.confirm({ title: `Remove ${label()}?`, body: "Its date, times and venue are removed with it.", ok: "Remove" });
      if (!ok) return;
      events.splice(i, 1);
      render(events.length ? `[data-event="${Math.max(0, i - 1)}"] select` : "#add-event");
      ctx.refresh.output();
      ctx.changed();
    },
  }, "Remove");
  const actions = el("div", { class: "event-actions" }, up, down, remove);
  relabel();

  return el("fieldset", { class: "group event", "data-event": String(i) },
    legend,
    el("div", { class: "row-2" }, type, nameInput),
    el("div", { class: "row-3" }, date, start, end),
    textInput({ label: "Venue", value: ev.venue, onInput: set("venue") }),
    textArea({ label: "Address", value: ev.address, onInput: set("address"), rows: 2 }),
    textInput({ label: "Map link", type: "url", value: ev.mapUrl, onInput: set("mapUrl"), placeholder: "https://maps.app.goo.gl/…" }),
    el("div", { class: "qr" }, qr, qrUpload),
    qrStatus,
    el("div", { class: "map" }, el("span", { class: "field-label" }, "Venue map image"), mapName, mapUpload, mapClear),
    mapStatus,
    actions);
}

function familiesSection(ctx) {
  const fams = ctx.project.families;
  const list = el("div", { class: "families" });
  const render = (focus) => {
    list.replaceChildren(...fams.map((f, i) => el("div", { class: "family" },
      textInput({ label: `Family ${i + 1}`, value: f, placeholder: "Keluarga besar …", onInput: (v) => { fams[i] = v; ctx.changed(); } }),
      el("button", {
        type: "button", class: "btn small danger", "aria-label": `Remove family ${i + 1}`,
        onclick: () => {
          fams.splice(i, 1);
          render(fams.length ? `.family:nth-child(${Math.max(1, i)}) input` : "#add-family");
          ctx.changed();
        },
      }, "Remove"))));
    if (focus) {
      const target = document.querySelector(focus);
      if (target) target.focus();
    }
  };
  render();
  const add = el("button", {
    type: "button", class: "btn", id: "add-family", onclick: () => {
      fams.push("");
      render(`.family:nth-child(${fams.length}) input`);
      ctx.changed();
    },
  }, "Add a family");
  return section("Invited by",
    el("fieldset", { class: "group" },
      el("legend", {}, "Families"),
      el("p", { class: "hint" }, "Lines for families who invite along with the couple, in order. Cards without a place for them leave this out."),
      list, add));
}

function dateAndFaith(ctx) {
  return section("Replies and prayer",
    textInput({ label: "Reply by date", type: "date", value: ctx.project.rsvpBy, onInput: (v) => { ctx.project.rsvpBy = v; ctx.changed(); } }),
    checkbox({
      label: "Bismillah", checked: ctx.project.religious.bismillah,
      hint: "Shown where a piece supports it.",
      onChange: (v) => { ctx.project.religious.bismillah = v; ctx.changed(); },
    }),
    checkbox({
      label: "Islamic greetings and verse", checked: ctx.project.religious.islamic,
      hint: "Salam, InsyaAllah, Allah SWT, the verse and Alhamdulillah, on pieces that have them.",
      onChange: (v) => { ctx.project.religious.islamic = v; ctx.changed(); },
    }));
}

function photosSection(ctx) {
  const grid = el("ul", { class: "photos", id: "photos" });
  const status = el("p", { class: "hint", role: "status" });
  const render = () => {
    grid.replaceChildren(...ctx.project.photos.map((f) => el("li", {},
      el("img", { src: photoUrl(ctx, f), alt: "", loading: "lazy", width: "96", height: "96" }),
      el("span", { class: "photo-name" }, f))));
    grid.hidden = ctx.project.photos.length === 0;
    empty.hidden = ctx.project.photos.length > 0;
  };
  const empty = el("p", { class: "hint" }, "No photos yet. The cards use the first three for photo frames.");
  ctx.refresh.photos = render;
  const add = fileButton("Add photos", async (files) => {
    const added = await upload(ctx, files, status);
    if (added.length) {
      render();
      ctx.refresh.events && ctx.refresh.events();
      ctx.refresh.pieces && ctx.refresh.pieces(); // photo choices list the photos
    }
  }, { multiple: true });
  render();
  return section("Photos", empty, grid, el("div", { class: "photo-actions" }, add), status);
}

export function renderDetails(ctx, root) {
  root.replaceChildren(
    coupleSection(ctx),
    languageAndTheme(ctx),
    familiesSection(ctx),
    eventsSection(ctx),
    dateAndFaith(ctx),
    photosSection(ctx));
}

