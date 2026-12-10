import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { toPng } from 'html-to-image';
import {
  AppConfig,
  BranchInfo,
  StudentEvaluation,
  TrainingRegistration,
  User
} from '../types';
import {
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  Printer,
  Shield,
  Users,
  X
} from 'lucide-react';

interface StudentReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  student: User;
  allEvaluations: StudentEvaluation[];
  allRegistrations: TrainingRegistration[];
  branches: BranchInfo[];
  appConfig: AppConfig;
  selectedYear?: string;
  initialEvaluationId?: string | null;
  isAdminOrCoach?: boolean;
  studentOptions?: User[];
  onSelectStudentId?: (studentId: string) => void;
}

const MONTHS_INDO = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember'
];

const MONTHS_SHORT_INDO = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des'
];

function formatIndoDate(dateStr?: string): string {
  if (!dateStr) return '—';
  const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const year = match[1];
    const monthIdx = parseInt(match[2], 10) - 1;
    const day = parseInt(match[3], 10);
    if (monthIdx >= 0 && monthIdx <= 11) {
      return `${day} ${MONTHS_INDO[monthIdx]} ${year}`;
    }
  }
  const d = new Date(dateStr);
  if (!Number.isNaN(d.getTime())) {
    return `${d.getDate()} ${MONTHS_INDO[d.getMonth()]} ${d.getFullYear()}`;
  }
  return dateStr;
}

function formatShortMonthYear(dateStr?: string): string {
  if (!dateStr) return '—';
  const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const year = match[1];
    const monthIdx = parseInt(match[2], 10) - 1;
    if (monthIdx >= 0 && monthIdx <= 11) {
      return `${MONTHS_SHORT_INDO[monthIdx]} ${year}`;
    }
  }
  return dateStr;
}

function formatMonthYear(dateStr?: string): string {
  if (!dateStr) return '—';
  const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const year = match[1];
    const monthIdx = parseInt(match[2], 10) - 1;
    if (monthIdx >= 0 && monthIdx <= 11) {
      return `${MONTHS_INDO[monthIdx]} ${year}`;
    }
  }
  return dateStr;
}

function formatDecimalComma(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  return Number.isInteger(val) ? String(val) : val.toFixed(1).replace('.', ',');
}

function getScorePredicate(score: number): { label: string; colorClass: string } {
  if (score >= 85) return { label: 'Sangat Baik', colorClass: 'text-emerald-700' };
  if (score >= 70) return { label: 'Baik', colorClass: 'text-blue-700' };
  if (score >= 55) return { label: 'Cukup', colorClass: 'text-amber-700' };
  return { label: 'Perlu Pembinaan', colorClass: 'text-red-700' };
}

function getDeltaInfo(prev: number | null | undefined, curr: number): {
  text: string;
  badgeClass: string;
  diff: number | null;
} {
  if (prev === null || prev === undefined) {
    return {
      text: 'Awal',
      badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
      diff: null
    };
  }
  const diff = Math.round((curr - prev) * 10) / 10;
  if (diff > 0) {
    return {
      text: `Naik ${Number.isInteger(diff) ? diff : diff.toFixed(1).replace('.', ',')}`,
      badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      diff
    };
  }
  if (diff < 0) {
    const absDiff = Math.abs(diff);
    return {
      text: `Turun ${Number.isInteger(absDiff) ? absDiff : absDiff.toFixed(1).replace('.', ',')}`,
      badgeClass: 'bg-red-50 text-red-700 border-red-200',
      diff
    };
  }
  return {
    text: 'Tetap',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
    diff: 0
  };
}

