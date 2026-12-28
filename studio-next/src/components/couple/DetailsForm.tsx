"use client";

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
import PersonFields, { COUPLE_FIELDS, PARENT_FIELDS, type PersonKey } from "./PersonFields";
import ReligiousFields from "./ReligiousFields";

const card = "rounded-xl border border-base-300 bg-base-100 p-5 sm:p-6";

/** Every couple field, in cards. Each edit goes straight to the autosave. */
export default function DetailsForm() {
  const { id, save, flush, status } = useCouple();
  const { data: project, isPending, error, refetch } = useProject(id);

  if (isPending) return <IndicatorLoading text="Loading details" />;
  if (error || !project) return <IndicatorError message={error?.message} onRetry={() => void refetch()} />;

  const setPerson = (who: "bride" | "groom") => (key: PersonKey, value: string) =>
    save((p) => ({ couple: { ...p.couple, [who]: { ...p.couple[who], [key]: value } } }));

  const two = (fields: typeof COUPLE_FIELDS, ofWho: (w: "bride" | "groom") => string) => (
    <div className="grid gap-x-8 gap-y-6 md:grid-cols-2">
      {(["bride", "groom"] as const).map((who) => (
        <PersonFields key={who} legend={ofWho(who)} fields={fields} values={project.couple?.[who] ?? {}} onChange={setPerson(who)} />
      ))}
    </div>
  );

  return (
    <form className="flex flex-col gap-6" onSubmit={(e) => e.preventDefault()} aria-label="Couple details">
      <div className={card}>
        <FormSection title="Couple" icon={HeartHandshake} description="Names as they appear on the cards.">
          {two(COUPLE_FIELDS, (w) => (w === "bride" ? "Bride" : "Groom"))}
        </FormSection>
      </div>
      <div className={card}>
        <FormSection title="Parents" icon={Home} description="Leave blank what you do not want printed; empty lines are left out.">
          {two(PARENT_FIELDS, (w) => (w === "bride" ? "Bride's parents" : "Groom's parents"))}
        </FormSection>
      </div>
      <div className={card}>
        <FormSection title="Events" icon={CalendarHeart} description="Dates, times and places. Pieces pick up the events they need.">
          <EventFields projectId={id} lang={project.lang} events={project.events ?? []} hiddenEvents={project.hiddenEvents ?? []} onChange={(patch) => save(patch)} />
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
      <div className={card}>
        <FormSection title="Families" icon={Users} description="Families who invite along with the couple.">
          <FamiliesField families={project.families ?? []} onChange={(families) => save({ families })} />
        </FormSection>
      </div>
      <div className={card}>
        <FormSection title="Religious and language" icon={Languages}>
          <ReligiousFields
            lang={project.lang}
            religious={project.religious}
            onLang={(lang) => save({ lang })}
            onReligious={(patch) => save((p) => ({ religious: { ...p.religious, ...patch } }))}
          />
        </FormSection>
      </div>
      <FormActions onSubmit={() => void flush()} saving={status === "saving"} backTo="/couples" />
    </form>
  );
}
