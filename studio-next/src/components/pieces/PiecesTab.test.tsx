import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/services/api/projects", () => ({
  projectsService: { update: vi.fn(), get: vi.fn(), photoUrl: (id: string, f: string) => `/api/projects/${id}/photos/${f}` },
}));
vi.mock("next/link", () => ({ default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }));
vi.mock("@/components/preview/PiecePreview", () => ({ default: ({ piece, maxVh }: { piece: { name: string }; maxVh?: number }) => <p>{`Preview of ${piece.name}, at most ${maxVh}vh`}</p> }));
vi.mock("@/components/preview/PieceThumb", () => ({ default: () => null }));
vi.mock("@/components/preview/useThemeFonts", () => ({ useThemeFonts: () => ({ ready: true }) }));

import { queryKeys } from "@/hooks/queryKeys";
import { CoupleProvider } from "@/components/couple/CoupleProvider";
import PiecesTab from "./PiecesTab";

function view() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  qc.setQueryData(queryKeys.project("x"), { id: "x", updatedAt: "t1", themeId: "eucalyptus", lang: "en", photos: [], photoMeta: {}, pieces: {}, texts: {} });
  return render(<QueryClientProvider client={qc}><CoupleProvider id="x"><PiecesTab /></CoupleProvider></QueryClientProvider>);
}

describe("PiecesTab", () => {
  it("names the open piece, then shows its preview before its options", () => {
    view();
    const title = screen.getByRole("heading", { level: 2, name: "Invitation" });
    const preview = screen.getByTestId("piece-preview");
    const options = screen.getByRole("region", { name: "Options" });
    // capped in height, so the options start close below it
    expect(preview).toHaveTextContent("Preview of Invitation, at most 40vh");
    // the order on the page: title, preview, options, one above the other
    expect(title.compareDocumentPosition(preview) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(preview.compareDocumentPosition(options) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
