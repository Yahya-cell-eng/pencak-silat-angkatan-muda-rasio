import React, { useState } from 'react';
import { useData } from '../context/DataContext';
import { useAuth } from '../context/AuthContext';
import {
  Shield,
  Calendar,
  ArrowRight,
  MapPin,
  Users,
  CheckCircle2,
  Clock,
  ChevronRight,
  Zap,
  Target,
  MessageSquare,
  ShieldCheck,
  Heart,
  Share2
} from 'lucide-react';
import { openWhatsAppChat } from './WhatsAppContact';
import { ScheduleCardSkeleton, ArticleCardSkeleton, GalleryItemSkeleton } from './SkeletonLoaders';
import { ArticleShareModal } from './ArticleShareModal';
import { Article } from '../types';

import heroShowcaseImg from '../assets/images/hero_pamur_showcase_1794575192896.jpg';
import heroUktImg from '../assets/images/hero_pamur_ukt_1794575193066.jpg';
import heroTandingImg from '../assets/images/hero_pamur_tanding_1794575194587.jpg';

interface HomeViewProps {
  onNavigateTab: (tab: string) => void;
  onOpenAuth: (mode?: 'login' | 'register') => void;
}

interface HeroSlide {
  id: string;
  image: string;
  headline: string;
  subtitle: string;
  alt: string;
}

