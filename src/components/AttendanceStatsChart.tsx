import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import {
  AppConfig,
  AttendanceRecordStatus,
  BranchInfo,
  RegistrationStatus,
  StudentEvaluation,
  TrainingRegistration,
  TrainingSchedule,
  User
} from '../types';
import {
  BarChart3,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileText,
  Filter,
  Lock,
  Plus,
  ShieldCheck,
  Trash2,
  TrendingUp,
  UserCheck,
  Users
} from 'lucide-react';
import { StudentReportModal } from './StudentReportModal';

interface AttendanceStatsChartProps {
  currentUser: User;
  isAdminOrCoach: boolean;
  users: User[];
  registrations: TrainingRegistration[];
  schedules: TrainingSchedule[];
  branches: BranchInfo[];
  studentEvaluations: StudentEvaluation[];
  appConfig?: AppConfig;
  onSaveEvaluation: (
    data: Omit<StudentEvaluation, 'id' | 'averageScore' | 'createdAtTimestamp'> & { id?: string }
  ) => Promise<{ success: boolean; message: string; evaluation?: StudentEvaluation }>;
  onDeleteEvaluation: (id: string) => Promise<{ success: boolean; message: string }>;
  onUpdateRegistrationStatus: (
    registrationId: string,
    status: RegistrationStatus
  ) => Promise<{ success: boolean; message: string }>;
  onNavigateToSchedules?: () => void;
}

interface MonthlyAttendancePoint {
  monthIndex: number;
  monthShort: string;
  monthFull: string;
  hadir: number;
  izinOrConfirmed: number;
  alphaOrCancelled: number;
  totalRecords: number;
  avgScore: number | null;
  teknikAvg: number | null;
  fisikAvg: number | null;
  disiplinAvg: number | null;
  tandingAvg: number | null;
  evalCount: number;
}

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const MONTHS_FULL = [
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

function extractYearMonth(dateStr?: string): { year: string; monthIndex: number } | null {
  if (!dateStr) return null;
  const isoMatch = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const year = isoMatch[1];
    const monthIndex = parseInt(isoMatch[2], 10) - 1;
    if (monthIndex >= 0 && monthIndex <= 11) {
      return { year, monthIndex };
    }
  }
  const parsed = new Date(dateStr);
  if (!Number.isNaN(parsed.getTime())) {
    return {
      year: String(parsed.getFullYear()),
      monthIndex: parsed.getMonth()
    };
  }
  return null;
}

