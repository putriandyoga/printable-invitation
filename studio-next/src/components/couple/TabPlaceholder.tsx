import { Hammer } from "lucide-react";
import { IndicatorEmpty } from "@/components/IndicatorEmptyData";

/** Stands in for a tab that a later step builds. */
export default function TabPlaceholder({ title, description }: { title: string; description: string }) {
  return <IndicatorEmpty icon={Hammer} message={title} description={description} color="neutral" />;
}