export const StudentReportModal: React.FC<StudentReportModalProps> = ({
  isOpen,
  onClose,
  student,
  allEvaluations,
  allRegistrations,
  branches,
  appConfig,
  selectedYear = 'Semua',
  initialEvaluationId = null,
  isAdminOrCoach = false,
  studentOptions = [],
  onSelectStudentId
}) => {
  const [periodMode, setPeriodMode] = useState<'year' | 'all'>(() =>
    selectedYear !== 'Semua' ? 'year' : 'all'
  );
  const [selectedEvalId, setSelectedEvalId] = useState<string>(initialEvaluationId || '');
  const [isExportingPng, setIsExportingPng] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [portalElement, setPortalElement] = useState<HTMLElement | null>(null);
  const [avatarFailed, setAvatarFailed] = useState<boolean>(false);
  const [logoFailed, setLogoFailed] = useState<boolean>(false);

  const reportSheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setAvatarFailed(false);
  }, [student.id, student.avatar]);

  useEffect(() => {
    setLogoFailed(false);
  }, [appConfig.logoUrl]);

  useEffect(() => {
    if (initialEvaluationId) {
      setSelectedEvalId(initialEvaluationId);
      setPeriodMode('all');
    } else {
      setSelectedEvalId('');
      setPeriodMode(selectedYear !== 'Semua' ? 'year' : 'all');
    }
  }, [initialEvaluationId, student.id, selectedYear]);

  // Setup Print Portal & body.printing-rapor class
  useEffect(() => {
    let el = document.getElementById('rapor-print-portal');
    if (!el) {
      el = document.createElement('div');
      el.id = 'rapor-print-portal';
      document.body.appendChild(el);
    }
    setPortalElement(el);

    if (isOpen) {
      document.body.classList.add('printing-rapor');
    } else {
      document.body.classList.remove('printing-rapor');
    }

    return () => {
      document.body.classList.remove('printing-rapor');
    };
  }, [isOpen]);

  // Chronologically sorted evaluations (oldest -> newest) for this student
  const studentChronoEvals = useMemo(() => {
    const filtered = allEvaluations
      .filter((ev) => ev.studentId === student.id)
      .filter((ev) => {
        if (periodMode === 'year' && selectedYear !== 'Semua') {
          return (ev.date || '').startsWith(selectedYear);
        }
        return true;
      });

    // If year filter yields empty but student has evaluations in other years, keep empty only if user switched manually,
    // otherwise fallback neatly
    return [...filtered].sort((a, b) => {
      const dateCmp = (a.date || '').localeCompare(b.date || '');
      if (dateCmp !== 0) return dateCmp;
      return (a.createdAtTimestamp || 0) - (b.createdAtTimestamp || 0);
    });
  }, [allEvaluations, student.id, periodMode, selectedYear]);

  // Determine selected evaluation ("Evaluasi Sekarang") & immediate predecessor ("Evaluasi Sebelumnya")
  const { currentEval, previousEval, journeyEvals } = useMemo(() => {
    if (studentChronoEvals.length === 0) {
      return { currentEval: null, previousEval: null, journeyEvals: [] as StudentEvaluation[] };
    }
    let idx = studentChronoEvals.findIndex((e) => e.id === selectedEvalId);
    if (idx === -1) {
      idx = studentChronoEvals.length - 1;
    }
    const curr = studentChronoEvals[idx];
    const prev = idx > 0 ? studentChronoEvals[idx - 1] : null;
    const journeyStart = Math.max(0, idx - 2);
    const journey = studentChronoEvals.slice(journeyStart, idx + 1);
    return { currentEval: curr, previousEval: prev, journeyEvals: journey };
  }, [studentChronoEvals, selectedEvalId]);

  // Attendance calculation for the student in scope
  const attendanceStats = useMemo(() => {
    const regs = allRegistrations
      .filter((r) => r.userId === student.id)
      .filter((r) => {
        if (periodMode === 'year' && selectedYear !== 'Semua') {
          const d = r.scheduleDate || r.registeredAt || '';
          return d.includes(selectedYear);
        }
        return true;
      });

    const evalHadir = studentChronoEvals.filter((e) => e.attendanceStatus === 'Hadir').length;
    const evalIzin = studentChronoEvals.filter((e) => e.attendanceStatus === 'Izin').length;
    const evalAlpha = studentChronoEvals.filter((e) => e.attendanceStatus === 'Alpha').length;

    const regHadir = regs.filter((r) => r.status === 'Hadir').length;
    const regConfirmed = regs.filter((r) => r.status === 'Terkonfirmasi').length;
    const regCancelled = regs.filter((r) => r.status === 'Dibatalkan').length;

    const hadir = evalHadir + regHadir;
    const izin = evalIzin;
    const alpha = evalAlpha + regCancelled;
    const total = hadir + izin + alpha + regConfirmed;
    const pct = total > 0 ? Math.round((hadir / total) * 100) : 0;

    return {
      hadir,
      izin,
      alpha,
      confirmed: regConfirmed,
      total,
      pct
    };
  }, [allRegistrations, student.id, studentChronoEvals, periodMode, selectedYear]);

  // Dynamic Analytical Summaries (Strengths, Next Targets, Group Captions, Conclusion)
  const analytics = useMemo(() => {
    if (!currentEval) return null;

    const aspectEntries = [
      {
        key: 'teknik',
        label: 'Teknik & Jurus Dasar',
        score: currentEval.teknikScore,
        prev: previousEval?.teknikScore ?? null,
        targetHint: 'Pertajam akurasi kuda-kuda, tangkisan, dan rangkaian jurus baku.'
      },
      {
        key: 'tanding',
        label: 'Aplikasi & Tanding',
        score: currentEval.tandingScore,
        prev: previousEval?.tandingScore ?? null,
        targetHint: 'Tingkatkan variasi serangan beruntun, antisipasi bantingan, dan taktik gelanggang.'
      },
      {
        key: 'fisik',
        label: 'Fisik, Kekuatan & Daya Tahan',
        score: currentEval.fisikScore,
        prev: previousEval?.fisikScore ?? null,
        targetHint: 'Tingkatkan ketahanan kardio, kelincahan footwork, dan power tendangan.'
      },
      {
        key: 'disiplin',
        label: 'Disiplin & Budi Pekerti',
        score: currentEval.disiplinScore,
        prev: previousEval?.disiplinScore ?? null,
        targetHint: 'Pertahankan ketepatan waktu latihan dan penghayatan Panca Prasetya PAMUR.'
      }
    ];

    const sortedDesc = [...aspectEntries].sort((a, b) => b.score - a.score);
    const strengths = sortedDesc.filter((x) => x.score >= 75);
    const finalStrengths = strengths.length > 0 ? strengths.slice(0, 3) : sortedDesc.slice(0, 2);

    const sortedAsc = [...aspectEntries].sort((a, b) => a.score - b.score);
    const targets = sortedAsc.filter((x) => x.score < 85).slice(0, 2);
    const finalTargets = targets.length > 0 ? targets : [sortedAsc[0]];

    const firstName = (student.name || 'Siswa').split(' ')[0];
    const pred = getScorePredicate(currentEval.averageScore);
    const overallDiff = previousEval
      ? Math.round((currentEval.averageScore - previousEval.averageScore) * 10) / 10
      : null;

    let conclusionText = '';
    if (overallDiff === null) {
      conclusionText = `${firstName} meraih rata-rata ${formatDecimalComma(currentEval.averageScore)} (${pred.label}) pada evaluasi periode ini. Terus jaga konsistensi latihan rutin.`;
    } else if (overallDiff >= 5) {
      conclusionText = `${firstName} berkembang pesat (+${formatDecimalComma(overallDiff)} poin) dibanding evaluasi sebelumnya. Pertahankan semangat dan disiplin latihannya!`;
    } else if (overallDiff > 0) {
      conclusionText = `${firstName} menunjukkan peningkatan positif (+${formatDecimalComma(overallDiff)} poin). Tingkatkan fokus pada materi target untuk capaian lebih optimal.`;
    } else if (overallDiff === 0) {
      conclusionText = `Performa ${firstName} terjaga stabil pada predikat ${pred.label}. Fokus pada penguatan detail teknik dan fisik pada sesi mendatang.`;
    } else {
      conclusionText = `Nilai rata-rata mengalami penyesuaian (${formatDecimalComma(overallDiff)} poin). Pelatih menganjurkan evaluasi ulang teknik dasar dan intensitas kehadiran latihan.`;
    }

    const buildSectionSummary = (items: Array<{ label: string; score: number; prev: number | null }>) => {
      if (!previousEval) {
        return 'Penilaian dasar periode awal untuk pemetaan kemampuan pesilat.';
      }
      const diffs = items.map((it) => ({
        label: it.label,
        d: it.prev !== null ? it.score - it.prev : 0
      }));
      const allUp = diffs.every((x) => x.d > 0);
      const anyUp = diffs.some((x) => x.d > 0);
      const flatOrDown = diffs.filter((x) => x.d <= 0).map((x) => x.label);

      if (allUp) return 'Semua aspek pada bagian ini meningkat dibanding evaluasi sebelumnya.';
      if (anyUp && flatOrDown.length > 0) {
        return `Sebagian aspek meningkat; ${flatOrDown.join(', ')} masih perlu penguatan.`;
      }
      if (diffs.every((x) => x.d === 0)) return 'Seluruh aspek pada bagian ini terjaga tetap stabil.';
      return 'Perlu latihan terarah pada bagian ini pada sesi latihan berikutnya.';
    };

    const teknikCaption = buildSectionSummary([aspectEntries[0], aspectEntries[1]]);
    const fisikCaption = buildSectionSummary([aspectEntries[2]]);
    const disiplinCaption = buildSectionSummary([aspectEntries[3]]);

    return {
      aspectEntries,
      finalStrengths,
      finalTargets,
      pred,
      conclusionText,
      teknikCaption,
      fisikCaption,
      disiplinCaption
    };
  }, [currentEval, previousEval, student.name]);

  if (!isOpen) return null;

  const branchObj = branches.find((b) => b.name === student.branch);
  const cityLabel = branchObj?.city || 'Gresik';

  const periodLabel = (() => {
    if (studentChronoEvals.length >= 2 && previousEval && currentEval) {
      const startLabel = formatMonthYear(previousEval.date);
      const endLabel = formatMonthYear(currentEval.date);
      return startLabel === endLabel ? `Periode ${endLabel}` : `Periode ${startLabel} – ${endLabel}`;
    }
    if (currentEval) {
      return `Periode ${formatMonthYear(currentEval.date)}`;
    }
    return periodMode === 'year' && selectedYear !== 'Semua'
      ? `Periode Tahun ${selectedYear}`
      : 'Semua Periode Latihan';
  })();

  const attendancePeriodLabel = (() => {
    if (studentChronoEvals.length >= 2) {
      return `${formatIndoDate(studentChronoEvals[0].date)} – ${formatIndoDate(
        studentChronoEvals[studentChronoEvals.length - 1].date
      )}`;
    }
    if (currentEval) return formatIndoDate(currentEval.date);
    return periodMode === 'year' && selectedYear !== 'Semua' ? `Tahun ${selectedYear}` : 'Keseluruhan';
  })();

  const handleDownloadPng = async () => {
    const node = reportSheetRef.current;
    if (!node) return;
    setIsExportingPng(true);
    setFeedback(null);

    try {
      const dataUrl = await toPng(node, {
        quality: 0.98,
        pixelRatio: 2.5,
        cacheBust: true,
        skipFonts: true,
        fontEmbedCSS: '',
        backgroundColor: '#ffffff'
      });

      const safeName = (student.name || 'Siswa')
        .replace(/[^a-zA-Z0-9\s]/g, '')
        .trim()
        .replace(/\s+/g, '_');
      const dateTag = currentEval?.date || new Date().toISOString().split('T')[0];

      const link = document.createElement('a');
      link.download = `Rapor_PAMUR_${safeName}_${dateTag}.png`;
      link.href = dataUrl;
      link.click();

      setFeedback({
        type: 'success',
        text: `Rapor ${student.name} berhasil diunduh sebagai gambar PNG.`
      });
    } catch (err) {
      console.info('PNG export fallback notice:', err);
      setFeedback({
        type: 'error',
        text: 'Unduh gambar PNG terhambat izin gambar eksternal. Gunakan tombol "Cetak / Simpan PDF" untuk hasil dokumen A4 sempurna.'
      });
    } finally {
      setIsExportingPng(false);
    }
  };

  const handlePrintPdf = () => {
    setFeedback(null);
    window.print();
  };

  const handleDownloadCsv = () => {
    if (studentChronoEvals.length === 0) return;
    const headers = [
      'Tanggal',
      'Nama Siswa',
      'PMR ID',
      'Ranting',
      'Sabuk',
      'Sesi Latihan',
      'Absensi',
      'Teknik',
      'Fisik',
      'Disiplin',
      'Tanding',
      'Rata-rata',
      'Penilai',
      'Catatan'
    ];
    const escapeCsv = (v: string | number | undefined) => {
      const s = String(v ?? '').replace(/"/g, '""');
      return `"${s}"`;
    };
    const rows = studentChronoEvals.map((ev) =>
      [
        ev.date,
        ev.studentName,
        ev.studentMemberId,
        ev.branch,
        ev.beltRank,
        ev.sessionTitle,
        ev.attendanceStatus,
        ev.teknikScore,
        ev.fisikScore,
        ev.disiplinScore,
        ev.tandingScore,
        ev.averageScore,
        `${ev.evaluatorName} (${ev.evaluatorRole === 'admin' ? 'Admin' : 'Pelatih'})`,
        ev.notes || ''
      ]
        .map(escapeCsv)
        .join(',')
    );

    const csvContent = '\uFEFF' + [headers.map(escapeCsv).join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeName = (student.name || 'Siswa')
      .replace(/[^a-zA-Z0-9\s]/g, '')
      .trim()
      .replace(/\s+/g, '_');
    link.href = url;
    link.download = `Rekap_Nilai_PAMUR_${safeName}.csv`;
    link.click();
    URL.revokeObjectURL(url);

    setFeedback({
      type: 'success',
      text: `Rekap CSV nilai ${student.name} (${studentChronoEvals.length} sesi) berhasil diunduh.`
    });
  };

  const initials = (student.name || 'P')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase())
    .join('');

  const renderReportDocument = (isPortalCopy = false) => {
    if (!currentEval || !analytics) {
      return (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <FileText className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-base font-bold text-slate-800">Belum Ada Data Penilaian untuk Rapor</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
            Rapor perkembangan siswa {student.name} belum dapat dibuat karena belum ada catatan penilaian yang diinput oleh Pelatih atau Admin pada periode yang dipilih.
          </p>
          {periodMode === 'year' && (
            <button
              type="button"
              onClick={() => setPeriodMode('all')}
              className="px-4 py-2 bg-red-700 text-white text-xs font-bold rounded-lg cursor-pointer hover:bg-red-800"
            >
              Tampilkan Semua Periode
            </button>
          )}
        </div>
      );
    }

    const teknikDelta = getDeltaInfo(previousEval?.teknikScore, currentEval.teknikScore);
    const tandingDelta = getDeltaInfo(previousEval?.tandingScore, currentEval.tandingScore);
    const fisikDelta = getDeltaInfo(previousEval?.fisikScore, currentEval.fisikScore);
    const disiplinDelta = getDeltaInfo(previousEval?.disiplinScore, currentEval.disiplinScore);
    const avgDelta = getDeltaInfo(previousEval?.averageScore, currentEval.averageScore);

    return (
      <div
        ref={isPortalCopy ? undefined : reportSheetRef}
        className={`bg-white text-slate-900 w-full mx-auto ${
          isPortalCopy ? '' : 'border border-slate-200 shadow-sm rounded-lg'
        }`}
        style={{
          maxWidth: '794px',
          padding: '28px 30px',
          fontFamily: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif"
        }}
      >
        {/* 1. Kop Surat / Letterhead */}
        <div className="relative flex items-center justify-between gap-4 pb-3 border-b-2 border-slate-900">
          <div className="w-14 h-14 shrink-0 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden">
            {appConfig.logoUrl && !logoFailed ? (
              <img
                src={appConfig.logoUrl}
                alt={appConfig.appName}
                referrerPolicy="no-referrer"
                onError={() => setLogoFailed(true)}
                className="w-12 h-12 object-contain"
              />
            ) : (
              <Shield className="w-7 h-7 text-red-700" />
            )}
          </div>

          <div className="flex-1 text-center">
            <h2
              className="text-base sm:text-lg font-extrabold tracking-wide text-slate-900 uppercase"
              style={{ fontFamily: "'Cinzel', Georgia, serif" }}
            >
              {appConfig.appName || 'PERGURUAN PENCAK SILAT PAMUR'}
            </h2>
            <p className="text-[11px] font-semibold text-red-700">
              {appConfig.orgSubtitle || 'Angkatan Muda Rasio Indonesia'} &middot; {student.branch}
            </p>
            <p className="text-[10.5px] text-slate-500 mt-0.5">
              {branchObj?.address || appConfig.secretariatAddress || 'Sekretariat Cabang Gresik, Jawa Timur'}
            </p>
          </div>

          <div className="w-14 shrink-0 hidden sm:block text-right">
            <div className="text-[9px] font-mono uppercase tracking-wider text-slate-400">PMR DOC</div>
            <div className="text-[10px] font-mono font-bold text-slate-700">{student.memberId || '-'}</div>
          </div>
        </div>
        <div className="border-b border-slate-300 mt-0.5 mb-4" />

        {/* Document Title */}
        <div className="text-center mb-5">
          <h1 className="text-sm sm:text-base font-extrabold tracking-wider text-slate-900 uppercase font-sans">
            RAPOR PERKEMBANGAN PESILAT
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">{periodLabel}</p>
        </div>

        {/* 2. Student & Coach Info Grid */}
        <div className="flex flex-col sm:flex-row items-start gap-4 mb-5">
          {/* Student Avatar */}
          <div className="w-16 h-16 sm:w-[70px] sm:h-[70px] rounded-xl border border-slate-200 bg-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
            {student.avatar && !avatarFailed ? (
              <img
                src={student.avatar}
                alt={student.name}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-lg font-extrabold text-red-700">{initials}</span>
            )}
          </div>

          {/* Info Grid (2 Columns) */}
          <div className="flex-1 w-full grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-xs">
            <div className="space-y-1">
              <div className="grid grid-cols-[120px_10px_1fr] items-baseline">
                <span className="text-slate-500">Nama siswa</span>
                <span className="text-slate-400">:</span>
                <span className="font-bold text-slate-900">{student.name}</span>
              </div>
              <div className="grid grid-cols-[120px_10px_1fr] items-baseline">
                <span className="text-slate-500">Ranting / Cabang</span>
                <span className="text-slate-400">:</span>
                <span className="font-semibold text-slate-800">{student.branch}</span>
              </div>
              <div className="grid grid-cols-[120px_10px_1fr] items-baseline">
                <span className="text-slate-500">Tingkat sabuk</span>
                <span className="text-slate-400">:</span>
                <span className="font-semibold text-red-700">Sabuk {student.beltRank}</span>
              </div>
            </div>

            <div className="space-y-1">
              <div className="grid grid-cols-[125px_10px_1fr] items-baseline">
                <span className="text-slate-500">Pelatih / Penilai</span>
                <span className="text-slate-400">:</span>
                <span className="font-bold text-slate-900">{currentEval.evaluatorName}</span>
              </div>
              <div className="grid grid-cols-[125px_10px_1fr] items-baseline">
                <span className="text-slate-500">Evaluasi sebelumnya</span>
                <span className="text-slate-400">:</span>
                <span className="font-medium text-slate-800">
                  {previousEval ? formatIndoDate(previousEval.date) : '—'}
                </span>
              </div>
              <div className="grid grid-cols-[125px_10px_1fr] items-baseline">
                <span className="text-slate-500">Evaluasi sekarang</span>
                <span className="text-slate-400">:</span>
                <span className="font-semibold text-slate-900">{formatIndoDate(currentEval.date)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* 3. Summary Score + Conclusion Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-[155px_1fr] border border-slate-200 rounded-lg overflow-hidden mb-5">
          <div className="bg-slate-50/80 p-3.5 flex flex-col items-center justify-center border-b sm:border-b-0 sm:border-r border-slate-200 text-center">
            <div className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 leading-none">
              {formatDecimalComma(currentEval.averageScore)}
            </div>
            <div className="text-[11px] font-semibold text-slate-600 mt-1.5">
              Rata-rata &middot;{' '}
              <span className={analytics.pred.colorClass}>{analytics.pred.label}</span>
            </div>
          </div>

          <div className="p-3.5 bg-white flex flex-col justify-center space-y-2">
            <p className="text-xs text-slate-800 leading-relaxed">
              <strong className="font-bold text-slate-900">Kesimpulan.</strong> {analytics.conclusionText}
            </p>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
              <span>Perjalanan nilai rata-rata:</span>
              {journeyEvals.map((ev, index) => {
                const isLast = index === journeyEvals.length - 1;
                return (
                  <React.Fragment key={ev.id}>
                    <span
                      className={`px-2 py-0.5 rounded font-mono tabular-nums font-semibold border ${
                        isLast
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      {formatShortMonthYear(ev.date)} {formatDecimalComma(ev.averageScore)}
                    </span>
                    {!isLast && <span className="text-slate-400 font-bold">&rarr;</span>}
                  </React.Fragment>
                );
              })}
            </div>
          </div>
        </div>

        {/* 4. Hasil Penilaian Table */}
        <div className="mb-5">
          <h3 className="text-xs font-extrabold text-slate-900 mb-2 font-sans">Hasil Penilaian</h3>
          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-900 text-white">
                  <th className="py-2 px-3 w-10 font-semibold">No</th>
                  <th className="py-2 px-3 font-semibold">Aspek</th>
                  <th className="py-2 px-3 text-center font-semibold w-24">Sebelumnya</th>
                  <th className="py-2 px-3 text-center font-semibold w-24">Sekarang</th>
                  <th className="py-2 px-3 text-center font-semibold w-28">Perubahan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {/* Group 1: Teknik */}
                <tr className="bg-slate-100/90">
                  <td colSpan={5} className="py-1.5 px-3 font-bold text-slate-800 text-[11.5px]">
                    Teknik &amp; Jurus Pencak Silat
                  </td>
                </tr>
                <tr>
                  <td className="py-2 px-3 font-mono tabular-nums text-slate-500">1</td>
                  <td className="py-2 px-3 text-slate-800 font-medium">Teknik &amp; Jurus Dasar</td>
                  <td className="py-2 px-3 text-center font-mono tabular-nums text-slate-500">
                    {previousEval ? previousEval.teknikScore : '—'}
                  </td>
                  <td className="py-2 px-3 text-center font-mono tabular-nums font-bold text-slate-900">
                    {currentEval.teknikScore}
                  </td>
                  <td className="py-2 px-3 text-center">
                    <span
                      className={`inline-block px-2 py-0.5 rounded text-[10.5px] font-bold border font-mono tabular-nums ${teknikDelta.badgeClass}`}
                    >
                      {teknikDelta.text}
                    </span>
                  </td>
                </tr>
                <tr>
                  <td className="py-2 px-3 font-mono tabular-nums text-slate-500">2</td>
                  <td className="py-2 px-3 text-slate-800 font-medium">Aplikasi &amp; Tanding</td>
                  <td className="py-2 px-3 text-center font-mono tabular-nums text-slate-500">
                    {previousEval ? previousEval.tandingScore : '—'}
                  </td>
                  <td className="py-2 px-3 text-center font-mono tabular-nums font-bold text-slate-900">
                    {currentEval.tandingScore}
                  </td>
                  <td className="py-2 px-3 text-center">
                    <span
                      className={`inline-block px-2 py-0.5 rounded text-[10.5px] font-bold border font-mono tabular-nums ${tandingDelta.badgeClass}`}
                    >
                      {tandingDelta.text}
                    </span>
                  </td>
                </tr>
                <tr className="bg-slate-50/70">
                  <td colSpan={5} className="py-1.5 px-3 text-[11px] text-slate-600 italic">
                    {analytics.teknikCaption}
                  </td>
                </tr>

                {/* Group 2: Fisik */}
                <tr className="bg-slate-100/90">
                  <td colSpan={5} className="py-1.5 px-3 font-bold text-slate-800 text-[11.5px]">
                    Fisik &amp; Stamina
                  </td>
                </tr>
                <tr>
                  <td className="py-2 px-3 font-mono tabular-nums text-slate-500">3</td>
                  <td className="py-2 px-3 text-slate-800 font-medium">Fisik, Kekuatan &amp; Daya Tahan</td>
                  <td className="py-2 px-3 text-center font-mono tabular-nums text-slate-500">
                    {previousEval ? previousEval.fisikScore : '—'}
                  </td>
                  <td className="py-2 px-3 text-center font-mono tabular-nums font-bold text-slate-900">
                    {currentEval.fisikScore}
                  </td>
                  <td className="py-2 px-3 text-center">
                    <span
                      className={`inline-block px-2 py-0.5 rounded text-[10.5px] font-bold border font-mono tabular-nums ${fisikDelta.badgeClass}`}
                    >
                      {fisikDelta.text}
                    </span>
                  </td>
                </tr>
                <tr className="bg-slate-50/70">
                  <td colSpan={5} className="py-1.5 px-3 text-[11px] text-slate-600 italic">
                    {analytics.fisikCaption}
                  </td>
                </tr>

                {/* Group 3: Penilaian Pelatih & Karakter */}
                <tr className="bg-slate-100/90">
                  <td colSpan={5} className="py-1.5 px-3 font-bold text-slate-800 text-[11.5px]">
                    Penilaian Pelatih &amp; Budi Pekerti
                  </td>
                </tr>
                <tr>
                  <td className="py-2 px-3 font-mono tabular-nums text-slate-500">4</td>
                  <td className="py-2 px-3 text-slate-800 font-medium">Disiplin, Sikap &amp; Adab Pesilat</td>
                  <td className="py-2 px-3 text-center font-mono tabular-nums text-slate-500">
                    {previousEval ? previousEval.disiplinScore : '—'}
                  </td>
                  <td className="py-2 px-3 text-center font-mono tabular-nums font-bold text-slate-900">
                    {currentEval.disiplinScore}
                  </td>
                  <td className="py-2 px-3 text-center">
                    <span
                      className={`inline-block px-2 py-0.5 rounded text-[10.5px] font-bold border font-mono tabular-nums ${disiplinDelta.badgeClass}`}
                    >
                      {disiplinDelta.text}
                    </span>
                  </td>
                </tr>
                <tr className="bg-red-50/35">
                  <td className="py-2 px-3 font-mono tabular-nums text-slate-500">5</td>
                  <td className="py-2 px-3 text-slate-900 font-bold">Nilai Rata-rata Keseluruhan</td>
                  <td className="py-2 px-3 text-center font-mono tabular-nums text-slate-600">
                    {previousEval ? formatDecimalComma(previousEval.averageScore) : '—'}
                  </td>
                  <td className="py-2 px-3 text-center font-mono tabular-nums font-extrabold text-red-700">
                    {formatDecimalComma(currentEval.averageScore)}
                  </td>
                  <td className="py-2 px-3 text-center">
                    <span
                      className={`inline-block px-2 py-0.5 rounded text-[10.5px] font-bold border font-mono tabular-nums ${avgDelta.badgeClass}`}
                    >
                      {avgDelta.text}
                    </span>
                  </td>
                </tr>
                <tr className="bg-slate-50/70">
                  <td colSpan={5} className="py-1.5 px-3 text-[11px] text-slate-600 italic">
                    {analytics.disiplinCaption}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-[10.5px] text-slate-500 mt-1.5">
            Skala Nilai 0–100 &middot; Predikat: 85–100 Sangat Baik &middot; 70–84 Baik &middot; 55–69 Cukup &middot; 0–54 Perlu Pembinaan
          </p>
        </div>

        {/* 5. Bottom Analytical Grid: Kekuatan + Target Periode Berikutnya */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          <div className="border border-slate-200 rounded-lg p-3.5 bg-white">
            <h4 className="text-xs font-extrabold text-slate-900 mb-2">Kekuatan</h4>
            <ul className="space-y-1 text-xs text-slate-700">
              {analytics.finalStrengths.map((item) => (
                <li key={item.key} className="flex items-center justify-between gap-2">
                  <span>&bull; {item.label}</span>
                  <span className="font-mono tabular-nums font-bold text-emerald-700">{item.score}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="border border-slate-200 rounded-lg p-3.5 bg-white">
            <h4 className="text-xs font-extrabold text-slate-900 mb-2">Target periode berikutnya</h4>
            <ol className="space-y-1 text-xs text-slate-700">
              {analytics.finalTargets.map((item, idx) => (
                <li key={item.key} className="leading-relaxed">
                  <span className="font-semibold text-slate-900">
                    {idx + 1}. {item.label}:
                  </span>{' '}
                  {item.targetHint}
                </li>
              ))}
            </ol>
          </div>
        </div>

        {/* 6. Kehadiran Latihan + Catatan Pelatih */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
          <div>
            <div className="flex items-baseline justify-between gap-2 mb-1.5">
              <h4 className="text-xs font-extrabold text-slate-900">Kehadiran latihan</h4>
              <span className="text-[10.5px] text-slate-500 truncate">{attendancePeriodLabel}</span>
            </div>
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-center border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-600 border-b border-slate-200">
                    <th className="py-1.5 px-2 font-semibold text-[11px]">Hadir</th>
                    <th className="py-1.5 px-2 font-semibold text-[11px]">Izin</th>
                    <th className="py-1.5 px-2 font-semibold text-[11px]">Alpha</th>
                    <th className="py-1.5 px-2 font-semibold text-[11px]">Persentase</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="bg-white font-mono tabular-nums font-bold text-slate-900">
                    <td className="py-2 px-2 border-r border-slate-100">
                      {attendanceStats.hadir} dari {attendanceStats.total}
                    </td>
                    <td className="py-2 px-2 border-r border-slate-100">{attendanceStats.izin} kali</td>
                    <td className="py-2 px-2 border-r border-slate-100">{attendanceStats.alpha} kali</td>
                    <td className="py-2 px-2 text-emerald-700">{attendanceStats.pct}%</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="border border-slate-200 rounded-lg p-3.5 bg-white">
            <h4 className="text-xs font-extrabold text-slate-900 mb-1.5">Catatan pelatih</h4>
            <p className="text-xs text-slate-700 leading-relaxed">
              {currentEval.notes && currentEval.notes.trim().length > 0
                ? currentEval.notes
                : `Pesilat mengikuti sesi "${currentEval.sessionTitle}" dengan baik. Pertahankan ketekunan berlatih dan tetap jaga adab serta fisik di setiap pertemuan.`}
            </p>
          </div>
        </div>

        {/* 7. Signature Block */}
        <div className="grid grid-cols-2 gap-6 pt-3 text-xs text-slate-700">
          <div className="text-center flex flex-col justify-between min-h-[82px]">
            <div>
              <p>Mengetahui,</p>
              <p className="font-medium text-slate-800">Orang Tua / Wali</p>
            </div>
            <div className="mx-auto w-44 border-b border-slate-400 pt-8" />
          </div>

          <div className="text-center flex flex-col justify-between min-h-[82px]">
            <div>
              <p>
                {cityLabel}, {formatIndoDate(currentEval.date)}
              </p>
              <p className="font-medium text-slate-800">
                {currentEval.evaluatorRole === 'admin' ? 'Admin / Dewan Guru' : 'Pelatih PAMUR'}
              </p>
            </div>
            <div className="pt-6">
              <div className="mx-auto w-44 border-b border-slate-400 mb-1" />
              <p className="font-bold text-slate-900">{currentEval.evaluatorName}</p>
            </div>
          </div>
        </div>

        {/* Quiet Footer */}
        <div className="mt-5 pt-2.5 border-t border-slate-100 text-center text-[10px] text-slate-400">
          Dokumen Evaluasi Resmi Keanggotaan &middot; {appConfig.appName || 'Perguruan Pencak Silat PAMUR'}
        </div>
      </div>
    );
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/75 backdrop-blur-xs overflow-y-auto print:hidden">
        <div className="bg-slate-100 rounded-2xl w-full max-w-4xl max-h-[95vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden my-auto">
          {/* Modal Toolbar */}
          <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 font-serif flex items-center gap-2">
                <FileText className="w-4 h-4 text-red-700" />
                <span>Rapor Penilaian &amp; Perkembangan Siswa</span>
              </h3>
              <p className="text-[11px] text-slate-500">
                Pratinjau dokumen rapor resmi milik <strong>{student.name}</strong> ({student.memberId})
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                id="rapor-download-png-btn"
                type="button"
                onClick={handleDownloadPng}
                disabled={isExportingPng || !currentEval}
                className="px-3.5 py-2 bg-red-700 hover:bg-red-800 text-white font-bold rounded-lg text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                {isExportingPng ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>{isExportingPng ? 'Menyiapkan...' : 'Unduh Rapor (PNG)'}</span>
              </button>

              <button
                id="rapor-print-pdf-btn"
                type="button"
                onClick={handlePrintPdf}
                disabled={!currentEval}
                className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-lg text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Cetak / Simpan PDF</span>
              </button>

              <button
                id="rapor-download-csv-btn"
                type="button"
                onClick={handleDownloadCsv}
                disabled={studentChronoEvals.length === 0}
                className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded-lg text-xs border border-slate-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                title="Unduh rekap semua nilai dalam format CSV / Excel"
              >
                <Download className="w-3.5 h-3.5 text-slate-600" />
                <span>CSV</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                aria-label="Tutup jendela rapor"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Filter Strip inside Modal */}
          <div className="bg-slate-50 border-b border-slate-200 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
            <div className="flex flex-wrap items-center gap-2">
              {isAdminOrCoach && studentOptions.length > 0 && onSelectStudentId && (
                <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2.5 py-1">
                  <Users className="w-3.5 h-3.5 text-slate-400" />
                  <select
                    value={student.id}
                    onChange={(e) => onSelectStudentId(e.target.value)}
                    aria-label="Pilih siswa untuk rapor"
                    className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none cursor-pointer max-w-[180px]"
                  >
                    {studentOptions.map((stu) => (
                      <option key={stu.id} value={stu.id}>
                        {stu.name} (Sabuk {stu.beltRank})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {selectedYear !== 'Semua' && (
                <div className="inline-flex items-center p-0.5 bg-slate-200/70 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setPeriodMode('year')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                      periodMode === 'year' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                    }`}
                  >
                    Tahun {selectedYear}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPeriodMode('all')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                      periodMode === 'all' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                    }`}
                  >
                    Semua Periode
                  </button>
                </div>
              )}

              {studentChronoEvals.length > 1 && (
                <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2.5 py-1">
                  <span className="text-[11px] text-slate-500">Evaluasi Sekarang:</span>
                  <select
                    value={currentEval?.id || ''}
                    onChange={(e) => setSelectedEvalId(e.target.value)}
                    aria-label="Pilih tanggal evaluasi rapor"
                    className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none cursor-pointer max-w-[230px]"
                  >
                    {[...studentChronoEvals].reverse().map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.date} &middot; {ev.sessionTitle}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <span className="text-[11px] text-slate-500 font-mono">
              {studentChronoEvals.length} catatan evaluasi tercatat
            </span>
          </div>

          {/* Feedback Message */}
          {feedback && (
            <div
              className={`mx-4 sm:mx-6 mt-3 p-3 rounded-xl text-xs flex items-center gap-2 border shrink-0 ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Scrollable Report Preview Canvas */}
          <div className="p-3 sm:p-6 overflow-y-auto flex-1">{renderReportDocument(false)}</div>
        </div>
      </div>

      {/* Dedicated A4 Print Portal (isolated from app chrome during window.print) */}
      {portalElement &&
        createPortal(
          <div className="w-full bg-white">{renderReportDocument(true)}</div>,
          portalElement
        )}
    </>
  );
};