function getScorePredicate(score: number): { label: string; badgeClass: string } {
  if (score >= 85) return { label: 'Sangat Baik', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
  if (score >= 70) return { label: 'Baik', badgeClass: 'bg-blue-50 text-blue-700 border-blue-200' };
  if (score >= 55) return { label: 'Cukup', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200' };
  return { label: 'Perlu Pembinaan', badgeClass: 'bg-red-50 text-red-700 border-red-200' };
}

export const AttendanceStatsChart: React.FC<AttendanceStatsChartProps> = ({
  currentUser,
  isAdminOrCoach,
  users,
  registrations,
  schedules,
  branches,
  studentEvaluations,
  appConfig,
  onSaveEvaluation,
  onDeleteEvaluation,
  onUpdateRegistrationStatus,
  onNavigateToSchedules
}) => {
  // List of students (anggota) for coach/admin selection
  const studentList = useMemo(() => {
    return users
      .filter((u) => u.role === 'anggota' || !isAdminOrCoach)
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [users, isAdminOrCoach]);

  // Filter states: Regular members are locked to their own studentId
  const [selectedStudentId, setSelectedStudentId] = useState<string>(() =>
    isAdminOrCoach ? 'Semua' : currentUser.id
  );
  const [selectedBranch, setSelectedBranch] = useState<string>('Semua');

  useEffect(() => {
    if (!isAdminOrCoach) {
      setSelectedStudentId(currentUser.id);
    }
  }, [isAdminOrCoach, currentUser.id]);

  // Available years
  const availableYears = useMemo(() => {
    const yearSet = new Set<string>();
    yearSet.add(String(new Date().getFullYear()));
    studentEvaluations.forEach((e) => {
      const ym = extractYearMonth(e.date);
      if (ym) yearSet.add(ym.year);
    });
    registrations.forEach((r) => {
      const ym = extractYearMonth(r.scheduleDate) || extractYearMonth(r.registeredAt);
      if (ym) yearSet.add(ym.year);
    });
    schedules.forEach((s) => {
      const ym = extractYearMonth(s.date);
      if (ym) yearSet.add(ym.year);
    });
    return Array.from(yearSet).sort((a, b) => b.localeCompare(a));
  }, [studentEvaluations, registrations, schedules]);

  const [selectedYear, setSelectedYear] = useState<string>(() => String(new Date().getFullYear()));

  // Coach / Admin Evaluation Input Form State
  const [showEvalForm, setShowEvalForm] = useState<boolean>(false);
  const [formStudentId, setFormStudentId] = useState<string>(() => studentList[0]?.id || '');
  const [formDate, setFormDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [formSessionTitle, setFormSessionTitle] = useState<string>(
    () => schedules[0]?.title || 'Latihan Reguler Teknik Dasar & Fisik Rasio'
  );
  const [formAttendance, setFormAttendance] = useState<AttendanceRecordStatus>('Hadir');
  const [formTeknik, setFormTeknik] = useState<number>(80);
  const [formFisik, setFormFisik] = useState<number>(80);
  const [formDisiplin, setFormDisiplin] = useState<number>(85);
  const [formTanding, setFormTanding] = useState<number>(78);
  const [formNotes, setFormNotes] = useState<string>('');
  const [isSubmittingEval, setIsSubmittingEval] = useState<boolean>(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Student Progress Report Modal State
  const [isReportModalOpen, setIsReportModalOpen] = useState<boolean>(false);
  const [reportStudentId, setReportStudentId] = useState<string>(currentUser.id);
  const [reportInitialEvalId, setReportInitialEvalId] = useState<string | null>(null);

  const openReportModal = (targetStudentId?: string, evalId: string | null = null) => {
    if (!isAdminOrCoach) {
      setReportStudentId(currentUser.id);
    } else if (targetStudentId && targetStudentId !== 'Semua') {
      setReportStudentId(targetStudentId);
    } else if (effectiveStudentId !== 'Semua') {
      setReportStudentId(effectiveStudentId);
    } else {
      const firstEvaluatedStudentId = studentEvaluations[0]?.studentId || studentList[0]?.id || currentUser.id;
      setReportStudentId(firstEvaluatedStudentId);
    }
    setReportInitialEvalId(evalId);
    setIsReportModalOpen(true);
  };

  const reportTargetStudent = useMemo(() => {
    if (!isAdminOrCoach) return currentUser;
    return users.find((u) => u.id === reportStudentId) || studentList[0] || currentUser;
  }, [isAdminOrCoach, currentUser, users, reportStudentId, studentList]);

  useEffect(() => {
    if (!formStudentId && studentList.length > 0) {
      setFormStudentId(studentList[0].id);
    }
  }, [formStudentId, studentList]);

  // Determine effective student scope (strictly enforce currentUser.id for students)
  const effectiveStudentId = isAdminOrCoach ? selectedStudentId : currentUser.id;

  // Filtered Evaluations & Registrations
  const scopedEvaluations = useMemo(() => {
    return studentEvaluations.filter((ev) => {
      if (effectiveStudentId !== 'Semua' && ev.studentId !== effectiveStudentId) return false;
      if (isAdminOrCoach && selectedBranch !== 'Semua' && ev.branch !== selectedBranch) return false;
      const ym = extractYearMonth(ev.date);
      if (selectedYear !== 'Semua' && ym && ym.year !== selectedYear) return false;
      return true;
    });
  }, [studentEvaluations, effectiveStudentId, isAdminOrCoach, selectedBranch, selectedYear]);

  const scopedRegistrations = useMemo(() => {
    return registrations.filter((reg) => {
      if (effectiveStudentId !== 'Semua' && reg.userId !== effectiveStudentId) return false;
      if (isAdminOrCoach && selectedBranch !== 'Semua' && reg.branch !== selectedBranch) return false;
      const ym = extractYearMonth(reg.scheduleDate) || extractYearMonth(reg.registeredAt);
      if (selectedYear !== 'Semua' && ym && ym.year !== selectedYear) return false;
      return true;
    });
  }, [registrations, effectiveStudentId, isAdminOrCoach, selectedBranch, selectedYear]);

  // Aggregate Monthly Attendance & Monthly Average Progress Scores (Jan-Des)
  const monthlyData: MonthlyAttendancePoint[] = useMemo(() => {
    const rows: Array<{
      hadir: number;
      izinOrConfirmed: number;
      alphaOrCancelled: number;
      avgSum: number;
      teknikSum: number;
      fisikSum: number;
      disiplinSum: number;
      tandingSum: number;
      evalCount: number;
    }> = MONTHS_SHORT.map(() => ({
      hadir: 0,
      izinOrConfirmed: 0,
      alphaOrCancelled: 0,
      avgSum: 0,
      teknikSum: 0,
      fisikSum: 0,
      disiplinSum: 0,
      tandingSum: 0,
      evalCount: 0
    }));

    scopedEvaluations.forEach((ev) => {
      const ym = extractYearMonth(ev.date);
      if (!ym) return;
      const bucket = rows[ym.monthIndex];
      if (!bucket) return;

      if (ev.attendanceStatus === 'Hadir') bucket.hadir += 1;
      else if (ev.attendanceStatus === 'Izin') bucket.izinOrConfirmed += 1;
      else bucket.alphaOrCancelled += 1;

      bucket.avgSum += ev.averageScore || 0;
      bucket.teknikSum += ev.teknikScore || 0;
      bucket.fisikSum += ev.fisikScore || 0;
      bucket.disiplinSum += ev.disiplinScore || 0;
      bucket.tandingSum += ev.tandingScore || 0;
      bucket.evalCount += 1;
    });

    scopedRegistrations.forEach((reg) => {
      const ym = extractYearMonth(reg.scheduleDate) || extractYearMonth(reg.registeredAt);
      if (!ym) return;
      const bucket = rows[ym.monthIndex];
      if (!bucket) return;

      if (reg.status === 'Hadir') bucket.hadir += 1;
      else if (reg.status === 'Terkonfirmasi') bucket.izinOrConfirmed += 1;
      else bucket.alphaOrCancelled += 1;
    });

    return MONTHS_SHORT.map((m, idx) => {
      const b = rows[idx];
      const totalRecords = b.hadir + b.izinOrConfirmed + b.alphaOrCancelled;
      return {
        monthIndex: idx,
        monthShort: m,
        monthFull: MONTHS_FULL[idx],
        hadir: b.hadir,
        izinOrConfirmed: b.izinOrConfirmed,
        alphaOrCancelled: b.alphaOrCancelled,
        totalRecords,
        avgScore: b.evalCount > 0 ? Math.round((b.avgSum / b.evalCount) * 10) / 10 : null,
        teknikAvg: b.evalCount > 0 ? Math.round((b.teknikSum / b.evalCount) * 10) / 10 : null,
        fisikAvg: b.evalCount > 0 ? Math.round((b.fisikSum / b.evalCount) * 10) / 10 : null,
        disiplinAvg: b.evalCount > 0 ? Math.round((b.disiplinSum / b.evalCount) * 10) / 10 : null,
        tandingAvg: b.evalCount > 0 ? Math.round((b.tandingSum / b.evalCount) * 10) / 10 : null,
        evalCount: b.evalCount
      };
    });
  }, [scopedEvaluations, scopedRegistrations]);

  // Summary KPIs
  const summary = useMemo(() => {
    const totalHadir = monthlyData.reduce((acc, d) => acc + d.hadir, 0);
    const totalAll = monthlyData.reduce((acc, d) => acc + d.totalRecords, 0);
    const attendanceRate = totalAll > 0 ? Math.round((totalHadir / totalAll) * 100) : 0;

    const totalEvals = scopedEvaluations.length;
    const overallAvgScore =
      totalEvals > 0
        ? Math.round((scopedEvaluations.reduce((acc, e) => acc + e.averageScore, 0) / totalEvals) * 10) / 10
        : 0;

    const latestEval = scopedEvaluations[0] || null;
    const earliestEval = scopedEvaluations.length > 1 ? scopedEvaluations[scopedEvaluations.length - 1] : null;
    const deltaScore =
      latestEval && earliestEval
        ? Math.round((latestEval.averageScore - earliestEval.averageScore) * 10) / 10
        : null;

    return {
      totalHadir,
      totalAll,
      attendanceRate,
      totalEvals,
      overallAvgScore,
      latestEval,
      deltaScore
    };
  }, [monthlyData, scopedEvaluations]);

  // Responsive Container Width
  const attendanceContainerRef = useRef<HTMLDivElement>(null);
  const attendanceSvgRef = useRef<SVGSVGElement>(null);
  const progressContainerRef = useRef<HTMLDivElement>(null);
  const progressSvgRef = useRef<SVGSVGElement>(null);

  const [attendanceWidth, setAttendanceWidth] = useState<number>(620);
  const [progressWidth, setProgressWidth] = useState<number>(620);
  const [hoveredAttendance, setHoveredAttendance] = useState<MonthlyAttendancePoint | null>(null);
  const [attTooltipPos, setAttTooltipPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [hoveredProgress, setHoveredProgress] = useState<MonthlyAttendancePoint | null>(null);
  const [progTooltipPos, setProgTooltipPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    const observers: ResizeObserver[] = [];

    if (attendanceContainerRef.current) {
      const el = attendanceContainerRef.current;
      const update = () => {
        if (el.clientWidth > 0) setAttendanceWidth(el.clientWidth);
      };
      update();
      const ro = new ResizeObserver(update);
      ro.observe(el);
      observers.push(ro);
    }

    if (progressContainerRef.current) {
      const el = progressContainerRef.current;
      const update = () => {
        if (el.clientWidth > 0) setProgressWidth(el.clientWidth);
      };
      update();
      const ro = new ResizeObserver(update);
      ro.observe(el);
      observers.push(ro);
    }

    return () => observers.forEach((o) => o.disconnect());
  }, []);

  // Chart 1: D3 Monthly Attendance Trend
  useEffect(() => {
    const svgEl = attendanceSvgRef.current;
    if (!svgEl) return;

    const width = Math.max(300, attendanceWidth);
    const height = 255;
    const margin = { top: 20, right: 18, bottom: 32, left: 38 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();
    svg.attr('viewBox', `0 0 ${width} ${height}`).attr('width', width).attr('height', height);

    const defs = svg.append('defs');
    const grad = defs
      .append('linearGradient')
      .attr('id', 'pamur-att-area')
      .attr('x1', '0%')
      .attr('y1', '0%')
      .attr('x2', '0%')
      .attr('y2', '100%');
    grad.append('stop').attr('offset', '0%').attr('stop-color', '#16a34a').attr('stop-opacity', 0.24);
    grad.append('stop').attr('offset', '100%').attr('stop-color', '#16a34a').attr('stop-opacity', 0.01);

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const x = d3
      .scalePoint<string>()
      .domain(monthlyData.map((d) => d.monthShort))
      .range([0, innerWidth])
      .padding(0.35);

    const maxY = d3.max(monthlyData, (d) => Math.max(d.totalRecords, d.hadir, 4)) || 4;
    const y = d3.scaleLinear().domain([0, Math.ceil(maxY * 1.2)]).nice(4).range([innerHeight, 0]);

    // Gridlines
    g.append('g')
      .selectAll('line')
      .data(y.ticks(4))
      .enter()
      .append('line')
      .attr('x1', 0)
      .attr('x2', innerWidth)
      .attr('y1', (d) => y(d))
      .attr('y2', (d) => y(d))
      .attr('stroke', '#e2e8f0')
      .attr('stroke-dasharray', '3,3');

    const yAxisG = g.append('g').call(
      d3
        .axisLeft(y)
        .ticks(4)
        .tickFormat((d) => `${Math.round(Number(d))}`)
        .tickSize(0)
        .tickPadding(8)
    );
    yAxisG.select('.domain').remove();
    yAxisG.selectAll('text').attr('fill', '#64748b').attr('font-size', '10px').style('font-family', 'ui-monospace, monospace');

    const xAxisG = g
      .append('g')
      .attr('transform', `translate(0,${innerHeight})`)
      .call(d3.axisBottom(x).tickSize(0).tickPadding(10));
    xAxisG.select('.domain').attr('stroke', '#cbd5e1');
    xAxisG.selectAll('text').attr('fill', '#475569').attr('font-size', '10px').attr('font-weight', '600');

    const crosshair = g
      .append('line')
      .attr('y1', 0)
      .attr('y2', innerHeight)
      .attr('stroke', '#94a3b8')
      .attr('stroke-width', 1)
      .attr('stroke-dasharray', '3,3')
      .style('opacity', 0);

    // Area for Hadir
    const areaHadir = d3
      .area<MonthlyAttendancePoint>()
      .x((d) => x(d.monthShort) ?? 0)
      .y0(innerHeight)
      .y1((d) => y(d.hadir))
      .curve(d3.curveMonotoneX);

    g.append('path').datum(monthlyData).attr('fill', 'url(#pamur-att-area)').attr('d', areaHadir);

    // Line: Total Sesi/Tiket
    const lineTotal = d3
      .line<MonthlyAttendancePoint>()
      .x((d) => x(d.monthShort) ?? 0)
      .y((d) => y(d.totalRecords))
      .curve(d3.curveMonotoneX);
    g.append('path')
      .datum(monthlyData)
      .attr('fill', 'none')
      .attr('stroke', '#94a3b8')
      .attr('stroke-width', 1.75)
      .attr('stroke-dasharray', '4,4')
      .attr('d', lineTotal);

    // Line: Hadir
    const lineHadir = d3
      .line<MonthlyAttendancePoint>()
      .x((d) => x(d.monthShort) ?? 0)
      .y((d) => y(d.hadir))
      .curve(d3.curveMonotoneX);
    g.append('path')
      .datum(monthlyData)
      .attr('fill', 'none')
      .attr('stroke', '#16a34a')
      .attr('stroke-width', 2.5)
      .attr('d', lineHadir);

    g.selectAll('.dot-hadir')
      .data(monthlyData)
      .enter()
      .append('circle')
      .attr('cx', (d) => x(d.monthShort) ?? 0)
      .attr('cy', (d) => y(d.hadir))
      .attr('r', 3.5)
      .attr('fill', '#16a34a')
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 1.5);

    const stepWidth = innerWidth / Math.max(1, monthlyData.length - 1);
    g.selectAll('.att-hover')
      .data(monthlyData)
      .enter()
      .append('rect')
      .attr('x', (d) => (x(d.monthShort) ?? 0) - stepWidth / 2)
      .attr('y', 0)
      .attr('width', stepWidth)
      .attr('height', innerHeight)
      .attr('fill', 'transparent')
      .style('cursor', 'crosshair')
      .on('mouseenter', function (_ev, d) {
        const cx = x(d.monthShort) ?? 0;
        crosshair.attr('x1', cx).attr('x2', cx).style('opacity', 1);
        setHoveredAttendance(d);
        setAttTooltipPos({ x: cx + margin.left, y: margin.top + 6 });
      })
      .on('mouseleave', function () {
        crosshair.style('opacity', 0);
        setHoveredAttendance(null);
      });
  }, [attendanceWidth, monthlyData]);

  // Chart 2: D3 Student Progress Score Trend (0–100)
  useEffect(() => {
    const svgEl = progressSvgRef.current;
    if (!svgEl) return;

    const width = Math.max(300, progressWidth);
    const height = 255;
    const margin = { top: 20, right: 18, bottom: 32, left: 38 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();
    svg.attr('viewBox', `0 0 ${width} ${height}`).attr('width', width).attr('height', height);

    const defs = svg.append('defs');
    const grad = defs
      .append('linearGradient')
      .attr('id', 'pamur-prog-area')
      .attr('x1', '0%')
      .attr('y1', '0%')
      .attr('x2', '0%')
      .attr('y2', '100%');
    grad.append('stop').attr('offset', '0%').attr('stop-color', '#b91c1c').attr('stop-opacity', 0.22);
    grad.append('stop').attr('offset', '100%').attr('stop-color', '#b91c1c').attr('stop-opacity', 0.01);

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const x = d3
      .scalePoint<string>()
      .domain(monthlyData.map((d) => d.monthShort))
      .range([0, innerWidth])
      .padding(0.35);

    const y = d3.scaleLinear().domain([0, 100]).range([innerHeight, 0]);

    // Gridlines at 0, 25, 50, 75, 100
    g.append('g')
      .selectAll('line')
      .data([0, 25, 50, 75, 100])
      .enter()
      .append('line')
      .attr('x1', 0)
      .attr('x2', innerWidth)
      .attr('y1', (d) => y(d))
      .attr('y2', (d) => y(d))
      .attr('stroke', '#e2e8f0')
      .attr('stroke-dasharray', '3,3');

    const yAxisG = g.append('g').call(
      d3
        .axisLeft(y)
        .tickValues([0, 25, 50, 75, 100])
        .tickSize(0)
        .tickPadding(8)
    );
    yAxisG.select('.domain').remove();
    yAxisG.selectAll('text').attr('fill', '#64748b').attr('font-size', '10px').style('font-family', 'ui-monospace, monospace');

    const xAxisG = g
      .append('g')
      .attr('transform', `translate(0,${innerHeight})`)
      .call(d3.axisBottom(x).tickSize(0).tickPadding(10));
    xAxisG.select('.domain').attr('stroke', '#cbd5e1');
    xAxisG.selectAll('text').attr('fill', '#475569').attr('font-size', '10px').attr('font-weight', '600');

    const crosshair = g
      .append('line')
      .attr('y1', 0)
      .attr('y2', innerHeight)
      .attr('stroke', '#94a3b8')
      .attr('stroke-width', 1)
      .attr('stroke-dasharray', '3,3')
      .style('opacity', 0);

    const evaluatedPoints = monthlyData.filter((d) => d.avgScore !== null);

    if (evaluatedPoints.length > 0) {
      const areaAvg = d3
        .area<MonthlyAttendancePoint>()
        .defined((d) => d.avgScore !== null)
        .x((d) => x(d.monthShort) ?? 0)
        .y0(innerHeight)
        .y1((d) => y(d.avgScore ?? 0))
        .curve(d3.curveMonotoneX);

      g.append('path').datum(evaluatedPoints).attr('fill', 'url(#pamur-prog-area)').attr('d', areaAvg);

      const drawMetricLine = (
        accessor: (d: MonthlyAttendancePoint) => number | null,
        color: string,
        strokeWidth: number,
        dashed = false
      ) => {
        const lineGen = d3
          .line<MonthlyAttendancePoint>()
          .defined((d) => accessor(d) !== null)
          .x((d) => x(d.monthShort) ?? 0)
          .y((d) => y(accessor(d) ?? 0))
          .curve(d3.curveMonotoneX);

        const path = g
          .append('path')
          .datum(evaluatedPoints)
          .attr('fill', 'none')
          .attr('stroke', color)
          .attr('stroke-width', strokeWidth)
          .attr('d', lineGen);

        if (dashed) path.attr('stroke-dasharray', '4,3');
      };

      drawMetricLine((d) => d.teknikAvg, '#2563eb', 1.6, true);
      drawMetricLine((d) => d.fisikAvg, '#d97706', 1.6, true);
      drawMetricLine((d) => d.disiplinAvg, '#16a34a', 1.6, true);
      drawMetricLine((d) => d.avgScore, '#b91c1c', 2.75, false);

      g.selectAll('.dot-avg')
        .data(evaluatedPoints)
        .enter()
        .append('circle')
        .attr('cx', (d) => x(d.monthShort) ?? 0)
        .attr('cy', (d) => y(d.avgScore ?? 0))
        .attr('r', 4.5)
        .attr('fill', '#b91c1c')
        .attr('stroke', '#ffffff')
        .attr('stroke-width', 1.5);
    }

    const stepWidth = innerWidth / Math.max(1, monthlyData.length - 1);
    g.selectAll('.prog-hover')
      .data(monthlyData)
      .enter()
      .append('rect')
      .attr('x', (d) => (x(d.monthShort) ?? 0) - stepWidth / 2)
      .attr('y', 0)
      .attr('width', stepWidth)
      .attr('height', innerHeight)
      .attr('fill', 'transparent')
      .style('cursor', 'crosshair')
      .on('mouseenter', function (_ev, d) {
        const cx = x(d.monthShort) ?? 0;
        crosshair.attr('x1', cx).attr('x2', cx).style('opacity', 1);
        setHoveredProgress(d);
        setProgTooltipPos({ x: cx + margin.left, y: margin.top + 6 });
      })
      .on('mouseleave', function () {
        crosshair.style('opacity', 0);
        setHoveredProgress(null);
      });
  }, [progressWidth, monthlyData]);

  const branchOptions = useMemo(() => {
    const set = new Set<string>();
    branches.forEach((b) => set.add(b.name));
    studentEvaluations.forEach((e) => {
      if (e.branch) set.add(e.branch);
    });
    return Array.from(set);
  }, [branches, studentEvaluations]);

  const handleEvalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdminOrCoach) return;

    const student = users.find((u) => u.id === formStudentId);
    if (!student) {
      setFeedbackMsg({ type: 'error', text: 'Silakan pilih siswa yang akan dinilai terlebih dahulu.' });
      return;
    }

    setIsSubmittingEval(true);
    setFeedbackMsg(null);

    const evaluatorRole: 'admin' | 'pelatih' = currentUser.role === 'admin' ? 'admin' : 'pelatih';

    const res = await onSaveEvaluation({
      studentId: student.id,
      studentName: student.name,
      studentMemberId: student.memberId || '-',
      branch: student.branch || 'Cabang Gresik',
      beltRank: student.beltRank || 'Dasar',
      evaluatorId: currentUser.id,
      evaluatorName: currentUser.name,
      evaluatorRole,
      date: formDate,
      sessionTitle: formSessionTitle.trim() || 'Latihan Reguler PAMUR',
      attendanceStatus: formAttendance,
      teknikScore: formTeknik,
      fisikScore: formFisik,
      disiplinScore: formDisiplin,
      tandingScore: formTanding,
      notes: formNotes.trim()
    });

    setIsSubmittingEval(false);
    if (res.success) {
      setFeedbackMsg({ type: 'success', text: res.message });
      setFormNotes('');
    } else {
      setFeedbackMsg({ type: 'error', text: res.message });
    }
  };

  const livePreviewAvg = Math.round(((formTeknik + formFisik + formDisiplin + formTanding) / 4) * 10) / 10;
  const livePred = getScorePredicate(livePreviewAvg);

  // Pending / confirmed tickets for coach/admin quick attendance marking
  const actionableRegistrations = useMemo(() => {
    return registrations
      .filter((r) => (effectiveStudentId === 'Semua' || r.userId === effectiveStudentId) && r.status === 'Terkonfirmasi')
      .slice(0, 10);
  }, [registrations, effectiveStudentId]);

  return (
    <div className="space-y-6">
      {/* Header & Filters Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-red-700">
              {isAdminOrCoach ? <ShieldCheck className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
              <span>
                {isAdminOrCoach
                  ? `Panel Evaluasi ${currentUser.role === 'admin' ? 'Admin' : 'Pelatih'} • Input Nilai & Absensi Aktif`
                  : 'Mode Baca Siswa • Nilai & Absensi Diisi Resmi oleh Pelatih / Admin'}
              </span>
            </div>
            <h2 className="text-lg font-bold text-slate-900 font-serif flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-red-700" />
              <span>Grafik Kehadiran &amp; Kemajuan Latihan Siswa</span>
            </h2>
            <p className="text-xs text-slate-500">
              {isAdminOrCoach
                ? 'Pantau tren kehadiran bulanan serta perkembangan teknik, fisik, disiplin, dan tanding siswa secara real-time.'
                : 'Pantau riwayat kehadiran latihan per bulan serta grafik perkembangan nilai kemajuan Anda dari Pelatih.'}
            </p>
          </div>

          {/* Filter & Action Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Student Filter (Coach / Admin only) */}
            {isAdminOrCoach && (
              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
                <Users className="w-3.5 h-3.5 text-slate-400" />
                <select
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  aria-label="Filter siswa"
                  className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none cursor-pointer max-w-[180px]"
                >
                  <option value="Semua">Semua Siswa ({studentList.length})</option>
                  {studentList.map((stu) => (
                    <option key={stu.id} value={stu.id}>
                      {stu.name} (Sabuk {stu.beltRank})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Year Selector */}
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                aria-label="Filter tahun"
                className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none cursor-pointer"
              >
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    Tahun {yr}
                  </option>
                ))}
                <option value="Semua">Semua Tahun</option>
              </select>
            </div>

            {/* Branch Filter (Coach / Admin only) */}
            {isAdminOrCoach && (
              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
                <Filter className="w-3.5 h-3.5 text-slate-400" />
                <select
                  value={selectedBranch}
                  onChange={(e) => setSelectedBranch(e.target.value)}
                  aria-label="Filter ranting"
                  className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none cursor-pointer max-w-[160px]"
                >
                  <option value="Semua">Semua Ranting</option>
                  {branchOptions.map((br) => (
                    <option key={br} value={br}>
                      {br}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Download Official Report Card Button (Available for all students & coaches) */}
            <button
              id="open-student-report-btn"
              type="button"
              onClick={() => openReportModal(effectiveStudentId, null)}
              className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-lg text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              title="Pratinjau & unduh Rapor Penilaian resmi siswa (PNG / PDF / CSV)"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh Rapor</span>
            </button>

            {/* Coach / Admin Button to Open Evaluation & Attendance Form */}
            {isAdminOrCoach && (
              <button
                id="toggle-coach-evaluation-form-btn"
                type="button"
                onClick={() => {
                  setShowEvalForm((v) => !v);
                  setFeedbackMsg(null);
                }}
                className="px-3.5 py-2 bg-red-700 hover:bg-red-800 text-white font-bold rounded-lg text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showEvalForm ? 'Tutup Form Nilai' : 'Beri Nilai & Absen'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Feedback Banner */}
        {feedbackMsg && (
          <div
            className={`p-3.5 rounded-xl text-xs flex items-center gap-2 border ${
              feedbackMsg.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedbackMsg.text}</span>
          </div>
        )}

        {/* EXCLUSIVE COACH / ADMIN INPUT PANEL: ABSENSI & PENILAIAN SISWA */}
        {isAdminOrCoach && showEvalForm && (
          <form
            onSubmit={handleEvalSubmit}
            className="bg-slate-50/90 border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <ClipboardCheck className="w-4 h-4 text-red-700" />
                  <span>Form Absensi &amp; Penilaian Kemajuan Siswa</span>
                </h3>
                <p className="text-[11px] text-slate-500">
                  Penilai: <strong>{currentUser.name}</strong> ({currentUser.role === 'admin' ? 'Admin / Dewan Guru' : 'Pelatih'})
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">Rata-rata:</span>
                <span className="font-mono tabular-nums text-base font-extrabold text-slate-900">
                  {livePreviewAvg}
                </span>
                <span className={`px-2 py-0.5 text-[10px] font-bold rounded border ${livePred.badgeClass}`}>
                  {livePred.label}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Pilih Siswa <span className="text-red-600">*</span>
                </label>
                <select
                  value={formStudentId}
                  onChange={(e) => setFormStudentId(e.target.value)}
                  required
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-red-700"
                >
                  {studentList.length === 0 ? (
                    <option value="">Belum ada siswa terdaftar</option>
                  ) : (
                    studentList.map((stu) => (
                      <option key={stu.id} value={stu.id}>
                        {stu.name} • {stu.memberId} (Sabuk {stu.beltRank})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tanggal Latihan <span className="text-red-600">*</span>
                </label>
                <input
                  type="date"
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                  required
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-red-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Status Kehadiran (Absen)
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['Hadir', 'Izin', 'Alpha'] as AttendanceRecordStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setFormAttendance(st)}
                      className={`py-2 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                        formAttendance === st
                          ? st === 'Hadir'
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : st === 'Izin'
                            ? 'bg-amber-500 text-white border-amber-500'
                            : 'bg-red-600 text-white border-red-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Sesi / Materi Latihan <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                value={formSessionTitle}
                onChange={(e) => setFormSessionTitle(e.target.value)}
                list="pamur-schedule-suggestions"
                placeholder="misal: Latihan Reguler Jurus Dasar & Evaluasi Fisik"
                required
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-red-700"
              />
              <datalist id="pamur-schedule-suggestions">
                {schedules.map((s) => (
                  <option key={s.id} value={s.title} />
                ))}
              </datalist>
            </div>

            {/* 4 Score Sliders */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {[
                { label: 'Teknik & Jurus', val: formTeknik, setVal: setFormTeknik },
                { label: 'Fisik & Stamina', val: formFisik, setVal: setFormFisik },
                { label: 'Disiplin & Budi Pekerti', val: formDisiplin, setVal: setFormDisiplin },
                { label: 'Aplikasi & Tanding', val: formTanding, setVal: setFormTanding }
              ].map((item) => (
                <div key={item.label} className="bg-white border border-slate-200 rounded-lg p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">{item.label}</span>
                    <span className="font-mono tabular-nums font-bold text-red-700">{item.val}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={item.val}
                    onChange={(e) => item.setVal(Number(e.target.value))}
                    className="w-full accent-red-700 cursor-pointer"
                  />
                </div>
              ))}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Catatan Evaluasi &amp; Masukan Pelatih
              </label>
              <textarea
                rows={2}
                value={formNotes}
                onChange={(e) => setFormNotes(e.target.value)}
                placeholder="Tuliskan perkembangan kuda-kuda, kecepatan reaksi, atau fokus latihan berikutnya..."
                className="w-full bg-white border border-slate-200 rounded-lg p-2.5 text-xs text-slate-900 focus:outline-none focus:border-red-700"
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowEvalForm(false)}
                className="px-4 py-2 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-semibold rounded-lg text-xs cursor-pointer"
              >
                Batal
              </button>
              <button
                id="submit-student-evaluation-btn"
                type="submit"
                disabled={isSubmittingEval || studentList.length === 0}
                className="px-5 py-2 bg-red-700 hover:bg-red-800 text-white font-bold rounded-lg text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{isSubmittingEval ? 'Menyimpan...' : 'Simpan Absensi & Nilai'}</span>
              </button>
            </div>
          </form>
        )}

        {/* 4-Column Tabular KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 border border-slate-200 rounded-xl bg-slate-50/60">
          <div className="p-3.5 sm:p-4">
            <p className="text-[11px] font-medium text-slate-500">Total Kehadiran (Hadir)</p>
            <p className="text-xl font-extrabold font-mono tabular-nums text-emerald-700 mt-1">
              {summary.totalHadir}{' '}
              <span className="text-xs font-normal text-slate-500">/ {summary.totalAll} sesi</span>
            </p>
          </div>
          <div className="p-3.5 sm:p-4">
            <p className="text-[11px] font-medium text-slate-500">Persentase Kehadiran</p>
            <p className="text-xl font-extrabold font-mono tabular-nums text-slate-900 mt-1">
              {summary.attendanceRate}%
            </p>
          </div>
          <div className="p-3.5 sm:p-4">
            <p className="text-[11px] font-medium text-slate-500">Rata-rata Nilai Kemajuan</p>
            <p className="text-xl font-extrabold font-mono tabular-nums text-red-700 mt-1">
              {summary.totalEvals > 0 ? summary.overallAvgScore : '—'}
              {summary.deltaScore !== null && (
                <span
                  className={`ml-2 text-xs font-bold ${
                    summary.deltaScore >= 0 ? 'text-emerald-600' : 'text-red-600'
                  }`}
                >
                  {summary.deltaScore >= 0 ? `+${summary.deltaScore}` : summary.deltaScore}
                </span>
              )}
            </p>
          </div>
          <div className="p-3.5 sm:p-4">
            <p className="text-[11px] font-medium text-slate-500">Total Evaluasi Pelatih</p>
            <p className="text-xl font-extrabold font-mono tabular-nums text-slate-900 mt-1">
              {summary.totalEvals}
            </p>
          </div>
        </div>

        {/* Dual D3 Charts Grid: Attendance Trend + Student Progress Score Trend */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 pt-1">
          {/* Chart 1: D3 Monthly Attendance */}
          <div className="border border-slate-200 rounded-xl p-4 space-y-3 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">1. Tren Kehadiran Per Bulan (D3)</h3>
                <p className="text-[11px] text-slate-500">Jumlah sesi hadir dibanding total jadwal/tiket diikuti</p>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-0.5 bg-emerald-600 inline-block" /> Hadir
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-0.5 border-t-2 border-dashed border-slate-400 inline-block" /> Total
                </span>
              </div>
            </div>

            <div ref={attendanceContainerRef} className="relative w-full overflow-hidden">
              <svg ref={attendanceSvgRef} className="w-full h-[255px] select-none block" />
              {hoveredAttendance && (
                <div
                  className="pointer-events-none absolute z-20 bg-slate-900 text-white rounded-lg px-3 py-2 shadow-lg border border-slate-700 text-xs min-w-[160px]"
                  style={{
                    left: Math.min(Math.max(8, attTooltipPos.x - 80), Math.max(8, attendanceWidth - 175)),
                    top: attTooltipPos.y
                  }}
                >
                  <div className="font-bold border-b border-slate-700 pb-1 mb-1">{hoveredAttendance.monthFull}</div>
                  <div className="space-y-0.5 font-mono tabular-nums text-[11px]">
                    <div className="flex justify-between gap-3">
                      <span className="text-emerald-400">Hadir:</span>
                      <span className="font-bold">{hoveredAttendance.hadir}</span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-amber-300">Izin/Konfirm:</span>
                      <span>{hoveredAttendance.izinOrConfirmed}</span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-slate-400">Alpha/Batal:</span>
                      <span>{hoveredAttendance.alphaOrCancelled}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Chart 2: D3 Student Progress Trend */}
          <div className="border border-slate-200 rounded-xl p-4 space-y-3 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">2. Grafik Kemajuan Nilai Siswa (D3)</h3>
                <p className="text-[11px] text-slate-500">Perkembangan nilai rata-rata, teknik, fisik &amp; disiplin (0–100)</p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 text-[10.5px] text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-0.5 bg-red-700 inline-block" /> Rata-rata
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-0.5 bg-blue-600 inline-block" /> Teknik
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-0.5 bg-amber-600 inline-block" /> Fisik
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-0.5 bg-emerald-600 inline-block" /> Disiplin
                </span>
              </div>
            </div>

            <div ref={progressContainerRef} className="relative w-full overflow-hidden">
              <svg ref={progressSvgRef} className="w-full h-[255px] select-none block" />

              {summary.totalEvals === 0 && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/75 backdrop-blur-[1px] text-center p-4">
                  <TrendingUp className="w-7 h-7 text-slate-300 mb-1.5" />
                  <p className="text-xs font-semibold text-slate-700">
                    Belum ada catatan nilai kemajuan pada filter ini.
                  </p>
                  <p className="text-[11px] text-slate-500 max-w-xs mt-0.5">
                    {isAdminOrCoach
                      ? 'Klik tombol "Beri Nilai & Absen" di atas untuk mulai mengisi evaluasi kemajuan siswa.'
                      : 'Grafik kemajuan otomatis tampil setelah Pelatih atau Admin memberikan penilaian latihan.'}
                  </p>
                </div>
              )}

              {hoveredProgress && hoveredProgress.avgScore !== null && (
                <div
                  className="pointer-events-none absolute z-20 bg-slate-900 text-white rounded-lg px-3 py-2 shadow-lg border border-slate-700 text-xs min-w-[175px]"
                  style={{
                    left: Math.min(Math.max(8, progTooltipPos.x - 88), Math.max(8, progressWidth - 190)),
                    top: progTooltipPos.y
                  }}
                >
                  <div className="font-bold border-b border-slate-700 pb-1 mb-1 flex justify-between">
                    <span>{hoveredProgress.monthFull}</span>
                    <span className="font-mono text-red-300">{hoveredProgress.avgScore}</span>
                  </div>
                  <div className="space-y-0.5 font-mono tabular-nums text-[11px]">
                    <div className="flex justify-between gap-3">
                      <span className="text-blue-300">Teknik:</span>
                      <span>{hoveredProgress.teknikAvg}</span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-amber-300">Fisik:</span>
                      <span>{hoveredProgress.fisikAvg}</span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-emerald-300">Disiplin:</span>
                      <span>{hoveredProgress.disiplinAvg}</span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-slate-300">Tanding:</span>
                      <span>{hoveredProgress.tandingAvg}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Latest 4-Aspect Breakdown (if latest evaluation exists) */}
      {summary.latestEval && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Capaian Terakhir: {summary.latestEval.studentName}
              </h3>
              <p className="text-[11px] text-slate-500">
                {summary.latestEval.sessionTitle} &bull; {summary.latestEval.date} &bull; Dinilai oleh {summary.latestEval.evaluatorName}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`px-2.5 py-1 rounded-md text-xs font-bold border ${
                  getScorePredicate(summary.latestEval.averageScore).badgeClass
                }`}
              >
                Rata-rata: {summary.latestEval.averageScore} ({getScorePredicate(summary.latestEval.averageScore).label})
              </span>
              <button
                type="button"
                onClick={() => openReportModal(summary.latestEval!.studentId, summary.latestEval!.id)}
                className="px-3 py-1 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-md text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh Rapor</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
            {[
              { label: 'Teknik & Jurus', val: summary.latestEval.teknikScore, bar: 'bg-blue-600' },
              { label: 'Fisik & Stamina', val: summary.latestEval.fisikScore, bar: 'bg-amber-500' },
              { label: 'Disiplin & Adab', val: summary.latestEval.disiplinScore, bar: 'bg-emerald-600' },
              { label: 'Aplikasi & Tanding', val: summary.latestEval.tandingScore, bar: 'bg-red-700' }
            ].map((item) => (
              <div key={item.label} className="bg-slate-50 border border-slate-200/80 rounded-lg p-3 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">{item.label}</span>
                  <span className="font-mono tabular-nums font-bold text-slate-900">{item.val}/100</span>
                </div>
                <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                  <div className={`h-full rounded-full ${item.bar}`} style={{ width: `${item.val}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Coach/Admin Quick Ticket Attendance Verification */}
      {isAdminOrCoach && actionableRegistrations.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-red-700" />
              <span>Verifikasi Cepat Absensi Tiket Latihan ({actionableRegistrations.length})</span>
            </h3>
            {onNavigateToSchedules && (
              <button
                type="button"
                onClick={onNavigateToSchedules}
                className="text-xs font-semibold text-red-700 hover:underline cursor-pointer"
              >
                Lihat Semua Jadwal
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-4">Kode</th>
                  <th className="py-2.5 px-4">Nama Siswa</th>
                  <th className="py-2.5 px-4">Sesi Latihan</th>
                  <th className="py-2.5 px-4 text-right">Aksi Absen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {actionableRegistrations.map((reg) => (
                  <tr key={reg.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono font-bold text-red-700">{reg.ticketCode}</td>
                    <td className="py-2.5 px-4 font-semibold text-slate-900">
                      {reg.userName}{' '}
                      <span className="text-[11px] font-normal text-slate-500">(Sabuk {reg.userBelt})</span>
                    </td>
                    <td className="py-2.5 px-4 text-slate-600">
                      {reg.scheduleTitle} &bull; {reg.scheduleDate}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await onUpdateRegistrationStatus(reg.id, 'Hadir');
                            setFeedbackMsg({ type: res.success ? 'success' : 'error', text: res.message });
                          }}
                          className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-md text-[11px] cursor-pointer"
                        >
                          Set Hadir
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await onUpdateRegistrationStatus(reg.id, 'Dibatalkan');
                            setFeedbackMsg({ type: res.success ? 'success' : 'error', text: res.message });
                          }}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-red-50 text-slate-700 hover:text-red-700 font-semibold rounded-md text-[11px] border border-slate-200 cursor-pointer"
                        >
                          Batalkan
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Evaluation & Attendance Log Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4 text-red-700" />
            <span>Riwayat Absensi &amp; Penilaian Pelatih ({scopedEvaluations.length})</span>
          </h3>
          <span className="text-[11px] font-mono text-slate-500">
            {selectedYear === 'Semua' ? 'Semua Tahun' : `Tahun ${selectedYear}`}
          </span>
        </div>

        {scopedEvaluations.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 space-y-2">
            <p className="font-semibold text-slate-700">Belum ada riwayat evaluasi atau absensi tercatat.</p>
            <p>
              {isAdminOrCoach
                ? 'Gunakan tombol "Beri Nilai & Absen" di atas untuk mencatat kehadiran serta perkembangan nilai siswa.'
                : 'Catatan kehadiran dan evaluasi teknik dari Pelatih / Admin Anda akan muncul di tabel ini.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-2.5 px-4">Tanggal</th>
                  <th className="py-2.5 px-4">Siswa</th>
                  <th className="py-2.5 px-4">Sesi &amp; Catatan</th>
                  <th className="py-2.5 px-4">Absen</th>
                  <th className="py-2.5 px-4 text-right">Teknik</th>
                  <th className="py-2.5 px-4 text-right">Fisik</th>
                  <th className="py-2.5 px-4 text-right">Disiplin</th>
                  <th className="py-2.5 px-4 text-right">Tanding</th>
                  <th className="py-2.5 px-4 text-right">Rata-rata</th>
                  <th className="py-2.5 px-4">Penilai</th>
                  <th className="py-2.5 px-4 text-right">Rapor</th>
                  {isAdminOrCoach && <th className="py-2.5 px-4 text-right">Hapus</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scopedEvaluations.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {ev.date}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="font-bold text-slate-900">{ev.studentName}</div>
                      <div className="text-[10.5px] text-slate-500">Sabuk {ev.beltRank} &bull; {ev.branch}</div>
                    </td>
                    <td className="py-2.5 px-4 max-w-[230px]">
                      <div className="font-semibold text-slate-800 truncate">{ev.sessionTitle}</div>
                      {ev.notes && <div className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">{ev.notes}</div>}
                    </td>
                    <td className="py-2.5 px-4">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                          ev.attendanceStatus === 'Hadir'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : ev.attendanceStatus === 'Izin'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-red-50 text-red-700 border-red-200'
                        }`}
                      >
                        {ev.attendanceStatus}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{ev.teknikScore}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{ev.fisikScore}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{ev.disiplinScore}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{ev.tandingScore}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-extrabold text-red-700">
                      {ev.averageScore}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <div className="text-slate-800 font-medium">{ev.evaluatorName}</div>
                      <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                        {ev.evaluatorRole === 'admin' ? 'Admin' : 'Pelatih'}
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => openReportModal(ev.studentId, ev.id)}
                        className="px-2.5 py-1 bg-slate-100 hover:bg-slate-900 text-slate-800 hover:text-white font-bold rounded-md text-[11px] inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap border border-slate-200"
                        title="Lihat & unduh rapor penilaian"
                      >
                        <FileText className="w-3 h-3" />
                        <span>Rapor</span>
                      </button>
                    </td>
                    {isAdminOrCoach && (
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={async () => {
                            if (window.confirm(`Hapus catatan evaluasi ${ev.studentName} tanggal ${ev.date}?`)) {
                              const res = await onDeleteEvaluation(ev.id);
                              setFeedbackMsg({ type: res.success ? 'success' : 'error', text: res.message });
                            }
                          }}
                          className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                          title="Hapus evaluasi"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Downloadable Student Report Card Modal */}
      <StudentReportModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        student={reportTargetStudent}
        allEvaluations={studentEvaluations}
        allRegistrations={registrations}
        branches={branches}
        appConfig={
          appConfig || {
            appName: 'Perguruan Pencak Silat PAMUR',
            orgSubtitle: 'Angkatan Muda Rasio Indonesia',
            logoUrl: '',
            slogan: '',
            description: '',
            secretariatAddress: 'Kabupaten Gresik, Jawa Timur',
            email: '',
            phone: '',
            ketuaUmum: '',
            ktaSignatureTitle: '',
            announcementText: '',
            showAnnouncement: false,
            enablePublicRegistration: true,
            enableOnlineTraining: true,
            defaultPasswordPrefix: 'pamur'
          }
        }
        selectedYear={selectedYear}
        initialEvaluationId={reportInitialEvalId}
        isAdminOrCoach={isAdminOrCoach}
        studentOptions={studentList}
        onSelectStudentId={(sid) => {
          setReportStudentId(sid);
          setReportInitialEvalId(null);
        }}
      />
    </div>
  );
};
