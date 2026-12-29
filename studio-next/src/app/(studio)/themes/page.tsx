import PageLayout from "@/components/PageLayout";
import ThemeGallery from "@/components/themes/ThemeGallery";

export default function ThemesPage() {
  return (
    <PageLayout title="Themes" subtitle="Pick a look, see every piece in it, then start a couple with it.">
      <ThemeGallery />
    </PageLayout>
  );
}
