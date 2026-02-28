import { useState, useEffect, useMemo } from 'react';
import { supabase } from '../supabaseClient';
import { useNavigate } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
} from 'recharts';

import logoKalper from '../assets/logokalper.png';

export default function ParentDashboard() {
  const [initialLoading, setInitialLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [studentData, setStudentData] = useState<any>(null);

  // State untuk Data Kelas
  const [classData, setClassData] = useState<any>({
    topRajin: [],
    topAlpa: [],
    monthlyTrend: [],
    dailyTrend: [],
    semesterData: [],
    pieData: [],
  });
  const [loadingClass, setLoadingClass] = useState(true);

  // === FILTER UNTUK PROFIL SISWA ===
  const [profileFilterSubject, setProfileFilterSubject] = useState('');
  const [profileFilterSemester, setProfileFilterSemester] = useState('');
  const [profileFilterKetercapaian, setProfileFilterKetercapaian] =
    useState('');

  const navigate = useNavigate();

  const COLORS = ['#38bdf8', '#facc15', '#fb923c', '#f87171'];
  const GRADE_COLORS = ['#10b981', '#ef4444'];

  useEffect(() => {
    const timer = setTimeout(() => {
      setInitialLoading(false);
    }, 2500);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    fetchGeneralClassData();
  }, []);

  const fetchGeneralClassData = async () => {
    setLoadingClass(true);
    try {
      const [studentsRes, attendancesRes] = await Promise.all([
        supabase.from('students').select('id, name'),
        supabase
          .from('attendances')
          .select('student_id, date, status, created_at')
          .order('created_at', { ascending: true }),
      ]);

      const students = studentsRes.data || [];
      const rawAttendances = attendancesRes.data || [];

      // Filter Anti-Duplikat
      const uniqueAttsMap = new Map();
      rawAttendances.forEach((att) => {
        uniqueAttsMap.set(`${att.student_id}_${att.date}`, att);
      });
      const attendances = Array.from(uniqueAttsMap.values());

      const studentMap: Record<string, string> = {};
      students.forEach((s) => (studentMap[s.id] = s.name));

      const studentStats: Record<
        string,
        { hadir: number; alpa: number; name: string }
      > = {};

      const monthlyCounts: Record<
        string,
        {
          name: string;
          Hadir: number;
          Izin: number;
          Sakit: number;
          Alpa: number;
        }
      > = {};
      const dailyCounts: Record<
        string,
        {
          name: string;
          Hadir: number;
          Izin: number;
          Sakit: number;
          Alpa: number;
          rawDate: Date;
        }
      > = {};

      let totalHadir = 0,
        totalIzin = 0,
        totalSakit = 0,
        totalAlpa = 0;

      const semData = [
        {
          name: 'Semester Ganjil (Jul-Des)',
          Hadir: 0,
          Izin: 0,
          Sakit: 0,
          Alpa: 0,
        },
        {
          name: 'Semester Genap (Jan-Jun)',
          Hadir: 0,
          Izin: 0,
          Sakit: 0,
          Alpa: 0,
        },
      ];

      attendances.forEach((att) => {
        const d = new Date(att.date);
        const month = d.getMonth();
        const monthName = d.toLocaleString('id-ID', { month: 'short' });
        const dayName = d.toLocaleString('id-ID', {
          day: 'numeric',
          month: 'short',
        });

        let status = String(att.status).trim();
        if (status.toUpperCase() === 'ALPHA') status = 'Alpa';

        if (!studentStats[att.student_id]) {
          studentStats[att.student_id] = {
            hadir: 0,
            alpa: 0,
            name: studentMap[att.student_id] || 'Unknown',
          };
        }
        if (status === 'Hadir') studentStats[att.student_id].hadir++;
        if (status === 'Alpa') studentStats[att.student_id].alpa++;

        if (!monthlyCounts[monthName]) {
          monthlyCounts[monthName] = {
            name: monthName,
            Hadir: 0,
            Izin: 0,
            Sakit: 0,
            Alpa: 0,
          };
        }
        if (
          monthlyCounts[monthName][
            status as keyof (typeof monthlyCounts)[string]
          ] !== undefined
        ) {
          monthlyCounts[monthName][
            status as keyof (typeof monthlyCounts)[string]
          ]++;
        }

        if (!dailyCounts[dayName]) {
          dailyCounts[dayName] = {
            name: dayName,
            Hadir: 0,
            Izin: 0,
            Sakit: 0,
            Alpa: 0,
            rawDate: d,
          };
        }
        if (
          dailyCounts[dayName][status as keyof (typeof dailyCounts)[string]] !==
          undefined
        ) {
          dailyCounts[dayName][status as keyof (typeof dailyCounts)[string]]++;
        }

        if (status === 'Hadir') totalHadir++;
        if (status === 'Izin') totalIzin++;
        if (status === 'Sakit') totalSakit++;
        if (status === 'Alpa') totalAlpa++;

        if (month >= 6) {
          if (semData[0][status as keyof (typeof semData)[0]] !== undefined)
            (semData[0] as any)[status]++;
        } else {
          if (semData[1][status as keyof (typeof semData)[1]] !== undefined)
            (semData[1] as any)[status]++;
        }
      });

      const statsArray = Object.values(studentStats);
      const topRajin = [...statsArray]
        .sort((a, b) => b.hadir - a.hadir)
        .slice(0, 7);
      const topAlpa = [...statsArray]
        .sort((a, b) => b.alpa - a.alpa)
        .slice(0, 7);

      const monthlyTrend = Object.values(monthlyCounts);
      const dailyTrend = Object.values(dailyCounts)
        .sort((a, b) => a.rawDate.getTime() - b.rawDate.getTime())
        .slice(-14);

      const pieData = [
        { name: 'Hadir', value: totalHadir },
        { name: 'Izin', value: totalIzin },
        { name: 'Sakit', value: totalSakit },
        { name: 'Alpa', value: totalAlpa },
      ];

      setClassData({
        topRajin,
        topAlpa,
        monthlyTrend,
        dailyTrend,
        semesterData: semData,
        pieData,
      });
    } catch (err) {
      console.error('Error fetching class data:', err);
    } finally {
      setLoadingClass(false);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    setLoading(true);
    setError('');
    setStudentData(null);

    // Reset filters
    setProfileFilterSubject('');
    setProfileFilterSemester('');
    setProfileFilterKetercapaian('');

    try {
      const { data: student, error: studentError } = await supabase
        .from('students')
        .select('*')
        .or(`nis.eq.${searchQuery},name.ilike.%${searchQuery}%`)
        .limit(1)
        .maybeSingle();

      if (studentError) throw studentError;
      if (!student) {
        setError(
          'Data siswa tidak ditemukan. Pastikan Nama atau NIS sudah benar.'
        );
        setLoading(false);
        return;
      }

      const [gradesRes, attendanceRes, incidentsRes] = await Promise.all([
        supabase
          .from('grades')
          .select('*')
          .eq('student_id', student.id)
          .order('semester')
          .order('chapter'),
        supabase
          .from('attendances')
          .select('*')
          .eq('student_id', student.id)
          .order('created_at', { ascending: true }),
        supabase
          .from('incidents')
          .select('*')
          .eq('student_id', student.id)
          .order('date', { ascending: false }),
      ]);

      // Filter Anti-Duplikat untuk Profil Siswa
      const uniqueAttsMap = new Map();
      (attendanceRes.data || []).forEach((att) => {
        uniqueAttsMap.set(att.date, att);
      });
      const finalAttendances = Array.from(uniqueAttsMap.values()).sort(
        (a: any, b: any) =>
          new Date(b.date).getTime() - new Date(a.date).getTime()
      );

      setStudentData({
        profile: student,
        grades: gradesRes.data || [],
        attendances: finalAttendances,
        incidents: incidentsRes.data || [],
      });
    } catch (err: any) {
      setError('Terjadi kesalahan: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  // === FUNGSI DOWNLOAD PDF NATIVE ===
  const handlePrintPDF = () => {
    window.print();
  };

  // LOGIKA FILTER GRADES SISWA
  const filteredStudentGrades = useMemo(() => {
    if (!studentData) return [];
    let grades = studentData.grades;

    if (profileFilterSubject) {
      grades = grades.filter((g: any) => g.subject === profileFilterSubject);
    }
    if (profileFilterSemester) {
      grades = grades.filter((g: any) => g.semester === profileFilterSemester);
    }
    if (profileFilterKetercapaian) {
      if (profileFilterKetercapaian === 'Tercapai') {
        grades = grades.filter((g: any) => g.score >= 70);
      } else {
        grades = grades.filter((g: any) => g.score < 70);
      }
    }
    return grades;
  }, [
    studentData,
    profileFilterSubject,
    profileFilterSemester,
    profileFilterKetercapaian,
  ]);

  const uniqueSubjectsForStudent = useMemo(() => {
    if (!studentData) return [];
    return Array.from(
      new Set(studentData.grades.map((g: any) => g.subject))
    ).sort();
  }, [studentData]);

  // DATA GRAFIK PIE KETERCAPAIAN NILAI
  const studentPieData = useMemo(() => {
    if (!filteredStudentGrades || filteredStudentGrades.length === 0) return [];
    const tercapai = filteredStudentGrades.filter(
      (g: any) => g.score >= 70
    ).length;
    const belumTercapai = filteredStudentGrades.filter(
      (g: any) => g.score < 70
    ).length;
    return [
      { name: 'Tercapai (≥ 70)', value: tercapai },
      { name: 'Belum Tercapai (< 70)', value: belumTercapai },
    ];
  }, [filteredStudentGrades]);

  // DATA GRAFIK BAR ABSENSI PER SEMESTER
  const studentAttendanceStats = useMemo(() => {
    if (!studentData) return [];

    const semData = [
      { name: 'Ganjil (Jul-Des)', Hadir: 0, Izin: 0, Sakit: 0, Alpa: 0 },
      { name: 'Genap (Jan-Jun)', Hadir: 0, Izin: 0, Sakit: 0, Alpa: 0 },
    ];

    studentData.attendances.forEach((att: any) => {
      const month = new Date(att.date).getMonth();
      const isSem1 = month >= 6 && month <= 11;
      const isSem2 = month >= 0 && month <= 5;

      let status = String(att.status).trim();
      if (status.toUpperCase() === 'ALPHA') status = 'Alpa';

      if (isSem1) {
        if (semData[0][status as keyof (typeof semData)[0]] !== undefined) {
          (semData[0] as any)[status]++;
        }
      } else if (isSem2) {
        if (semData[1][status as keyof (typeof semData)[1]] !== undefined) {
          (semData[1] as any)[status]++;
        }
      }
    });

    return semData;
  }, [studentData]);

  // DATA GRAFIK PIE ABSENSI TOTAL
  const studentAttendancePieData = useMemo(() => {
    if (!studentData) return [];
    let hadir = 0,
      sakit = 0,
      izin = 0,
      alpa = 0;

    studentData.attendances.forEach((att: any) => {
      let status = String(att.status).trim().toUpperCase();
      if (status === 'HADIR') hadir++;
      else if (status === 'SAKIT') sakit++;
      else if (status === 'IZIN') izin++;
      else if (status === 'ALPA' || status === 'ALPHA') alpa++;
    });

    return [
      { name: 'Hadir', value: hadir },
      { name: 'Izin', value: izin },
      { name: 'Sakit', value: sakit },
      { name: 'Alpa', value: alpa },
    ];
  }, [studentData]);

  if (initialLoading) {
    return (
      <div className="fixed inset-0 bg-black flex flex-col items-center justify-center z-50">
        <div className="relative flex flex-col items-center animate-fade-in-up">
          <img
            src={logoKalper}
            alt="Logo Kalper"
            className="w-32 h-32 md:w-40 md:h-40 object-contain mb-8 drop-shadow-[0_0_15px_rgba(56,189,248,0.5)] animate-pulse"
          />
          <div className="w-10 h-10 border-4 border-sky-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="mt-6 text-sky-400 font-mono text-sm tracking-widest animate-pulse">
            MEMUAT PORTAL...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto p-4 md:p-8 bg-sky-50/30 min-h-screen print:bg-white print:p-0">
      {/* CSS KHUSUS UNTUK PRINT PDF AGAR RAPI */}
      <style>
        {`
          @media print {
            @page {
              size: A4 portrait;
              margin: 1cm;
            }
            body {
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
              background-color: white !important;
            }
            .print-hide {
              display: none !important;
            }
            .print-break-inside-avoid {
              page-break-inside: avoid;
            }
            .print-shadow-none {
              box-shadow: none !important;
              border: 1px solid #e0f2fe !important;
            }
          }
        `}
      </style>

      {/* HEADER UTAMA (Sembunyikan saat cetak) */}
      <div className="print-hide flex flex-col md:flex-row justify-between items-center mb-8 bg-white p-6 rounded-2xl shadow-sm border border-sky-100">
        <div className="flex flex-col items-center md:items-start mb-4 md:mb-0 text-center md:text-left">
          <img
            src={logoKalper}
            alt="Logo Kalper"
            className="h-20 w-auto object-contain mb-3"
            onError={(e) => (e.currentTarget.style.display = 'none')}
          />
          <h1 className="text-2xl md:text-3xl font-extrabold text-sky-900 tracking-tight">
            Portal Akademik Siswa
          </h1>
        </div>

        <button
          onClick={() => navigate('/login')}
          className="bg-sky-50 hover:bg-sky-100 text-sky-700 px-6 py-3 rounded-xl text-sm font-semibold transition-all border border-sky-200 shadow-sm whitespace-nowrap"
        >
          Masuk Portal Guru
        </button>
      </div>

      {/* FORM PENCARIAN (Sembunyikan saat cetak) */}
      <div className="print-hide bg-white p-6 rounded-2xl shadow-sm border border-sky-100 mb-8 relative overflow-hidden">
        <div className="absolute top-0 left-0 w-2 h-full bg-sky-400"></div>
        <h2 className="text-lg font-bold text-gray-800 mb-4 ml-2">
          Cari Data Rapor & Kehadiran Siswa
        </h2>
        <form
          onSubmit={handleSearch}
          className="flex flex-col md:flex-row gap-3 ml-2"
        >
          <input
            type="text"
            placeholder="Masukkan Nama Lengkap atau NIS Siswa..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="flex-1 px-5 py-3.5 bg-sky-50/50 border border-sky-200 rounded-xl focus:ring-2 focus:ring-sky-400 outline-none transition-all text-gray-700"
            required
          />
          <button
            type="submit"
            disabled={loading}
            className="bg-sky-500 hover:bg-sky-600 text-white px-8 py-3.5 rounded-xl font-semibold transition-colors disabled:bg-sky-300 shadow-sm shadow-sky-200"
          >
            {loading ? 'Mencari...' : 'Cari Data Siswa'}
          </button>
        </form>
        {error && (
          <div className="mt-4 ml-2 p-4 bg-red-50 border border-red-100 text-red-600 rounded-xl text-sm font-medium">
            {error}
          </div>
        )}
      </div>

      {/* GRAFIK KELAS (Sembunyikan saat cetak) */}
      {!studentData && !loadingClass && (
        <div className="print-hide space-y-6 mb-12 animate-fade-in">
          <h2 className="text-xl font-bold text-sky-900 border-b-2 border-sky-200 pb-2 inline-block">
            📈 Ringkasan Performa Kelas
          </h2>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-sky-100 lg:col-span-2">
              <h3 className="text-md font-bold text-gray-700 mb-4 text-center">
                Grafik Tren Kehadiran Harian (14 Hari Terakhir)
              </h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={classData.dailyTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e0f2fe" />
                    <XAxis dataKey="name" fontSize={12} />
                    <YAxis fontSize={12} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '10px',
                        borderColor: '#bae6fd',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Line
                      type="monotone"
                      dataKey="Hadir"
                      stroke="#10b981"
                      strokeWidth={3}
                      activeDot={{ r: 8 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="Izin"
                      stroke="#38bdf8"
                      strokeWidth={2}
                      activeDot={{ r: 6 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="Sakit"
                      stroke="#facc15"
                      strokeWidth={2}
                      activeDot={{ r: 6 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="Alpa"
                      stroke="#f87171"
                      strokeWidth={2}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white p-6 rounded-2xl shadow-sm border border-sky-100">
              <h3 className="text-md font-bold text-gray-700 mb-4 text-center">
                Grafik Tren Kehadiran Bulanan
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={classData.monthlyTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e0f2fe" />
                    <XAxis dataKey="name" fontSize={12} />
                    <YAxis fontSize={12} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '10px',
                        borderColor: '#bae6fd',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Line
                      type="monotone"
                      dataKey="Hadir"
                      stroke="#10b981"
                      strokeWidth={3}
                      activeDot={{ r: 8 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="Izin"
                      stroke="#38bdf8"
                      strokeWidth={2}
                      activeDot={{ r: 6 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="Sakit"
                      stroke="#facc15"
                      strokeWidth={2}
                      activeDot={{ r: 6 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="Alpa"
                      stroke="#f87171"
                      strokeWidth={2}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white p-6 rounded-2xl shadow-sm border border-sky-100">
              <h3 className="text-md font-bold text-gray-700 mb-4 text-center">
                Statistik Kehadiran per Semester
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={classData.semesterData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e0f2fe" />
                    <XAxis dataKey="name" fontSize={12} />
                    <YAxis fontSize={12} />
                    <Tooltip
                      cursor={{ fill: '#f0f9ff' }}
                      contentStyle={{ borderRadius: '10px' }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="Hadir" fill="#38bdf8" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Izin" fill="#facc15" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Sakit" fill="#fb923c" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Alpa" fill="#f87171" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white p-6 rounded-2xl shadow-sm border border-sky-100 flex flex-col items-center lg:col-span-2">
              <h3 className="text-md font-bold text-gray-700 mb-2 text-center">
                Persentase Status Kehadiran Total
              </h3>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={classData.pieData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, percent }) =>
                        `${name} ${(percent * 100).toFixed(0)}%`
                      }
                      outerRadius={100}
                      dataKey="value"
                    >
                      {classData.pieData.map((_entry: any, index: number) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={COLORS[index % COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => [`${value} Hari`, 'Total']}
                      contentStyle={{ borderRadius: '10px' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:col-span-2">
              <div className="bg-white p-5 rounded-2xl shadow-sm border border-sky-100">
                <h3 className="text-sm font-bold text-sky-700 mb-3 flex items-center gap-2">
                  🏆 Top 7 Terajin
                </h3>
                <ul className="space-y-2">
                  {classData.topRajin.map((s: any, i: number) => (
                    <li
                      key={i}
                      className="flex justify-between items-center text-sm p-2 bg-sky-50 rounded-lg"
                    >
                      <span className="truncate pr-2 font-medium text-gray-700">
                        {i + 1}. {s.name}
                      </span>
                      <span className="font-bold text-sky-600 bg-sky-100 px-2 py-0.5 rounded">
                        {s.hadir} Hadir
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="bg-white p-5 rounded-2xl shadow-sm border border-red-50">
                <h3 className="text-sm font-bold text-red-600 mb-3 flex items-center gap-2">
                  ⚠️ Paling Banyak Alpa
                </h3>
                <ul className="space-y-2">
                  {classData.topAlpa.map((s: any, i: number) => (
                    <li
                      key={i}
                      className="flex justify-between items-center text-sm p-2 bg-red-50 rounded-lg"
                    >
                      <span className="truncate pr-2 font-medium text-gray-700">
                        {i + 1}. {s.name}
                      </span>
                      <span className="font-bold text-red-500 bg-red-100 px-2 py-0.5 rounded">
                        {s.alpa} Alpa
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {studentData && (
        <div className="space-y-6 animate-fade-in mb-12">
          {/* TOMBOL AKSI (Sembunyikan saat cetak) */}
          <div className="print-hide flex flex-col md:flex-row gap-3 mb-4">
            <button
              onClick={() => {
                setStudentData(null);
                setSearchQuery('');
              }}
              className="bg-sky-100 hover:bg-sky-200 text-sky-700 px-5 py-2.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-colors shadow-sm border border-sky-200"
            >
              ← Kembali ke Dashboard Kelas
            </button>

            {/* TOMBOL PRINT PDF NATIVE */}
            <button
              onClick={handlePrintPDF}
              className="bg-emerald-500 hover:bg-emerald-600 text-white px-5 py-2.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-colors shadow-sm border border-emerald-600"
            >
              📄 Cetak / Download PDF
            </button>
          </div>

          {/* ================= AREA CETAK RAPOR SISWA ================= */}
          <div className="space-y-6 bg-transparent print:bg-white rounded-2xl">
            {/* HEADER KHUSUS PRINT */}
            <div className="hidden print:block text-center border-b-2 border-sky-800 pb-4 mb-6 pt-4">
              <h1 className="text-2xl font-black text-sky-900 uppercase tracking-widest">
                Laporan Hasil Belajar Siswa
              </h1>
              <p className="text-gray-600 mt-1 font-semibold">
                Tahun Ajaran 2025/2026
              </p>
            </div>

            {/* PROFIL SISWA */}
            <div className="bg-white p-6 rounded-2xl shadow-sm print:shadow-none print-shadow-none border border-sky-100 print:border-none border-t-4 print:border-t-0 border-t-sky-400 flex flex-col md:flex-row items-center md:items-start gap-6 relative">
              <div className="flex-shrink-0 z-10">
                {studentData.profile.photo_url ? (
                  <img
                    src={studentData.profile.photo_url}
                    alt={studentData.profile.name}
                    className="w-24 h-24 md:w-32 md:h-32 rounded-full object-cover border-4 border-sky-50 shadow-md print:shadow-none"
                  />
                ) : (
                  <div className="w-24 h-24 md:w-32 md:h-32 rounded-full bg-sky-50 flex items-center justify-center text-4xl font-black text-sky-300 border-4 border-white shadow-md print:shadow-none">
                    {studentData.profile.name.charAt(0).toUpperCase()}
                  </div>
                )}
              </div>
              <div className="flex-1 text-center md:text-left z-10 w-full">
                <h3 className="text-xl font-bold text-gray-800 mb-4 print:hidden">
                  Profil Siswa
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-sky-50/50 p-4 rounded-xl border border-sky-100 print:bg-transparent print:border-none print:p-0">
                    <p className="text-xs text-sky-600 font-semibold mb-1 uppercase tracking-wider print:text-gray-500">
                      Nama Lengkap
                    </p>
                    <p className="font-bold text-gray-800 text-lg print:text-xl">
                      {studentData.profile.name}
                    </p>
                  </div>
                  <div className="bg-sky-50/50 p-4 rounded-xl border border-sky-100 print:bg-transparent print:border-none print:p-0">
                    <p className="text-xs text-sky-600 font-semibold mb-1 uppercase tracking-wider print:text-gray-500">
                      NIS
                    </p>
                    <p className="font-bold text-gray-800 text-lg print:text-xl">
                      {studentData.profile.nis || '-'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* REKAP NILAI */}
            <div className="bg-white p-6 rounded-2xl shadow-sm print:shadow-none border border-sky-100 print:border-none print-break-inside-avoid">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-4 gap-4 print:mb-2">
                <h4 className="font-bold text-sky-900 flex items-center text-lg print:border-l-4 print:border-sky-500 print:pl-2">
                  📝 Rekap Nilai Akademik
                </h4>

                {/* FILTER DROPDOWNS (Sembunyikan saat cetak) */}
                <div className="print-hide flex flex-col md:flex-row gap-2 w-full md:w-auto">
                  <select
                    value={profileFilterSubject}
                    onChange={(e) => setProfileFilterSubject(e.target.value)}
                    className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-sky-400 outline-none text-sm font-medium text-gray-700 bg-gray-50"
                  >
                    <option value="">Semua Mata Pelajaran</option>
                    {(uniqueSubjectsForStudent as string[]).map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                  </select>

                  <select
                    value={profileFilterSemester}
                    onChange={(e) => setProfileFilterSemester(e.target.value)}
                    className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-sky-400 outline-none text-sm font-medium text-gray-700 bg-gray-50"
                  >
                    <option value="">Semua Semester</option>
                    <option value="Semester 1">Semester 1</option>
                    <option value="Semester 2">Semester 2</option>
                  </select>

                  <select
                    value={profileFilterKetercapaian}
                    onChange={(e) =>
                      setProfileFilterKetercapaian(e.target.value)
                    }
                    className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-sky-400 outline-none text-sm font-medium text-gray-700 bg-gray-50"
                  >
                    <option value="">Semua Status</option>
                    <option value="Tercapai">Tercapai (≥ 70)</option>
                    <option value="Belum Tercapai">
                      Belum Tercapai (&lt; 70)
                    </option>
                  </select>
                </div>
              </div>

              <div className="grid lg:grid-cols-3 gap-6 print:block">
                <div className="lg:col-span-2 overflow-x-auto border border-sky-100 rounded-xl print:border-gray-300 print:rounded-none">
                  {filteredStudentGrades.length === 0 ? (
                    <div className="bg-gray-50 p-6 text-center h-full flex items-center justify-center">
                      <p className="text-gray-500 text-sm">
                        Tidak ada data nilai sesuai filter.
                      </p>
                    </div>
                  ) : (
                    <table className="w-full text-sm text-left">
                      <thead className="bg-sky-50 print:bg-gray-100 text-sky-800 print:text-gray-800 border-b border-sky-100 print:border-gray-300">
                        <tr>
                          <th className="px-5 py-3 font-semibold border-r print:border-gray-300">
                            Mata Pelajaran & Bab
                          </th>
                          <th className="px-5 py-3 font-semibold text-center border-r print:border-gray-300">
                            Semester
                          </th>
                          <th className="px-5 py-3 font-semibold text-center border-r print:border-gray-300">
                            Nilai
                          </th>
                          <th className="px-5 py-3 font-semibold text-center">
                            Status
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 print:divide-gray-300">
                        {filteredStudentGrades.map((grade: any) => (
                          <tr key={grade.id} className="hover:bg-sky-50/30">
                            <td className="px-5 py-2.5 font-medium text-gray-700 border-r print:border-gray-300">
                              {grade.subject}
                              <div className="text-xs text-gray-500 mt-0.5">
                                {grade.chapter}
                              </div>
                            </td>
                            <td className="px-5 py-2.5 text-gray-600 text-center text-xs font-semibold border-r print:border-gray-300">
                              {grade.semester || '-'}
                            </td>
                            <td className="px-5 py-2.5 font-black text-sky-600 print:text-gray-900 text-center text-base border-r print:border-gray-300">
                              {grade.score}
                            </td>
                            <td className="px-5 py-2.5 text-center">
                              {grade.score >= 70 ? (
                                <span className="inline-block px-3 py-1 bg-emerald-100 print:bg-transparent print:text-gray-800 text-emerald-700 text-xs font-bold rounded-lg">
                                  ✓ Tercapai
                                </span>
                              ) : (
                                <span className="inline-block px-3 py-1 bg-red-100 print:bg-transparent print:text-gray-800 text-red-700 text-xs font-bold rounded-lg">
                                  ✗ Belum Tercapai
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>

                {/* GRAFIK PIE NILAI (Sembunyikan saat cetak agar hemat ruang, atau tampilkan dengan ukuran kecil) */}
                <div className="print-hide flex flex-col items-center justify-center border border-sky-100 rounded-xl p-4 lg:col-span-1 bg-white">
                  <h4 className="font-bold text-sky-900 mb-2 flex items-center text-md w-full text-center justify-center">
                    📊 Ketercapaian Nilai
                  </h4>
                  {filteredStudentGrades.length === 0 ? (
                    <div className="w-full p-6 text-center mt-4">
                      <p className="text-gray-400 text-sm">
                        Data tidak tersedia.
                      </p>
                    </div>
                  ) : (
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={studentPieData}
                            cx="50%"
                            cy="50%"
                            labelLine={false}
                            label={({ name, percent }) =>
                              `${(percent * 100).toFixed(0)}%`
                            }
                            outerRadius={80}
                            dataKey="value"
                          >
                            {studentPieData.map(
                              (_entry: any, index: number) => (
                                <Cell
                                  key={`cell-${index}`}
                                  fill={
                                    GRADE_COLORS[index % GRADE_COLORS.length]
                                  }
                                />
                              )
                            )}
                          </Pie>
                          <Tooltip
                            formatter={(value) => [`${value} Materi`, 'Jumlah']}
                            contentStyle={{ borderRadius: '10px' }}
                          />
                          <Legend
                            wrapperStyle={{
                              fontSize: '12px',
                              marginTop: '10px',
                            }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* REKAP ABSENSI */}
            <div className="grid lg:grid-cols-2 gap-6 print:block print:space-y-6 print-break-inside-avoid">
              <div className="bg-white p-6 rounded-2xl shadow-sm print:shadow-none border border-sky-100 print:border-none flex flex-col h-[380px] print:h-auto">
                <h4 className="font-bold text-sky-900 mb-4 flex items-center text-lg print:border-l-4 print:border-sky-500 print:pl-2">
                  📊 Statistik Kehadiran per Semester
                </h4>
                <div className="flex-1 w-full h-full min-h-[250px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={studentAttendanceStats}
                      margin={{ top: 20, right: 0, left: -20, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e0f2fe" />
                      <XAxis dataKey="name" fontSize={12} />
                      <YAxis fontSize={12} allowDecimals={false} />
                      <Tooltip
                        cursor={{ fill: '#f0f9ff' }}
                        contentStyle={{ borderRadius: '10px' }}
                      />
                      <Legend
                        wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }}
                      />
                      <Bar
                        dataKey="Hadir"
                        fill="#38bdf8"
                        radius={[4, 4, 0, 0]}
                      />
                      <Bar
                        dataKey="Izin"
                        fill="#facc15"
                        radius={[4, 4, 0, 0]}
                      />
                      <Bar
                        dataKey="Sakit"
                        fill="#fb923c"
                        radius={[4, 4, 0, 0]}
                      />
                      <Bar
                        dataKey="Alpa"
                        fill="#f87171"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-white p-6 rounded-2xl shadow-sm print:shadow-none border border-sky-100 print:border-none flex flex-col items-center h-[380px] print:h-[280px]">
                <h4 className="font-bold text-sky-900 mb-2 flex items-center text-lg w-full justify-center print:border-l-4 print:border-sky-500 print:pl-2 print:justify-start">
                  🎯 Persentase Total Kehadiran
                </h4>
                <div className="flex-1 w-full h-full min-h-[250px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={studentAttendancePieData}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, percent }) =>
                          `${name} ${(percent * 100).toFixed(0)}%`
                        }
                        outerRadius={100}
                        dataKey="value"
                      >
                        {studentAttendancePieData.map(
                          (_entry: any, index: number) => (
                            <Cell
                              key={`cell-${index}`}
                              fill={COLORS[index % COLORS.length]}
                            />
                          )
                        )}
                      </Pie>
                      <Tooltip
                        formatter={(value) => [`${value} Hari`, 'Total']}
                        contentStyle={{ borderRadius: '10px' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* BUKU PENGHUBUNG & CATATAN */}
            <div className="grid lg:grid-cols-2 gap-6 print:block print:space-y-6 print-break-inside-avoid">
              <div className="print-hide bg-white p-6 rounded-2xl shadow-sm border border-sky-100 h-full mt-0">
                <h4 className="font-bold text-sky-900 mb-4 flex items-center text-lg">
                  📅 Riwayat Kehadiran Terbaru
                </h4>
                {studentData.attendances.length === 0 ? (
                  <div className="bg-gray-50 p-6 rounded-xl text-center border border-dashed border-gray-200">
                    <p className="text-gray-500 text-sm">
                      Belum ada data absensi tercatat.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {studentData.attendances.slice(0, 5).map((att: any) => (
                      <div
                        key={att.id}
                        className="flex justify-between items-center p-3.5 bg-white border border-gray-100 rounded-xl hover:border-sky-200 transition-all"
                      >
                        <span className="text-gray-600 font-medium text-sm">
                          {new Date(att.date).toLocaleDateString('id-ID', {
                            weekday: 'long',
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric',
                          })}
                        </span>
                        <span
                          className={`font-bold px-3 py-1 rounded-lg text-xs tracking-wide ${
                            att.status === 'Hadir'
                              ? 'bg-emerald-100 text-emerald-700'
                              : att.status === 'Sakit'
                              ? 'bg-amber-100 text-amber-700'
                              : att.status === 'Izin'
                              ? 'bg-sky-100 text-sky-700'
                              : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {att.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white p-6 rounded-2xl shadow-sm print:shadow-none border border-sky-100 print:border-none h-full mt-0">
                <h4 className="font-bold text-sky-900 mb-4 flex items-center text-lg print:border-l-4 print:border-sky-500 print:pl-2">
                  📖 Catatan Guru (Buku Penghubung)
                </h4>
                {studentData.incidents.length === 0 ? (
                  <div className="bg-gray-50 print:bg-transparent p-6 rounded-xl text-center border border-dashed border-gray-200 print:border-none">
                    <p className="text-gray-500 text-sm">
                      Tidak ada catatan kejadian sejauh ini.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4 max-h-[300px] overflow-y-auto pr-2 print:max-h-none print:overflow-visible">
                    {studentData.incidents.map((note: any) => (
                      <div
                        key={note.id}
                        className="p-4 bg-amber-50/50 print:bg-white print:border-gray-300 border border-amber-100 border-l-4 border-l-amber-400 rounded-r-xl shadow-sm print:shadow-none"
                      >
                        <div className="flex justify-between items-center mb-1.5">
                          <span className="text-xs font-bold text-amber-800 print:text-gray-600 opacity-80">
                            {new Date(note.date).toLocaleDateString('id-ID')}
                          </span>
                          <span
                            className={`text-xs font-bold px-2 py-0.5 rounded print:border print:border-gray-400 print:bg-white print:text-gray-800 ${
                              note.type === 'Prestasi'
                                ? 'bg-emerald-100 text-emerald-700'
                                : note.type === 'Evaluasi'
                                ? 'bg-red-100 text-red-700'
                                : 'bg-sky-100 text-sky-700'
                            }`}
                          >
                            {note.type || 'Informasi'}
                          </span>
                        </div>
                        <p className="text-sm text-gray-800 print:text-gray-900 leading-relaxed font-medium">
                          {note.description || note.note}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* AREA TANDA TANGAN (Hanya muncul saat di-Print PDF) */}
            <div className="hidden print:flex justify-between items-end mt-16 px-8 pt-8">
              <div className="text-center">
                <p className="text-sm text-gray-800 mb-20 font-semibold">
                  Mengetahui,
                  <br />
                  Orang Tua / Wali Siswa
                </p>
                <p className="font-bold border-b border-gray-800 min-w-[180px] inline-block"></p>
              </div>
              <div className="text-center">
                <p className="text-sm text-gray-800 mb-20 font-semibold">
                  Wali Kelas,
                </p>
                <p className="font-bold border-b border-gray-800 min-w-[180px] inline-block"></p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FOOTER BAWAH (Sembunyikan saat cetak) */}
      <footer className="print-hide mt-8 pb-8 text-center border-t border-sky-100 pt-8">
        <p className="font-bold text-gray-800 text-lg mb-1">
          Portal Akademik Siswa
        </p>
        <p className="font-thin text-gray-500 text-sm tracking-wide">
          Developed with🔥by Akhmad Said ©2026
        </p>
      </footer>
    </div>
  );
}
