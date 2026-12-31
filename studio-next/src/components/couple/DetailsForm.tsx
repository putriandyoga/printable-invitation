"use client";

import { useEffect, useState } from "react";
import { CalendarHeart, HeartHandshake, Home, Languages, Users } from "lucide-react";
import FormActions from "@/components/FormActions";
import FormInput from "@/components/FormInput";
import FormSection from "@/components/FormSection";
import { IndicatorError } from "@/components/IndicatorError";
import { IndicatorLoading } from "@/components/IndicatorLoading";
import { useProject } from "@/hooks/useProject";
import { useCouple } from "./CoupleProvider";
import EventFields from "./EventFields";
import FamiliesField from "./FamiliesField";
import PersonFields, { coupleFields, parentFields, type PersonField, type PersonKey } from "./PersonFields";
import ReligiousFields from "./ReligiousFields";

const card = "scroll-mt-16 rounded-xl border border-base-300 bg-base-100 p-5 sm:p-6";

const SECTIONS = [
  { id: "details-couple", label: "Couple" },
  { id: "details-parents", label: "Parents" },
  { id: "details-events", label: "Events" },
  { id: "details-families", label: "Families" },
  { id: "details-religious", label: "Religious and language" },
] as const;

/** Jump links to the Details cards; it stays at the top while the long form scrolls. */
function SectionNav() {
  const [current, setCurrent] = useState<string>(SECTIONS[0].id);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const seen = new Map<string, boolean>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) seen.set(e.target.id, e.isIntersecting);
        const first = SECTIONS.find((s) => seen.get(s.id));
        if (first) setCurrent(first.id);
      },
      // a card counts as current while its top part is in the upper half of the screen
      { rootMargin: "-64px 0px -55% 0px" },
    );
    for (const s of SECTIONS) {
      const el = document.getElementById(s.id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, []);

  return (
    <nav aria-label="Details sections" className="sticky top-0 z-30 -mx-2 overflow-x-auto bg-base-200/95 px-2 py-2 backdrop-blur-sm">
      <ul className="flex gap-1">
        {SECTIONS.map((s) => (
          <li key={s.id} className="shrink-0">
            <a
              href={`#${s.id}`}
              aria-current={current === s.id ? "location" : undefined}
              onClick={(e) => {
                e.preventDefault();
                setCurrent(s.id);
                document.getElementById(s.id)?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
              className={`btn btn-sm ${current === s.id ? "btn-neutral" : "btn-ghost font-normal"}`}
            >
              {s.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Every couple field, in cards. Each edit goes straight to the autosave. */
export default function DetailsForm() {
  const { id, save, flush, sending } = useCouple();
  const { data: project, isPending, error, refetch } = useProject(id);

  if (isPending) return <IndicatorLoading text="Loading details" />;
  if (error || !project) return <IndicatorError message={error?.message} onRetry={() => void refetch()} />;

  const setPerson = (who: "bride" | "groom") => (key: PersonKey, value: string) =>
    save((p) => ({ couple: { ...p.couple, [who]: { ...p.couple[who], [key]: value } } }));

  const two = (fields: (w: "bride" | "groom") => PersonField[], ofWho: (w: "bride" | "groom") => string) => (
    <div className="grid gap-x-8 gap-y-6 md:grid-cols-2">
      {(["bride", "groom"] as const).map((who) => (
        <PersonFields key={who} legend={ofWho(who)} fields={fields(who)} values={project.couple?.[who] ?? {}} onChange={setPerson(who)} />
      ))}
    </div>
  );

  return (
    <form className="flex flex-col gap-6" onSubmit={(e) => e.preventDefault()} aria-label="Couple details">
      <SectionNav />
      <div id="details-couple" className={card}>
        <FormSection title="Couple" icon={HeartHandshake} description="Names as they appear on the cards.">
          {two(() => coupleFields(project.lang), (w) => (w === "bride" ? "Bride" : "Groom"))}
        </FormSection>
      </div>
      <div id="details-parents" className={card}>
        <FormSection title="Parents" icon={Home} description="Leave blank what you do not want printed; empty lines are left out.">
          {two((w) => parentFields(project.lang, w), (w) => (w === "bride" ? "Bride's parents" : "Groom's parents"))}
        </FormSection>
      </div>
      <div id="details-events" className={card}>
        <FormSection title="Events" icon={CalendarHeart} description="Dates, times and places. Pieces pick up the events they need.">
          <EventFields projectId={id} lang={project.lang} events={project.events ?? []} hiddenEvents={project.hiddenEvents ?? []} photos={project.photos ?? []} onChange={(patch) => save(patch)} />
          <FormInput
            label="Reply by"
            type="date"
            value={project.rsvpBy ?? ""}
            helpText="The date guests should respond by (optional)."
            onChange={(v) => save({ rsvpBy: String(v) })}
            className="max-w-xs"
          />
        </FormSection>
      </div>
      <div id="details-families" className={card}>
        <FormSection title="Families" icon={Users} description="Families who invite along with the couple.">
          <FamiliesField families={project.families ?? []} onChange={(families) => save({ families })} />
        </FormSection>
      </div>
      <div id="details-religious" className={card}>
        <FormSection title="Religious and language" icon={Languages}>
          <ReligiousFields
            lang={project.lang}
            religious={project.religious}
            onLang={(lang) => save({ lang })}
            onReligious={(patch) => save((p) => ({ religious: { ...p.religious, ...patch } }))}
          />
        </FormSection>
      </div>
      <FormActions onSubmit={() => void flush()} saving={sending} backTo="/couples" />
    </form>
  );
}