export const HomeView: React.FC<HomeViewProps> = ({ onNavigateTab, onOpenAuth }) => {
  const { schedules, articles, config, beltRanks, branches, galleryPhotos, isLoading } = useData();
  const { isAuthenticated, currentUser } = useAuth();

  const [activeSlide, setActiveSlide] = useState<number>(0);
  const [sharingArticle, setSharingArticle] = useState<Article | null>(null);

  const upcomingSchedules = schedules.slice(0, 3);
  const latestArticles = articles.slice(0, 3);
  const featuredGalleryPhotos = galleryPhotos.slice(0, 4);

  const slides: HeroSlide[] = [
    {
      id: 'showcase',
      image: heroShowcaseImg,
      headline: 'KEKUATAN FISIK, KETAJAMAN RASIO & BUDI PEKERTI LUHUR.',
      subtitle: config.heroSubtitle || 'Perguruan Pencak Silat Angkatan Muda Rasio (PAMUR) Cabang Kabupaten Gresik — Berdiri Sejak 1951.',
      alt: 'Latihan Jurus Bersama Pesilat PAMUR Gresik'
    },
    {
      id: 'ukt',
      image: heroUktImg,
      headline: 'PEMBINAAN BERJENJANG MENUJU PRESTASI & KARAKTER.',
      subtitle: 'Kurikulum resmi terstruktur dari Sabuk Dasar hingga Dewan Guru dengan evaluasi Ujian Kenaikan Tingkat berkala.',
      alt: 'Ujian Kenaikan Tingkat Sabuk PAMUR Gresik'
    },
    {
      id: 'tanding',
      image: heroTandingImg,
      headline: 'SPORTIVITAS TANDING & PELESTARIAN BUDAYA NUSANTARA.',
      subtitle: 'Membina atlet berprestasi di tingkat daerah, provinsi, hingga kejuaraan nasional IPSI.',
      alt: 'Kejuaraan dan Arena Tanding Pencak Silat PAMUR'
    }
  ];

  const currentSlide = slides[activeSlide];

  const handleNextSlide = () => {
    setActiveSlide((prev) => (prev + 1) % slides.length);
  };

  const quickNavTags = [
    { label: 'JADWAL LATIHAN', tab: 'schedules' },
    { label: 'WARTA & ARTIKEL', tab: 'articles' },
    { label: 'JENJANG SABUK', tab: 'belts' },
    { label: 'RANTING GRESIK', tab: 'branches' },
    { label: 'KTA DIGITAL', tab: isAuthenticated ? 'profile' : 'auth_login' }
  ];

  const slideCounterText = `${String(activeSlide + 1).padStart(2, '0')} / ${String(slides.length).padStart(2, '0')}`;

  return (
    <div className="space-y-12 pb-16">
      {/* ======================================================== */}
      {/* 1. ARCHITECTURAL GRID HERO SECTION (Matching Reference)  */}
      {/* ======================================================== */}
      <section className="space-y-5">
        <div
          className="relative rounded-2xl border border-slate-200/90 bg-[#fafbfa] shadow-sm overflow-hidden px-5 py-6 sm:px-10 sm:py-9 lg:px-12 lg:py-10"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(148, 163, 184, 0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.12) 1px, transparent 1px)',
            backgroundSize: '42px 42px'
          }}
        >
          {/* Top Row: Brand Mark & Slide Index Counter */}
          <div className="flex items-center justify-between gap-4 mb-6 sm:mb-8">
            <div className="flex items-center gap-2.5">
              <div className="inline-flex items-center justify-center px-3.5 py-1.5 rounded-full bg-red-700 text-white font-display font-extrabold text-sm sm:text-base tracking-wide shadow-2xs">
                PAMUR
              </div>
              <span className="hidden sm:inline-block text-xs font-semibold text-slate-500 tracking-wide">
                {config.shortName || 'Pengcab Gresik'}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div className="hidden sm:flex items-center gap-1.5">
                {slides.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setActiveSlide(idx)}
                    aria-label={`Pilih slide ${idx + 1}`}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      idx === activeSlide ? 'w-5 bg-red-700' : 'w-2 bg-slate-300 hover:bg-slate-400'
                    }`}
                  />
                ))}
              </div>
              <span className="font-mono tabular-nums text-xs sm:text-sm font-semibold text-slate-600 tracking-wider">
                {slideCounterText}
              </span>
            </div>
          </div>

          {/* Kicker + Bold Condensed Two-Tone Display Headline */}
          <div className="max-w-3xl space-y-3 sm:space-y-4">
            <div className="inline-block px-3 py-1 bg-red-50 border border-red-200/70 text-red-700 text-[11px] sm:text-xs font-bold tracking-[0.12em] uppercase">
              {config.heroBadgeText || 'PERGURUAN PENCAK SILAT ANGKATAN MUDA RASIO'}
            </div>

            <h1 className="font-display font-extrabold uppercase tracking-tight leading-[0.95] text-4xl sm:text-5xl lg:text-[56px] text-balance">
              <span className="block text-slate-900">
                PENCAK SILAT RASIONAL
              </span>
              <span className="block text-red-700">
                UNTUK GENERASI TANGGUH.
              </span>
            </h1>

            {/* Blueprint Category Strip with Architectural Crosshairs (+) */}
            <div className="pt-2 pb-1">
              <div className="inline-flex flex-wrap items-center gap-y-2">
                {quickNavTags.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      if (item.tab === 'auth_login') {
                        onOpenAuth('login');
                      } else {
                        onNavigateTab(item.tab);
                      }
                    }}
                    className="relative group px-3 sm:px-4 py-1.5 bg-white/95 hover:bg-red-700 text-slate-800 hover:text-white border border-slate-300/90 hover:border-red-700 -ml-px first:ml-0 text-[10px] sm:text-xs font-bold tracking-wider uppercase transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {/* Corner Architectural Crosshair (+) marks */}
                    <span aria-hidden="true" className="absolute -top-1.5 -left-1 text-[9px] font-mono leading-none text-slate-400 group-hover:text-red-400 pointer-events-none select-none">+</span>
                    <span aria-hidden="true" className="absolute -bottom-1.5 -right-1 text-[9px] font-mono leading-none text-slate-400 group-hover:text-red-400 pointer-events-none select-none">+</span>
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Centerpiece Laptop / Showcase Frame */}
          <div className="mt-7 sm:mt-9 max-w-4xl mx-auto">
            <div className="relative">
              {/* Screen Bezel */}
              <div className="rounded-t-2xl sm:rounded-t-[20px] bg-zinc-900 p-2 sm:p-3 border border-zinc-800 shadow-2xl">
                {/* Tiny Camera Indicator on Top Bezel */}
                <div className="flex justify-center pb-1.5 sm:pb-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-zinc-700" />
                </div>

                {/* Inner Screen Viewport */}
                <div className="relative rounded-lg sm:rounded-xl overflow-hidden bg-zinc-950 aspect-16/10 sm:aspect-16/9 flex flex-col justify-between">
                  <img
                    src={currentSlide.image}
                    alt={currentSlide.alt}
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover transition-opacity duration-300"
                  />

                  {/* Contrast Scrim */}
                  <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-black/15 to-black/25 pointer-events-none" />

                  {/* Screen Top Headline Overlay */}
                  <div className="relative z-10 px-4 pt-5 sm:px-8 sm:pt-7 text-center max-w-2xl mx-auto">
                    <h2 className="font-display font-extrabold text-white text-lg sm:text-2xl lg:text-[28px] uppercase tracking-tight leading-tight text-balance drop-shadow-sm">
                      {currentSlide.headline}
                    </h2>
                    <p className="mt-1.5 text-[10px] sm:text-xs text-slate-200 font-medium leading-relaxed line-clamp-2 max-w-xl mx-auto">
                      {currentSlide.subtitle}
                    </p>
                  </div>
                </div>
              </div>

              {/* Brushed Aluminum Laptop Base Lip */}
              <div className="relative mx-[-2.5%] h-3 sm:h-4 rounded-b-xl bg-gradient-to-b from-slate-200 via-slate-300 to-slate-400 border-t border-white/90 shadow-[0_12px_24px_-8px_rgba(15,23,42,0.35)] flex items-start justify-center">
                <div className="w-14 sm:w-20 h-1 sm:h-1.5 bg-slate-400/70 rounded-b-md" />
              </div>
            </div>
          </div>

          {/* Bottom Editorial Bar inside Hero Card (PAMURGRESIK.ID  ---  GESER ->) */}
          <div className="mt-6 sm:mt-8 pt-4 border-t border-slate-200/80 flex items-center justify-between gap-4">
            <span className="font-mono text-[11px] sm:text-xs font-semibold tracking-wider text-slate-600 uppercase">
              PAMURGRESIK.ID &bull; EST. {config.heroEstablishedYear || '1951'}
            </span>

            <button
              type="button"
              onClick={handleNextSlide}
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold tracking-wider uppercase text-red-700 hover:text-red-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>GESER</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Centered Action Strip + Architectural 3-Stat Strip Right Below Hero */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs">
          {/* Primary Action Buttons (including 'Kirim Pesan' matching reference CTA) */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              id="hero-schedules-cta"
              type="button"
              onClick={() => onNavigateTab('schedules')}
              className="px-4 py-2.5 bg-red-700 hover:bg-red-800 text-white font-bold rounded-xl text-xs sm:text-sm inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Calendar className="w-4 h-4" />
              <span>Daftar Latihan Online</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            {!isAuthenticated ? (
              <button
                id="hero-register-cta"
                type="button"
                onClick={() => onOpenAuth('register')}
                className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs sm:text-sm inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Users className="w-4 h-4" />
                <span>Daftar Anggota Baru</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigateTab('profile')}
                className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs sm:text-sm inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>KTA Digital ({currentUser?.name})</span>
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                openWhatsAppChat(
                  config.phone || config.contactPhone || '0812-3456-7890',
                  `Halo Admin ${config.appName || 'PAMUR Gresik'}, saya ingin konsultasi pendaftaran & latihan PAMUR Gresik.`
                )
              }
              className="px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-900 border border-slate-300 font-bold rounded-xl text-xs sm:text-sm inline-flex items-center gap-2 shadow-2xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <MessageSquare className="w-4 h-4 text-emerald-600" />
              <span>Kirim pesan</span>
            </button>
          </div>

          {/* 3-Column Tabular Metrics */}
          <div className="grid grid-cols-3 divide-x divide-slate-200 border-t md:border-t-0 md:border-l border-slate-200 pt-3 md:pt-0 md:pl-5 text-center md:text-left">
            <div className="px-3 first:pl-0">
              <div className="font-mono tabular-nums text-base sm:text-lg font-extrabold text-slate-900">
                {config.heroEstablishedYear || '1951'}
              </div>
              <div className="text-[10px] sm:text-[11px] font-medium text-slate-500 whitespace-nowrap">
                Tahun Berdiri
              </div>
            </div>
            <div className="px-3">
              <div className="font-mono tabular-nums text-base sm:text-lg font-extrabold text-slate-900">
                {branches.length > 0 ? `${branches.length}+` : '5+'} Ranting
              </div>
              <div className="text-[10px] sm:text-[11px] font-medium text-slate-500 whitespace-nowrap">
                Cabang Gresik
              </div>
            </div>
            <div className="px-3 last:pr-0">
              <div className="font-mono tabular-nums text-base sm:text-lg font-extrabold text-red-700">
                {beltRanks.length} Sabuk
              </div>
              <div className="text-[10px] sm:text-[11px] font-medium text-slate-500 whitespace-nowrap">
                Jenjang UKT
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ======================================================== */}
      {/* 2. JADWAL LATIHAN & PENDAFTARAN ONLINE                   */}
      {/* ======================================================== */}
      <section className="space-y-5">
        <div className="flex items-end justify-between gap-4 border-b border-slate-200 pb-3">
          <div>
            <p className="text-xs font-mono font-semibold text-red-700 uppercase tracking-wider mb-1">
              01. Sesi Latihan Terdekat
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight uppercase">
              Jadwal Latihan & Tiket Online
            </h2>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('schedules')}
            className="text-xs font-bold text-red-700 hover:text-red-800 inline-flex items-center gap-1.5 bg-white px-3.5 py-2 rounded-xl border border-slate-200 hover:border-red-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>Semua Jadwal</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {Array.from({ length: 3 }).map((_, i) => (
              <ScheduleCardSkeleton key={i} />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {upcomingSchedules.map((schedule) => {
              const isFull = schedule.currentEnrolled >= schedule.maxQuota;
              const quotaPercent = Math.min(100, Math.round((schedule.currentEnrolled / schedule.maxQuota) * 100));

              return (
                <div
                  key={schedule.id}
                  className="bg-white rounded-2xl border border-slate-200/90 p-5 hover:border-red-300 transition-colors flex flex-col justify-between space-y-4 group"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-slate-500">
                      <span className="font-bold text-red-700 uppercase tracking-wider">
                        {schedule.category}
                      </span>
                      <span className="font-mono tabular-nums text-slate-500">
                        {schedule.day}, {schedule.date}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-slate-900 leading-snug group-hover:text-red-700 transition-colors">
                      {schedule.title}
                    </h3>

                    <div className="text-xs text-slate-600 space-y-1.5 pt-1">
                      <div className="flex items-center gap-2 text-slate-600">
                        <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="font-mono tabular-nums">{schedule.timeStart} - {schedule.timeEnd} WIB</span>
                      </div>
                      <div className="flex items-start gap-2 text-slate-600">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                        <span className="line-clamp-1">{schedule.location}</span>
                      </div>
                    </div>

                    {/* Quota Progress Indicator */}
                    <div className="space-y-1.5 pt-2">
                      <div className="flex items-center justify-between text-[11px] font-medium">
                        <span className="text-slate-500">Kapasitas Sesi</span>
                        <span className={`font-mono tabular-nums ${isFull ? 'text-red-700 font-bold' : 'text-slate-700'}`}>
                          {schedule.currentEnrolled}/{schedule.maxQuota} Peserta ({quotaPercent}%)
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            isFull ? 'bg-red-600' : quotaPercent > 75 ? 'bg-amber-500' : 'bg-emerald-600'
                          }`}
                          style={{ width: `${quotaPercent}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Card Action Button */}
                  <div className="pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => onNavigateTab('schedules')}
                      className={`w-full py-2.5 px-3.5 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer ${
                        isFull
                          ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                          : 'bg-red-700 hover:bg-red-800 text-white'
                      }`}
                    >
                      <span>{isFull ? 'Kuota Penuh' : 'Daftar Sesi Latihan'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ======================================================== */}
      {/* 3. ARTIKEL & WARTA TERBARU                               */}
      {/* ======================================================== */}
      <section className="space-y-5">
        <div className="flex items-end justify-between gap-4 border-b border-slate-200 pb-3">
          <div>
            <p className="text-xs font-mono font-semibold text-red-700 uppercase tracking-wider mb-1">
              02. Khazanah & Warta
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight uppercase">
              Artikel & Warta Silat Terbaru
            </h2>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('articles')}
            className="text-xs font-bold text-red-700 hover:text-red-800 inline-flex items-center gap-1.5 bg-white px-3.5 py-2 rounded-xl border border-slate-200 hover:border-red-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>Semua Artikel</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {Array.from({ length: 3 }).map((_, i) => (
              <ArticleCardSkeleton key={i} />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {latestArticles.map((article) => (
              <div
                key={article.id}
                onClick={() => onNavigateTab('articles')}
                className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden hover:border-red-300 transition-colors cursor-pointer flex flex-col justify-between group"
              >
                <div className="h-44 bg-gradient-to-br from-slate-800 to-slate-900 relative overflow-hidden">
                  <img
                    src={article.imageUrl}
                    alt={article.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                  <span className="absolute bottom-3 left-3 text-white text-[10px] font-bold uppercase tracking-wider bg-red-700 px-2.5 py-0.5 rounded-sm">
                    {article.category}
                  </span>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <h3 className="font-bold text-sm text-slate-900 group-hover:text-red-700 transition-colors line-clamp-2 leading-snug mb-1.5">
                      {article.title}
                    </h3>
                    <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                      {article.excerpt}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex justify-between items-center text-xs">
                    <span className="text-[11px] font-mono text-slate-400">{article.createdAt}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSharingArticle(article);
                      }}
                      className="inline-flex items-center gap-1.5 py-1.5 px-3 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-[11px] font-bold transition-colors cursor-pointer border border-red-200/60"
                      title="Bagikan artikel beserta gambar"
                    >
                      <Share2 className="w-3 h-3 text-red-600" />
                      <span>Bagikan + Gambar</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ======================================================== */}
      {/* 4. GALERI DOKUMENTASI KEGIATAN                           */}
      {/* ======================================================== */}
      <section className="space-y-5">
        <div className="flex items-end justify-between gap-4 border-b border-slate-200 pb-3">
          <div>
            <p className="text-xs font-mono font-semibold text-red-700 uppercase tracking-wider mb-1">
              03. Dokumentasi Visual
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight uppercase">
              Galeri Kegiatan & Prestasi PAMUR
            </h2>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('gallery')}
            className="text-xs font-bold text-red-700 hover:text-red-800 inline-flex items-center gap-1.5 bg-white px-3.5 py-2 rounded-xl border border-slate-200 hover:border-red-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>Buka Galeri Foto</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <GalleryItemSkeleton key={i} />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {featuredGalleryPhotos.map((photo) => (
              <div
                key={photo.id}
                onClick={() => onNavigateTab('gallery')}
                className="group bg-white rounded-2xl border border-slate-200/90 overflow-hidden hover:border-red-300 transition-colors cursor-pointer flex flex-col"
              >
                <div className="aspect-4/3 w-full bg-slate-900 relative overflow-hidden">
                  <img
                    src={photo.imageUrl}
                    alt={photo.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                  <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-sm bg-slate-900/85 text-[9.5px] font-bold text-white uppercase tracking-wider">
                    {photo.category}
                  </span>
                  <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-sm bg-black/65 text-[10px] font-mono tabular-nums text-slate-200 inline-flex items-center gap-1">
                    <Heart className={`w-3 h-3 ${photo.likes && photo.likes > 0 ? 'fill-red-500 text-red-500' : ''}`} />
                    <span>{photo.likes || 0}</span>
                  </span>
                </div>

                <div className="p-3.5 flex-1 flex flex-col justify-between space-y-1.5">
                  <h3 className="text-xs font-bold text-slate-900 group-hover:text-red-700 transition-colors line-clamp-1">
                    {photo.title}
                  </h3>
                  <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono">
                    <span>{photo.date}</span>
                    {photo.location && (
                      <span className="truncate max-w-[110px] text-slate-400 font-sans">
                        {photo.location}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ======================================================== */}
      {/* 5. TINGKATAN SABUK (Curriculum Preview)                  */}
      {/* ======================================================== */}
      <section className="bg-white border border-slate-200/90 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <p className="text-xs font-mono font-semibold text-red-700 uppercase tracking-wider mb-1">
              04. Kurikulum Silat
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 uppercase tracking-tight">
              Jenjang Sabuk & Filosofi Rasio
            </h2>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('belts')}
            className="text-xs font-bold text-red-700 hover:text-red-800 inline-flex items-center gap-1.5 bg-slate-50 px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>Panduan Lengkap UKT</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3.5">
          {beltRanks.map((belt, idx) => (
            <div
              key={belt.id || belt.level}
              className="bg-slate-50/70 hover:bg-white border border-slate-200/90 hover:border-red-300 rounded-xl p-4 flex flex-col justify-between space-y-3 transition-colors text-center group cursor-pointer"
              onClick={() => onNavigateTab('belts')}
            >
              <div>
                <div
                  className="w-10 h-10 rounded-lg mx-auto flex items-center justify-center font-mono tabular-nums font-bold text-xs border mb-2.5 group-hover:scale-105 transition-transform"
                  style={{
                    backgroundColor: belt.colorHex,
                    color: belt.textColor?.includes('slate-800') || belt.colorHex === '#f8fafc' ? '#0f172a' : '#ffffff',
                    borderColor: '#cbd5e1'
                  }}
                >
                  {belt.order || idx + 1}
                </div>
                <div className="font-bold text-slate-900 text-xs group-hover:text-red-700 transition-colors">
                  Sabuk {belt.level}
                </div>
              </div>

              <p className="text-[10px] text-slate-500 line-clamp-2 leading-tight">
                {belt.meaning}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* ======================================================== */}
      {/* 6. EMPAT PILAR KEHORMATAN                                 */}
      {/* ======================================================== */}
      <section className="space-y-5">
        <div className="border-b border-slate-200 pb-3">
          <p className="text-xs font-mono font-semibold text-red-700 uppercase tracking-wider mb-1">
            05. Trilogi Etika
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 uppercase tracking-tight">
            Empat Karakter Kehormatan PAMUR
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 space-y-2.5">
            <div className="w-9 h-9 rounded-lg bg-red-50 text-red-700 flex items-center justify-center border border-red-100">
              <Zap className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">1. Asas Rasionalitas</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Setiap gerakan dapat dipertanggungjawabkan secara logis, anatomis, dan taktis.
            </p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 space-y-2.5">
            <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center border border-blue-100">
              <Shield className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">2. Budi Pekerti Luhur</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Kekuatan beladiri hanya digunakan untuk membela kebenaran dan melindungi sesama.
            </p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 space-y-2.5">
            <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-100">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">3. Persaudaraan Sejati</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Saling mendukung antar ranting, memupuk persatuan tanpa membedakan latar belakang.
            </p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 space-y-2.5">
            <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center border border-amber-100">
              <Target className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">4. Disiplin & Prestasi</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Mengejar keunggulan tanding sportif di kejuaraan daerah, nasional, dan internasional.
            </p>
          </div>
        </div>
      </section>

      {/* ======================================================== */}
      {/* 7. CALL TO ACTION BANNER                                 */}
      {/* ======================================================== */}
      <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-10 text-white flex flex-col sm:flex-row items-center justify-between gap-6 relative overflow-hidden">
        <div className="space-y-1.5 text-center sm:text-left relative z-10">
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white uppercase tracking-tight">
            Bergabung dengan Perguruan PAMUR
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 max-w-lg leading-relaxed">
            Daftarkan diri Anda untuk mengikuti sesi latihan di ranting terdekat di Kabupaten Gresik atau masuk ke portal pesilat.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 shrink-0 relative z-10">
          <button
            type="button"
            onClick={() =>
              openWhatsAppChat(
                config.phone || config.contactPhone || '0812-3456-7890',
                `Halo Admin ${config.appName || 'PAMUR Gresik'}, saya ingin menanyakan informasi pendaftaran anggota silat PAMUR.`
              )
            }
            className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <MessageSquare className="w-4 h-4" />
            <span>Kirim pesan WA</span>
          </button>
          {!isAuthenticated && (
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="px-4 py-2.5 bg-white text-slate-900 hover:bg-slate-100 font-bold rounded-xl text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Daftar Anggota Baru
            </button>
          )}
          {!isAuthenticated && (
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white font-semibold rounded-xl text-xs border border-white/20 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Masuk Akun
            </button>
          )}
        </div>
      </section>

      {/* Share Modal for Home View Articles */}
      <ArticleShareModal
        article={sharingArticle}
        isOpen={!!sharingArticle}
        onClose={() => setSharingArticle(null)}
      />
    </div>
  );
};
