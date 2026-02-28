import { useState, useEffect, useMemo } from 'react';
import { supabase } from '../supabaseClient';
import { useNavigate } from 'react-router-dom';
import logoKalper from '../assets/logokalper.png';

export default function RekapPDF() {
  const [students, setStudents] = useState<any[]>([]);

  // State untuk Tab (Mode Tampilan)
  const [viewMode, setViewMode] = useState<'individu' | 'bulanan' | 'semester'>(
    'individu'
  );

  // ================= STATE UNTUK KOP SURAT SEKOLAH =================
  const [schoolGov, setSchoolGov] = useState('Pemerintah Provinsi Pendidikan');
  const [schoolName, setSchoolName] = useState('SMA Nusantara Kalper');
  const [schoolAddress, setSchoolAddress] = useState(
    'Jl. Pendidikan No. 123, Kec. Cerdas, Kota Belajar, Kode Pos 12345'
  );
  const [schoolContact, setSchoolContact] = useState(
    'Telp: (021) 1234567 | Website: www.smanusantara.sch.id | Email: info@smanusantara.sch.id'
  );
  const [customLogoUrl, setCustomLogoUrl] = useState<string | null>(null); // State untuk Logo Custom

  // ================= STATE UNTUK PEJABAT (TANDA TANGAN) =================
  // Wali Kelas
  const [teacherName, setTeacherName] = useState('');
  const [teacherDegree, setTeacherDegree] = useState('');
  const [teacherNip, setTeacherNip] = useState('');

  // Kepala Sekolah
  const [principalName, setPrincipalName] = useState('');
  const [principalDegree, setPrincipalDegree] = useState('');
  const [principalNip, setPrincipalNip] = useState('');

  // ================= STATE UNTUK REKAP INDIVIDU =================
  const [selectedStudent, setSelectedStudent] = useState<any>(null);
  const [attendances, setAttendances] = useState<any[]>([]);
  const [grades, setGrades] = useState<any[]>([]);
  const [notes, setNotes] = useState<any[]>([]);

  // ================= STATE UNTUK REKAP KELAS =================
  const [selectedMonth, setSelectedMonth] = useState(
    new Date().toISOString().slice(0, 7)
  );
  const [selectedYear, setSelectedYear] = useState(
    new Date().getFullYear().toString()
  );
  const [selectedSemester, setSelectedSemester] = useState('Ganjil');
  const [classRekapData, setClassRekapData] = useState<any[]>([]);

  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    fetchStudents();
  }, []);

  useEffect(() => {
    if (viewMode !== 'individu' && students.length > 0) {
      generateClassRecap();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode, selectedMonth, selectedYear, selectedSemester, students]);

  const fetchStudents = async () => {
    const { data, error } = await supabase
      .from('students')
      .select('*')
      .order('name', { ascending: true });

    if (!error && data) {
      setStudents(data);
    }
  };

  // FUNGSI UNTUK REKAP INDIVIDU
  const fetchStudentData = async (studentId: string) => {
    setLoading(true);
    const student = students.find((s) => s.id === studentId);
    setSelectedStudent(student);

    try {
      const { data: attData } = await supabase
        .from('attendances')
        .select('*')
        .eq('student_id', studentId)
        .order('created_at', { ascending: true });

      // FILTER ANTI-DUPLIKAT
      const uniqueAttsMap = new Map();
      (attData || []).forEach((att) => {
        uniqueAttsMap.set(att.date, att);
      });
      setAttendances(Array.from(uniqueAttsMap.values()));

      const { data: gradeData } = await supabase
        .from('grades')
        .select('*')
        .eq('student_id', studentId)
        .order('subject', { ascending: true });
      setGrades(gradeData || []);

      const { data: noteData } = await supabase
        .from('incidents')
        .select('*')
        .eq('student_id', studentId)
        .order('date', { ascending: false });
      setNotes(noteData || []);
    } catch (error) {
      console.error('Gagal mengambil data:', error);
    } finally {
      setLoading(false);
    }
  };

  // FUNGSI UNTUK REKAP KELAS (BULAN & SEMESTER)
  const generateClassRecap = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('attendances')
        .select('*, created_at')
        .order('created_at', { ascending: true });

      if (viewMode === 'bulanan') {
        const [year, month] = selectedMonth.split('-');
        const lastDay = new Date(parseInt(year), parseInt(month), 0).getDate();

        query = query
          .gte('date', `${selectedMonth}-01`)
          .lte('date', `${selectedMonth}-${lastDay}T23:59:59.999Z`);
      } else if (viewMode === 'semester') {
        if (selectedSemester === 'Ganjil') {
          query = query
            .gte('date', `${selectedYear}-07-01`)
            .lte('date', `${selectedYear}-12-31T23:59:59.999Z`);
        } else {
          query = query
            .gte('date', `${selectedYear}-01-01`)
            .lte('date', `${selectedYear}-06-30T23:59:59.999Z`);
        }
      }

      const { data, error } = await query;
      if (error) throw error;

      // FILTER ANTI-DUPLIKAT
      const uniqueAttsMap = new Map();
      (data || []).forEach((att) => {
        uniqueAttsMap.set(`${att.student_id}_${att.date}`, att);
      });
      const deduplicatedData = Array.from(uniqueAttsMap.values());

      const summary = students.map((student) => {
        const studentAtts = deduplicatedData.filter(
          (a) => a.student_id === student.id
        );

        const dailyRecord: { [key: number]: string } = {};

        if (viewMode === 'bulanan') {
          studentAtts.forEach((att: any) => {
            if (att.date && att.status) {
              let day = -1;
              const dateStr = String(att.date);
              const dateObj = new Date(dateStr);

              if (!isNaN(dateObj.getTime())) {
                day = dateObj.getDate();
              } else {
                const matchIso = dateStr.match(
                  /(\d{4})[-/](\d{1,2})[-/](\d{1,2})/
                );
                const matchCustom = dateStr.match(
                  /(\d{1,2})[-/](\d{1,2})[-/](\d{4})/
                );

                if (matchIso) day = parseInt(matchIso[3], 10);
                else if (matchCustom) day = parseInt(matchCustom[1], 10);
              }

              if (day >= 1 && day <= 31) {
                const firstChar = String(att.status)
                  .trim()
                  .toUpperCase()
                  .charAt(0);
                dailyRecord[day] = firstChar;
              }
            }
          });
        }

        return {
          ...student,
          H: studentAtts.filter(
            (a: any) => String(a.status).toUpperCase() === 'HADIR'
          ).length,
          S: studentAtts.filter(
            (a: any) => String(a.status).toUpperCase() === 'SAKIT'
          ).length,
          I: studentAtts.filter(
            (a: any) => String(a.status).toUpperCase() === 'IZIN'
          ).length,
          A: studentAtts.filter(
            (a: any) =>
              String(a.status).toUpperCase() === 'ALPA' ||
              String(a.status).toUpperCase() === 'ALPHA'
          ).length,
          daily: dailyRecord,
        };
      });

      setClassRekapData(summary);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  // FUNGSI UPLOAD LOGO CUSTOM
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setCustomLogoUrl(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const countAttendance = (status: string) => {
    return attendances.filter(
      (a) =>
        String(a.status).toUpperCase() === status.toUpperCase() ||
        (status === 'Alpa' && String(a.status).toUpperCase() === 'ALPHA')
    ).length;
  };

  const formatMonthText = (yyyyMM: string) => {
    if (!yyyyMM) return '';
    const [year, month] = yyyyMM.split('-');
    const months = [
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
      'Desember',
    ];
    return `${months[parseInt(month) - 1]} ${year}`;
  };

  const getDaysInMonth = (yyyyMM: string) => {
    if (!yyyyMM) return [];
    const [year, month] = yyyyMM.split('-');
    const days = new Date(parseInt(year), parseInt(month), 0).getDate();
    return Array.from({ length: days }, (_, i) => i + 1);
  };

  const daysArray = viewMode === 'bulanan' ? getDaysInMonth(selectedMonth) : [];

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-8 print:p-0 print:max-w-none print:w-full">
      <style>
        {`
          @media print {
            @page {
              size: ${viewMode === 'bulanan' ? 'landscape' : 'portrait'};
              margin: 1cm;
            }
            body {
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
              background-color: white !important;
            }
            .print-hide { display: none !important; }
            .print-break-inside-avoid { page-break-inside: avoid; }
            .print-shadow-none {
              box-shadow: none !important;
              border: 1px solid #e0f2fe !important;
            }
          }
        `}
      </style>

      {/* ================= AREA KONTROL (TIDAK TERCETAK) ================= */}
      <div className="print:hidden">
        <div className="flex justify-between items-center mb-6 bg-white p-4 rounded-xl shadow-sm border border-gray-100">
          <div>
            <h2 className="text-xl font-bold text-gray-800">
              Rekap & Download PDF
            </h2>
            <p className="text-sm text-gray-500 mt-1">
              Pilih jenis laporan dan atur format cetak
            </p>
          </div>
          <button
            onClick={() => navigate('/guru')}
            className="text-gray-600 hover:text-gray-900 bg-gray-100 px-4 py-2 rounded-lg text-sm font-medium transition-colors"
          >
            Kembali
          </button>
        </div>

        <div className="flex flex-wrap gap-2 mb-6 border-b border-gray-200">
          {[
            { id: 'individu', label: '👤 Rekap Individu' },
            { id: 'bulanan', label: '📅 Rekap Kelas (Bulanan)' },
            { id: 'semester', label: '🎓 Rekap Kelas (Semester)' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setViewMode(tab.id as any)}
              className={`px-4 py-3 text-sm font-bold border-b-2 transition-colors ${
                viewMode === tab.id
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="bg-white p-4 md:p-6 rounded-xl shadow-sm border border-gray-100 mb-8 space-y-6">
          {/* ================= FORM PENGATURAN KOP SURAT ================= */}
          <div className="pb-6 border-b border-gray-100">
            <h3 className="text-sm font-bold text-gray-700 mb-3 flex items-center gap-2">
              🏢 Informasi Sekolah{' '}
              <span className="text-xs text-gray-400 font-normal">
                (Untuk Kop Surat PDF)
              </span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-5">
              <input
                type="text"
                value={schoolGov}
                onChange={(e) => setSchoolGov(e.target.value)}
                placeholder="Instansi (Contoh: Pemerintah Provinsi Pendidikan)"
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm font-medium text-gray-700"
              />
              <input
                type="text"
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                placeholder="Nama Sekolah (Contoh: SMA Nusantara Kalper)"
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm font-medium text-gray-700"
              />
              <input
                type="text"
                value={schoolAddress}
                onChange={(e) => setSchoolAddress(e.target.value)}
                placeholder="Alamat Lengkap"
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm font-medium text-gray-700"
              />
              <input
                type="text"
                value={schoolContact}
                onChange={(e) => setSchoolContact(e.target.value)}
                placeholder="Kontak (Telp, Website, Email)"
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm font-medium text-gray-700"
              />
            </div>

            {/* Input Tambahan: Logo Custom */}
            <div className="bg-blue-50/50 p-4 rounded-lg border border-blue-100">
              <label className="block text-xs font-bold text-gray-600 mb-2">
                Upload Logo Sekolah (Opsional)
              </label>
              <div className="flex flex-wrap items-center gap-4">
                <div className="w-14 h-14 border border-gray-200 rounded-lg p-1 bg-white flex items-center justify-center flex-shrink-0 shadow-sm">
                  <img
                    src={customLogoUrl || logoKalper}
                    alt="Logo Preview"
                    className="w-full h-full object-contain"
                  />
                </div>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  className="text-sm text-gray-600 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-blue-600 file:text-white hover:file:bg-blue-700 cursor-pointer outline-none transition-colors"
                />
                {customLogoUrl && (
                  <button
                    onClick={() => setCustomLogoUrl(null)}
                    className="text-xs text-red-500 hover:text-red-700 font-bold underline"
                  >
                    Hapus Logo / Gunakan Default
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* ================= FORM PENGATURAN TANDA TANGAN ================= */}
          <div className="pb-6 border-b border-gray-100 space-y-6">
            {/* Input Wali Kelas */}
            <div>
              <h3 className="text-sm font-bold text-gray-700 mb-3 flex items-center gap-2">
                👩‍🏫 Informasi Wali Kelas{' '}
                <span className="text-xs text-gray-400 font-normal">
                  (Untuk Tanda Tangan)
                </span>
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <input
                  type="text"
                  value={teacherName}
                  onChange={(e) => setTeacherName(e.target.value)}
                  placeholder="Nama Lengkap (Contoh: Budi Santoso)"
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm font-medium text-gray-700"
                />
                <input
                  type="text"
                  value={teacherDegree}
                  onChange={(e) => setTeacherDegree(e.target.value)}
                  placeholder="Gelar (Contoh: S.Pd.)"
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm font-medium text-gray-700"
                />
                <input
                  type="text"
                  value={teacherNip}
                  onChange={(e) => setTeacherNip(e.target.value)}
                  placeholder="NIP (Kosongkan jika tidak ada)"
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm font-medium text-gray-700"
                />
              </div>
            </div>

            {/* Input Kepala Sekolah */}
            <div>
              <h3 className="text-sm font-bold text-gray-700 mb-3 flex items-center gap-2">
                🏫 Informasi Kepala Sekolah{' '}
                <span className="text-xs text-gray-400 font-normal">
                  (Untuk Tanda Tangan)
                </span>
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <input
                  type="text"
                  value={principalName}
                  onChange={(e) => setPrincipalName(e.target.value)}
                  placeholder="Nama Lengkap (Contoh: Ahmad Suyudi)"
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm font-medium text-gray-700"
                />
                <input
                  type="text"
                  value={principalDegree}
                  onChange={(e) => setPrincipalDegree(e.target.value)}
                  placeholder="Gelar (Contoh: M.Pd.)"
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm font-medium text-gray-700"
                />
                <input
                  type="text"
                  value={principalNip}
                  onChange={(e) => setPrincipalNip(e.target.value)}
                  placeholder="NIP (Kosongkan jika tidak ada)"
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm font-medium text-gray-700"
                />
              </div>
            </div>
          </div>

          {/* ================= FILTER BERDASARKAN MODE ================= */}
          {viewMode === 'individu' && (
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">
                Pilih Siswa (Rapor Individu)
              </label>
              <div className="flex flex-col md:flex-row gap-4">
                <select
                  onChange={(e) => fetchStudentData(e.target.value)}
                  className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm font-medium text-gray-700"
                  defaultValue=""
                >
                  <option value="" disabled>
                    -- Pilih Siswa --
                  </option>
                  {students.map((student) => (
                    <option key={student.id} value={student.id}>
                      {student.name} - {student.class_name}
                    </option>
                  ))}
                </select>
                <button
                  onClick={handlePrint}
                  disabled={!selectedStudent || loading}
                  className="bg-green-600 hover:bg-green-700 text-white font-bold py-3 px-6 rounded-lg transition-colors disabled:bg-green-300 shadow-sm whitespace-nowrap"
                >
                  🖨️ Cetak PDF
                </button>
              </div>
            </div>
          )}

          {viewMode === 'bulanan' && (
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">
                Pilih Bulan
              </label>
              <div className="flex flex-col md:flex-row gap-4">
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm font-medium text-gray-700"
                />
                <button
                  onClick={handlePrint}
                  disabled={loading || students.length === 0}
                  className="bg-green-600 hover:bg-green-700 text-white font-bold py-3 px-6 rounded-lg transition-colors disabled:bg-green-300 shadow-sm whitespace-nowrap"
                >
                  🖨️ Cetak PDF (Landscape)
                </button>
              </div>
            </div>
          )}

          {viewMode === 'semester' && (
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">
                Pilih Tahun & Semester
              </label>
              <div className="flex flex-col md:flex-row gap-4">
                <input
                  type="number"
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  placeholder="Tahun"
                  className="w-full md:w-32 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm font-medium text-gray-700"
                />
                <select
                  value={selectedSemester}
                  onChange={(e) => setSelectedSemester(e.target.value)}
                  className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm font-medium text-gray-700"
                >
                  <option value="Ganjil">Ganjil (Juli - Desember)</option>
                  <option value="Genap">Genap (Januari - Juni)</option>
                </select>
                <button
                  onClick={handlePrint}
                  disabled={loading || students.length === 0}
                  className="bg-green-600 hover:bg-green-700 text-white font-bold py-3 px-6 rounded-lg transition-colors disabled:bg-green-300 shadow-sm whitespace-nowrap"
                >
                  🖨️ Cetak PDF
                </button>
              </div>
            </div>
          )}

          {loading && (
            <p className="text-sm text-blue-600 mt-3 italic font-semibold animate-pulse">
              Memuat data laporan...
            </p>
          )}
        </div>
      </div>

      {/* ================= AREA TERCETAK ================= */}

      {/* --- REKAP INDIVIDU --- */}
      {viewMode === 'individu' && selectedStudent && !loading && (
        <div className="bg-white p-8 rounded-xl shadow-sm border border-gray-100 print:shadow-none print:border-none print:p-0">
          {/* === KOP SURAT DINAMIS (Hanya muncul saat di-Print) === */}
          <div className="hidden print:flex items-center border-b-4 border-gray-900 pb-4 mb-6">
            <img
              src={customLogoUrl || logoKalper}
              alt="Logo Sekolah"
              className="w-24 h-24 object-contain"
            />
            <div className="flex-1 text-center">
              <h1 className="text-lg font-bold text-gray-900 uppercase tracking-widest">
                {schoolGov}
              </h1>
              <h2 className="text-2xl font-black text-gray-900 uppercase tracking-wider mt-1">
                {schoolName}
              </h2>
              <p className="text-xs text-gray-700 mt-1">{schoolAddress}</p>
              <p className="text-xs text-gray-700">{schoolContact}</p>
            </div>
            <div className="w-24"></div>{' '}
            {/* Penyeimbang agar teks benar-benar di tengah */}
          </div>

          <div className="text-center mb-6 print:mt-2">
            <h1 className="text-2xl font-bold text-gray-900 uppercase tracking-wider print:text-xl">
              Laporan Perkembangan Siswa
            </h1>
            <p className="text-gray-600 mt-1">Tahun Ajaran 2025/2026</p>
          </div>

          <div className="flex items-center gap-6 mb-8">
            <div className="w-24 h-32 bg-gray-100 border-2 border-gray-300 rounded-md overflow-hidden flex items-center justify-center flex-shrink-0">
              {selectedStudent.photo_url ? (
                <img
                  src={selectedStudent.photo_url}
                  alt="Foto"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-gray-400 text-xs">Foto 3x4</span>
              )}
            </div>
            <div>
              <table className="text-sm">
                <tbody>
                  <tr>
                    <td className="py-1 font-bold text-gray-700 w-32">
                      Nama Lengkap
                    </td>
                    <td className="py-1">
                      :{' '}
                      <span className="font-bold text-gray-900 text-base">
                        {selectedStudent.name}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1 font-bold text-gray-700">NIS</td>
                    <td className="py-1 text-gray-800">
                      : {selectedStudent.nis || '-'}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1 font-bold text-gray-700">Kelas</td>
                    <td className="py-1 text-gray-800">
                      : {selectedStudent.class_name || '-'}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1 font-bold text-gray-700">
                      Tanggal Cetak
                    </td>
                    <td className="py-1 text-gray-800">
                      :{' '}
                      {new Date().toLocaleDateString('id-ID', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      })}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="mb-8">
            <h3 className="text-lg font-bold text-gray-800 mb-3 bg-gray-100 px-3 py-1 rounded border-l-4 border-blue-600 print:bg-transparent print:border-b-2 print:border-l-0 print:border-gray-800 print:px-0">
              A. Rekap Kehadiran
            </h3>
            <div className="grid grid-cols-4 gap-4 text-center">
              <div className="border border-gray-300 rounded-lg p-3">
                <p className="text-gray-500 text-xs font-bold uppercase">
                  Hadir
                </p>
                <p className="text-2xl font-bold text-green-600">
                  {countAttendance('Hadir')}
                </p>
              </div>
              <div className="border border-gray-300 rounded-lg p-3">
                <p className="text-gray-500 text-xs font-bold uppercase">
                  Sakit
                </p>
                <p className="text-2xl font-bold text-yellow-600">
                  {countAttendance('Sakit')}
                </p>
              </div>
              <div className="border border-gray-300 rounded-lg p-3">
                <p className="text-gray-500 text-xs font-bold uppercase">
                  Izin
                </p>
                <p className="text-2xl font-bold text-blue-600">
                  {countAttendance('Izin')}
                </p>
              </div>
              <div className="border border-gray-300 rounded-lg p-3">
                <p className="text-gray-500 text-xs font-bold uppercase">
                  Alpa
                </p>
                <p className="text-2xl font-bold text-red-600">
                  {countAttendance('Alpa')}
                </p>
              </div>
            </div>
          </div>

          <div className="mb-8 print-break-inside-avoid">
            <h3 className="text-lg font-bold text-gray-800 mb-3 bg-gray-100 px-3 py-1 rounded border-l-4 border-blue-600 print:bg-transparent print:border-b-2 print:border-l-0 print:border-gray-800 print:px-0">
              B. Capaian Nilai Akademik
            </h3>
            {grades.length === 0 ? (
              <p className="text-sm text-gray-500 italic">
                Belum ada data nilai tercatat.
              </p>
            ) : (
              <table className="w-full border-collapse border border-gray-300 text-sm">
                <thead>
                  <tr className="bg-gray-100 print:bg-gray-200">
                    <th className="border border-gray-300 py-2 px-3 text-left">
                      Mata Pelajaran
                    </th>
                    <th className="border border-gray-300 py-2 px-3 text-left">
                      Tujuan Pembelajaran / Bab
                    </th>
                    <th className="border border-gray-300 py-2 px-3 text-center w-24">
                      Nilai
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {grades.map((grade, idx) => (
                    <tr key={idx}>
                      <td className="border border-gray-300 py-2 px-3 font-semibold">
                        {grade.subject}
                      </td>
                      <td className="border border-gray-300 py-2 px-3 text-gray-700">
                        {grade.chapter}
                      </td>
                      <td
                        className={`border border-gray-300 py-2 px-3 text-center font-bold ${
                          grade.score >= 70 ? 'text-gray-900' : 'text-red-600'
                        }`}
                      >
                        {grade.score}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="mb-12 print-break-inside-avoid">
            <h3 className="text-lg font-bold text-gray-800 mb-3 bg-gray-100 px-3 py-1 rounded border-l-4 border-blue-600 print:bg-transparent print:border-b-2 print:border-l-0 print:border-gray-800 print:px-0">
              C. Catatan Guru (Buku Penghubung)
            </h3>
            {notes.length === 0 ? (
              <p className="text-sm text-gray-500 italic">
                Belum ada catatan khusus.
              </p>
            ) : (
              <ul className="space-y-3">
                {notes.map((note, idx) => (
                  <li
                    key={idx}
                    className="border border-gray-200 print:border-gray-300 rounded-lg p-3 text-sm"
                  >
                    <div className="flex justify-between mb-1">
                      <span
                        className={`text-xs font-bold px-2 py-0.5 rounded print:border print:border-gray-400 print:bg-transparent print:text-gray-800 ${
                          note.type === 'Prestasi'
                            ? 'bg-green-100 text-green-700'
                            : note.type === 'Evaluasi'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-blue-100 text-blue-700'
                        }`}
                      >
                        {note.type || 'Informasi'}
                      </span>
                      <span className="text-gray-500 text-xs">
                        {new Date(note.date).toLocaleDateString('id-ID')}
                      </span>
                    </div>
                    <p className="text-gray-800 print:text-gray-900 mt-2">
                      {note.description || note.note}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* === TANDA TANGAN (INDIVIDU) === */}
          <div className="hidden print:block mt-16 print-break-inside-avoid">
            {/* Baris Atas: Orang Tua & Wali Kelas */}
            <div className="flex justify-between items-end px-8 mb-16">
              <div className="text-center">
                <p className="text-sm text-gray-700 mb-20 font-semibold">
                  Mengetahui,
                  <br />
                  Orang Tua / Wali Siswa
                </p>
                <p className="font-bold border-b border-gray-800 min-w-[180px] inline-block"></p>
              </div>
              <div className="text-center">
                <p className="text-sm text-gray-700 mb-20 font-semibold">
                  Wali Kelas,
                </p>
                <div className="font-bold border-b border-gray-800 min-w-[180px] inline-block px-2">
                  {teacherName
                    ? `${teacherName}${
                        teacherDegree ? `, ${teacherDegree}` : ''
                      }`
                    : '........................................'}
                </div>
                {teacherNip && (
                  <p className="text-sm text-gray-800 mt-1">
                    NIP. {teacherNip}
                  </p>
                )}
              </div>
            </div>

            {/* Baris Bawah: Kepala Sekolah (Tengah) */}
            <div className="flex justify-center items-end">
              <div className="text-center">
                <p className="text-sm text-gray-700 mb-20 font-semibold">
                  Mengetahui,
                  <br />
                  Kepala Sekolah
                </p>
                <div className="font-bold border-b border-gray-800 min-w-[200px] inline-block px-2">
                  {principalName
                    ? `${principalName}${
                        principalDegree ? `, ${principalDegree}` : ''
                      }`
                    : '........................................'}
                </div>
                {principalNip && (
                  <p className="text-sm text-gray-800 mt-1">
                    NIP. {principalNip}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* --- REKAP KELAS (BULAN & SEMESTER) --- */}
      {(viewMode === 'bulanan' || viewMode === 'semester') &&
        classRekapData.length > 0 &&
        !loading && (
          <div className="bg-white p-4 md:p-8 rounded-xl shadow-sm border border-gray-100 print:shadow-none print:border-none print:p-0 overflow-x-auto">
            {/* === KOP SURAT DINAMIS (Hanya muncul saat di-Print) === */}
            <div className="hidden print:flex items-center border-b-4 border-gray-900 pb-4 mb-6">
              <img
                src={customLogoUrl || logoKalper}
                alt="Logo Sekolah"
                className="w-24 h-24 object-contain"
              />
              <div className="flex-1 text-center">
                <h1 className="text-lg font-bold text-gray-900 uppercase tracking-widest">
                  {schoolGov}
                </h1>
                <h2 className="text-2xl font-black text-gray-900 uppercase tracking-wider mt-1">
                  {schoolName}
                </h2>
                <p className="text-xs text-gray-700 mt-1">{schoolAddress}</p>
                <p className="text-xs text-gray-700">{schoolContact}</p>
              </div>
              <div className="w-24"></div> {/* Penyeimbang */}
            </div>

            <div className="text-center mb-6 print:mt-2">
              <h1 className="text-xl md:text-2xl font-bold text-gray-900 uppercase tracking-wider print:text-xl">
                {viewMode === 'bulanan'
                  ? 'Daftar Hadir Siswa (Bulanan)'
                  : 'Rekap Kehadiran Semester'}
              </h1>
              <p className="text-gray-700 mt-1 font-semibold">
                {viewMode === 'bulanan'
                  ? `Bulan: ${formatMonthText(selectedMonth)}`
                  : `Semester ${selectedSemester} - Tahun Ajaran ${selectedYear}/${
                      parseInt(selectedYear) + 1
                    }`}
              </p>
            </div>

            <div className="min-w-max">
              <table className="w-full border-collapse border border-gray-400 mb-8">
                <thead>
                  <tr className="bg-gray-200 print:bg-gray-300">
                    <th
                      className="border border-gray-400 py-2 px-2 w-8 text-center text-gray-800 font-bold text-[10px] md:text-xs"
                      rowSpan={2}
                    >
                      No
                    </th>
                    <th
                      className="border border-gray-400 py-2 px-2 min-w-[120px] text-left text-gray-800 font-bold text-[10px] md:text-xs"
                      rowSpan={2}
                    >
                      Nama Siswa
                    </th>

                    {viewMode === 'bulanan' && (
                      <th
                        className="border border-gray-400 py-1 px-1 text-center text-gray-800 font-bold text-[10px] md:text-xs"
                        colSpan={daysArray.length}
                      >
                        Tanggal
                      </th>
                    )}

                    <th
                      className="border border-gray-400 py-1 px-1 text-center text-gray-800 font-bold text-[10px] md:text-xs"
                      colSpan={4}
                    >
                      Jumlah
                    </th>
                  </tr>
                  <tr className="bg-gray-100 print:bg-gray-200">
                    {viewMode === 'bulanan' &&
                      daysArray.map((day) => (
                        <th
                          key={day}
                          className="border border-gray-400 py-1 px-1 text-center text-gray-800 font-bold text-[9px] w-5"
                        >
                          {day}
                        </th>
                      ))}
                    <th className="border border-gray-400 py-1 px-1 text-center text-green-700 font-bold text-[10px] md:text-xs w-6">
                      H
                    </th>
                    <th className="border border-gray-400 py-1 px-1 text-center text-yellow-700 font-bold text-[10px] md:text-xs w-6">
                      S
                    </th>
                    <th className="border border-gray-400 py-1 px-1 text-center text-blue-700 font-bold text-[10px] md:text-xs w-6">
                      I
                    </th>
                    <th className="border border-gray-400 py-1 px-1 text-center text-red-700 font-bold text-[10px] md:text-xs w-6">
                      A
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {classRekapData.map((s, idx) => (
                    <tr key={s.id} className="hover:bg-gray-50">
                      <td className="border border-gray-400 py-1 px-2 text-center font-medium text-gray-700 text-[10px] md:text-xs">
                        {idx + 1}
                      </td>
                      <td className="border border-gray-400 py-1 px-2 font-semibold text-gray-900 text-[10px] md:text-xs whitespace-nowrap line-clamp-1">
                        {s.name}
                      </td>

                      {viewMode === 'bulanan' &&
                        daysArray.map((day) => {
                          const status = s.daily[day];
                          return (
                            <td
                              key={day}
                              className="border border-gray-400 py-1 px-0 text-center font-bold text-[10px]"
                            >
                              {status === 'H' ? (
                                <span className="text-green-600">✔</span>
                              ) : status === 'S' ? (
                                <span className="text-yellow-600">S</span>
                              ) : status === 'I' ? (
                                <span className="text-blue-600">I</span>
                              ) : status === 'A' ? (
                                <span className="text-red-600">A</span>
                              ) : (
                                <span></span>
                              )}
                            </td>
                          );
                        })}

                      <td className="border border-gray-400 py-1 px-1 text-center font-bold text-green-600 text-[10px] md:text-xs">
                        {s.H}
                      </td>
                      <td className="border border-gray-400 py-1 px-1 text-center font-bold text-yellow-600 text-[10px] md:text-xs">
                        {s.S}
                      </td>
                      <td className="border border-gray-400 py-1 px-1 text-center font-bold text-blue-600 text-[10px] md:text-xs">
                        {s.I}
                      </td>
                      <td className="border border-gray-400 py-1 px-1 text-center font-bold text-red-600 text-[10px] md:text-xs">
                        {s.A}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* === KETERANGAN & TANDA TANGAN (KELAS) === */}
            <div className="mt-6 print-break-inside-avoid">
              {/* Kotak Keterangan */}
              <div className="text-[10px] md:text-xs text-gray-600 border border-gray-300 p-2 rounded bg-gray-50 w-fit mb-8 print:mb-12">
                <p className="font-bold mb-1">Keterangan:</p>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                  <p>
                    <span className="font-bold text-green-600">✔</span> : Hadir
                  </p>
                  <p>
                    <span className="font-bold text-yellow-600">S</span> : Sakit
                  </p>
                  <p>
                    <span className="font-bold text-blue-600">I</span> : Izin
                  </p>
                  <p>
                    <span className="font-bold text-red-600">A</span> : Alpa
                  </p>
                </div>
              </div>

              {/* Tanda Tangan: Kepala Sekolah (Kiri) & Wali Kelas (Kanan) */}
              <div className="hidden print:flex justify-between items-end px-12 mt-8">
                <div className="text-center">
                  <p className="text-xs md:text-sm text-gray-700 mb-20 font-semibold">
                    Mengetahui,
                    <br />
                    Kepala Sekolah
                  </p>
                  <div className="font-bold border-b border-gray-800 min-w-[180px] inline-block px-2">
                    {principalName
                      ? `${principalName}${
                          principalDegree ? `, ${principalDegree}` : ''
                        }`
                      : '........................................'}
                  </div>
                  {principalNip && (
                    <p className="text-xs text-gray-800 mt-1">
                      NIP. {principalNip}
                    </p>
                  )}
                </div>

                <div className="text-center">
                  <p className="text-xs md:text-sm text-gray-700 mb-20 font-semibold">
                    Wali Kelas,
                  </p>
                  <div className="font-bold border-b border-gray-800 min-w-[180px] inline-block px-2">
                    {teacherName
                      ? `${teacherName}${
                          teacherDegree ? `, ${teacherDegree}` : ''
                        }`
                      : '........................................'}
                  </div>
                  {teacherNip && (
                    <p className="text-xs text-gray-800 mt-1">
                      NIP. {teacherNip}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
    </div>
  );
}
