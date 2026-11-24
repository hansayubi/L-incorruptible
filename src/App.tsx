import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router";
import { Footer } from "@/components/Footer";
import { LangProvider } from "@/components/i18n/LangProvider";
import { MusicProvider } from "@/components/music/MusicProvider";
import { Navbar } from "@/components/Navbar";
import { BackgroundClock } from "@/components/BackgroundClock";
import { SecondClock } from "@/components/SecondClock";
import { BackgroundImage, Vignette } from "@/components/BackgroundLayers";
import { BareGear } from "@/components/QuickSettings";
import { PageScrollbar } from "@/components/PageScrollbar";
import { getProfile } from "@/lib/content";
import { useApplyAccess } from "@/lib/access-settings";
import { useApplyBare } from "@/lib/bare-store";
import { useApplyClockColors } from "@/lib/clock-settings";
import { useApplyPaperColors } from "@/lib/paper-settings";
import { useApplyDisplayMode } from "@/lib/display-settings";
import ArticlePage from "@/pages/ArticlePage";
import BookPage from "@/pages/BookPage";
import QuranPage from "@/pages/QuranPage";
import CalendarPage from "@/pages/CalendarPage";
import ChangelogPage from "@/pages/ChangelogPage";
import ContactPage from "@/pages/ContactPage";
import CreditsPage from "@/pages/CreditsPage";
import TimelinePage from "@/pages/TimelinePage";
import HabitsPage from "@/pages/HabitsPage";
import HobbyPage, { CertificatesPage, HallOfFamePage, FamilyPage, GroupPage, LearningPage, PortfolioPage } from "@/pages/HobbyPage";
import HomePage from "@/pages/HomePage";
import NotFoundPage from "@/pages/NotFoundPage";
import SettingsPage from "@/pages/SettingsPage";

const FinancePage = import.meta.env.DEV ? lazy(() => import("@/pages/FinancePage")) : null;
// Gamma = privat (dev saja): di website online route-nya tidak ada.
const GammaPage = import.meta.env.DEV ? lazy(() => import("@/pages/GammaPage")) : null;
const GammaItemPage = import.meta.env.DEV ? lazy(() => import("@/pages/GammaItemPage")) : null;

export function App() {
  const profile = getProfile();
  useApplyDisplayMode();
  useApplyClockColors();
  useApplyPaperColors();
  useApplyBare();
  useApplyAccess();
  return (
    <LangProvider>
      <MusicProvider>
        {/* Lapisan latar: warna dasar (body) → gambar pilihan pengunjung → jam dinding & ornamen → lembar koran → vignette */}
        <BackgroundImage />
        <BackgroundClock />
        <SecondClock />
        <Navbar masthead={profile.masthead} />
        {/* "Lembar koran": kolom utama berisi semua konten + footer, dibatasi garis tipis hitam dan
            bayangan 10% di sisi kiri-kanan supaya batasnya terlihat di atas latar kertas. */}
        <div className="page-sheet flex-1 flex flex-col w-full max-w-6xl mx-auto">
        <main className="flex-1 w-full px-4 sm:px-6 py-8">
          <Suspense fallback={<p className="italic text-umber">Memuat…</p>}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/timeline" element={<TimelinePage />} />
              {GammaPage && <Route path="/gamma" element={<GammaPage />} />}
              {GammaItemPage && <Route path="/gamma/:slug" element={<GammaItemPage />} />}
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/changelog" element={<ChangelogPage />} />
              <Route path="/calendar" element={<CalendarPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/credits" element={<CreditsPage />} />
              <Route path="/habits" element={<HabitsPage />} />
              <Route path="/hobbies/:slug" element={<HobbyPage />} />
              <Route path="/learning/:slug" element={<LearningPage />} />
              <Route path="/alayyubi-group" element={<GroupPage />} />
              <Route path="/alayyubi" element={<FamilyPage />} />
              <Route path="/certificates" element={<CertificatesPage />} />
              <Route path="/hall-of-fame" element={<HallOfFamePage />} />
              <Route path="/articles/:slug" element={<ArticlePage />} />
              <Route path="/books/:slug" element={<BookPage />} />
              <Route path="/quran" element={<QuranPage />} />
              <Route path="/quran/:n" element={<QuranPage />} />
              <Route path="/portfolio" element={<PortfolioPage />} />
              <Route path="/portfolio/:slug" element={<PortfolioPage />} />
              {FinancePage && <Route path="/finance" element={<FinancePage />} />}
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </main>
        <Footer name={profile.name} since={profile.since} />
        </div>
        <PageScrollbar />
        <Vignette />
        <BareGear />
      </MusicProvider>
    </LangProvider>
  );
}
