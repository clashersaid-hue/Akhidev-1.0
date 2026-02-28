import { useState, useEffect, useMemo } from 'react';
import { supabase } from '../supabaseClient';
import { useNavigate } from 'react-router-dom';
import { FileDown, Printer } from 'lucide-react';

interface Student {
  id: string;
  name: string;
  nis?: string;
  class_name: string;
  photo_url?: string;
}

interface Grade {
  id: string;
  subject: string;
  chapter: string;
  semester?: string;
  score: number;
  student_id: string;
  students: {
    name: string;
    class_name: string;
  };
}

export default function RekapNilai() {
  const navigate = useNavigate();
  const [students, setStudents] = useState<Student[]>([]);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [loading, setLoading] = useState(false);

  // State untuk Tab & Filter Utama
  const [viewMode, setViewMode] = useState<'individu' | 'semua'>('individu');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedSemester, setSelectedSemester] = useState('Semua');

  // State untuk Filter Checkbox Mata Pelajaran
  const [checkedSubjects, setCheckedSubjects] = useState<string[]>([]);

  // State untuk Tanda Tangan Cetak PDF
  const [kepalaSekolahName, setKepalaSekolahName] = useState('');
  const [kepalaSekolahNip, setKepalaSekolahNip] = useState('');
  const [waliKelasName, setWaliKelasName] = useState('');
  const [waliKelasNip, setWaliKelasNip] = useState('');

  // Fetch daftar siswa di awal
  useEffect(() => {
    const fetchStudents = async () => {
      const { data, error } = await supabase
        .from('students')
        .select('*')
        .order('name', { ascending: true });

      if (error) console.error('Error fetching students:', error.message);
      if (data) setStudents(data);
    };
    fetchStudents();
  }, []);

  // Fetch data nilai berdasarkan filter atas
  const fetchGrades = async () => {
    setLoading(true);
    let query = supabase
      .from('grades')
      .select('*, students!inner(name, class_name)')
      .order('subject', { ascending: true })
      .order('chapter', { ascending: true });

    if (viewMode === 'individu' && selectedStudentId) {
      query = query.eq('student_id', selectedStudentId);
    } else if (viewMode === 'semua' && selectedClass) {
      query = query.eq('students.class_name', selectedClass);
    } else if (viewMode === 'semua' && !selectedClass) {
      // Ambil semua jika tidak pilih kelas
    } else {
      setGrades([]);
      setLoading(false);
      return;
    }

    // Filter by Semester di DB (jika tidak "Semua")
    if (selectedSemester !== 'Semua') {
      query = query.eq('semester', selectedSemester);
    }

    const { data, error } = await query;
    if (error) {
      console.error('Error fetching grades:', error);
      setGrades([]);
    } else {
      setGrades(data || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchGrades();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode, selectedStudentId, selectedClass, selectedSemester]);

  // Efek untuk mengumpulkan mapel unik & reset checkbox
  const uniqueSubjects = useMemo(() => {
    return Array.from(new Set(grades.map((g) => g.subject))).sort();
  }, [grades]);

  useEffect(() => {
    // Saat data baru difetch, otomatis ceklis semua mapel
    setCheckedSubjects(uniqueSubjects);
  }, [uniqueSubjects]);

  // 1. Data yang sudah difilter berdasarkan centang mapel
  const filteredGrades = useMemo(() => {
    return grades.filter((g) => checkedSubjects.includes(g.subject));
  }, [grades, checkedSubjects]);

  // 2. Data Kalkulasi untuk Mode "Semua Siswa" (Matriks) MENGGUNAKAN DATA FILTER
  const classMatrixData = useMemo(() => {
    if (viewMode !== 'semua') return { columns: [], rows: [] };

    // Dapatkan kombinasi unik Mapel & Bab untuk header kolom
    const colsSet = new Set<string>();
    filteredGrades.forEach((g) =>
      colsSet.add(`${g.subject} - Bab ${g.chapter}`)
    );
    const columns = Array.from(colsSet).sort();

    // Kelompokkan nilai per siswa
    const studentMap: Record<string, any> = {};
    filteredGrades.forEach((g) => {
      const studentName = g.students?.name || 'Unknown';
      if (!studentMap[studentName]) {
        studentMap[studentName] = {
          name: studentName,
          class_name: g.students?.class_name,
          scores: {},
          total: 0,
          count: 0,
        };
      }
      const colKey = `${g.subject} - Bab ${g.chapter}`;
      studentMap[studentName].scores[colKey] = g.score;
      studentMap[studentName].total += g.score;
      studentMap[studentName].count += 1;
    });

    const rows = Object.values(studentMap).sort((a: any, b: any) =>
      a.name.localeCompare(b.name)
    );

    return { columns, rows };
  }, [filteredGrades, viewMode]);

  // Handler Print PDF
  const handlePrint = () => {
    window.print();
  };

  // Handler Download Excel (CSV)
  const handleDownloadExcel = () => {
    let csvContent = 'data:text/csv;charset=utf-8,';

    if (viewMode === 'individu') {
      const student = students.find((s) => s.id === selectedStudentId);
      csvContent += `Rekap Nilai Siswa\nNama:,${student?.name}\nKelas:,${student?.class_name}\nSemester:,${selectedSemester}\n\n`;
      csvContent += 'Mata Pelajaran,Bab,Semester,Nilai\n';
      filteredGrades.forEach((g) => {
        csvContent += `"${g.subject}","Bab ${g.chapter}","${
          g.semester || '-'
        }","${g.score}"\n`;
      });
    } else {
      csvContent += `Rekap Seluruh Nilai Siswa\nKelas:,${
        selectedClass || 'Semua Kelas'
      }\nSemester:,${selectedSemester}\n\n`;
      const { columns, rows } = classMatrixData;

      csvContent += `No,Nama Siswa,Kelas,${columns
        .map((c) => `"${c}"`)
        .join(',')},Rata-Rata\n`;

      rows.forEach((row: any, idx) => {
        const rowScores = columns.map((col) => row.scores[col] ?? '-');
        const avg = row.count > 0 ? (row.total / row.count).toFixed(1) : '0';
        csvContent += `"${idx + 1}","${row.name}","${
          row.class_name
        }",${rowScores.map((s) => `"${s}"`).join(',')},"${avg}"\n`;
      });
    }

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `Rekap_Nilai_${viewMode}_${new Date().toISOString().split('T')[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const uniqueClasses = useMemo(
    () => Array.from(new Set(students.map((s) => s.class_name))),
    [students]
  );

  const selectedStudent = students.find((s) => s.id === selectedStudentId);

  // Komponen UI untuk Checkbox Mapel
  const SubjectCheckboxes = () => {
    if (uniqueSubjects.length === 0) return null;
    return (
      <div className="mt-4 pt-4 border-t border-gray-100">
        <label className="block text-sm font-bold text-gray-700 mb-2 flex items-center gap-2">
          <span>Pilih Mata Pelajaran yang Direkap:</span>
        </label>
        <div className="flex flex-wrap gap-2">
          <label className="flex items-center gap-2 bg-indigo-50 px-3 py-1.5 rounded-lg border border-indigo-200 cursor-pointer text-sm font-bold text-indigo-800 hover:bg-indigo-100 transition-colors shadow-sm">
            <input
              type="checkbox"
              className="rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
              checked={checkedSubjects.length === uniqueSubjects.length}
              onChange={(e) => {
                if (e.target.checked) setCheckedSubjects(uniqueSubjects);
                else setCheckedSubjects([]);
              }}
            />
            Pilih Semua
          </label>

          {uniqueSubjects.map((sub) => (
            <label
              key={sub}
              className="flex items-center gap-2 bg-gray-50 px-3 py-1.5 rounded-lg border border-gray-200 cursor-pointer text-sm font-medium text-gray-700 hover:bg-gray-100 transition-colors shadow-sm"
            >
              <input
                type="checkbox"
                className="rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                checked={checkedSubjects.includes(sub)}
                onChange={(e) => {
                  if (e.target.checked) {
                    setCheckedSubjects((prev) => [...prev, sub]);
                  } else {
                    setCheckedSubjects((prev) => prev.filter((s) => s !== sub));
                  }
                }}
              />
              {sub}
            </label>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-8 print:p-0 print:max-w-none print:w-full font-sans">
      <style>
        {`
          @media print {
            @page {
              size: ${viewMode === 'semua' ? 'landscape' : 'portrait'};
              margin: 1cm;
            }
          }
        `}
      </style>

      {/* ================= AREA KONTROL (TIDAK TERCETAK) ================= */}
      <div className="print:hidden">
        <div className="flex justify-between items-center mb-6 bg-white p-4 rounded-xl shadow-sm border border-gray-100">
          <div>
            <h2 className="text-xl font-bold text-gray-800">
              Laporan & Rekap Nilai
            </h2>
            <p className="text-sm text-gray-500 mt-1">
              Pantau dan ekspor performa akademik siswa secara spesifik
            </p>
          </div>
          <button
            onClick={() => navigate(-1)}
            className="text-gray-600 hover:text-gray-900 bg-gray-100 px-4 py-2 rounded-lg text-sm font-medium transition-colors"
          >
            Kembali
          </button>
        </div>

        <div className="flex flex-wrap gap-2 mb-6 border-b border-gray-200">
          {[
            { id: 'individu', label: '👤 Rekap Individu' },
            { id: 'semua', label: '📊 Rekap Seluruh Siswa' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setViewMode(tab.id as 'individu' | 'semua');
                setGrades([]);
              }}
              className={`px-4 py-3 text-sm font-bold border-b-2 transition-colors ${
                viewMode === tab.id
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="bg-white p-4 md:p-6 rounded-xl shadow-sm border border-gray-100 mb-8">
          {/* ================= FILTER UTAMA ================= */}
          {viewMode === 'individu' ? (
            <div className="flex flex-col gap-4">
              <div className="flex flex-col md:flex-row gap-4 items-end">
                <div className="flex-1 w-full">
                  <label className="block text-sm font-bold text-gray-700 mb-2">
                    Pilih Siswa
                  </label>
                  <select
                    value={selectedStudentId}
                    onChange={(e) => setSelectedStudentId(e.target.value)}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none text-sm font-medium text-gray-700"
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
                </div>
                <div className="w-full md:w-48">
                  <label className="block text-sm font-bold text-gray-700 mb-2">
                    Filter Semester
                  </label>
                  <select
                    value={selectedSemester}
                    onChange={(e) => setSelectedSemester(e.target.value)}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none text-sm font-medium text-gray-700 bg-indigo-50/30"
                  >
                    <option value="Semua">Semua Semester</option>
                    <option value="Semester 1">Semester 1 (Ganjil)</option>
                    <option value="Semester 2">Semester 2 (Genap)</option>
                  </select>
                </div>
                <div className="flex gap-2 w-full md:w-auto">
                  <button
                    onClick={handlePrint}
                    disabled={
                      !selectedStudentId ||
                      loading ||
                      filteredGrades.length === 0
                    }
                    className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 px-6 rounded-lg transition-colors disabled:bg-indigo-300 whitespace-nowrap shadow-sm"
                  >
                    <Printer className="w-4 h-4" /> Cetak PDF
                  </button>
                  <button
                    onClick={handleDownloadExcel}
                    disabled={!selectedStudentId || filteredGrades.length === 0}
                    className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 px-6 rounded-lg transition-colors disabled:bg-emerald-300 whitespace-nowrap shadow-sm"
                  >
                    <FileDown className="w-4 h-4" /> Excel
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <div className="flex flex-col md:flex-row gap-4 items-end">
                <div className="flex-1 w-full">
                  <label className="block text-sm font-bold text-gray-700 mb-2">
                    Filter Kelas
                  </label>
                  <select
                    value={selectedClass}
                    onChange={(e) => setSelectedClass(e.target.value)}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none text-sm font-medium text-gray-700"
                  >
                    <option value="">Semua Kelas</option>
                    {uniqueClasses.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="w-full md:w-48">
                  <label className="block text-sm font-bold text-gray-700 mb-2">
                    Filter Semester
                  </label>
                  <select
                    value={selectedSemester}
                    onChange={(e) => setSelectedSemester(e.target.value)}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none text-sm font-medium text-gray-700 bg-indigo-50/30"
                  >
                    <option value="Semua">Semua Semester</option>
                    <option value="Semester 1">Semester 1 (Ganjil)</option>
                    <option value="Semester 2">Semester 2 (Genap)</option>
                  </select>
                </div>
                <div className="flex gap-2 w-full md:w-auto">
                  <button
                    onClick={handlePrint}
                    disabled={loading || filteredGrades.length === 0}
                    className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 px-6 rounded-lg transition-colors disabled:bg-indigo-300 whitespace-nowrap shadow-sm"
                  >
                    <Printer className="w-4 h-4" /> Cetak PDF
                  </button>
                  <button
                    onClick={handleDownloadExcel}
                    disabled={loading || filteredGrades.length === 0}
                    className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 px-6 rounded-lg transition-colors disabled:bg-emerald-300 whitespace-nowrap shadow-sm"
                  >
                    <FileDown className="w-4 h-4" /> Excel
                  </button>
                </div>
              </div>
            </div>
          )}

          <SubjectCheckboxes />

          {/* ================= FORM TANDA TANGAN (TIDAK TERCETAK) ================= */}
          <div className="mt-6 pt-6 border-t border-gray-100">
            <h3 className="text-sm font-bold text-gray-700 mb-3 flex items-center gap-2">
              <span>✍️ Pengaturan Penandatangan (Untuk Cetak PDF)</span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex flex-col gap-2 p-3 bg-gray-50 rounded-lg border border-gray-200">
                <label className="text-xs font-bold text-gray-600 uppercase">
                  Kepala Sekolah
                </label>
                <input
                  type="text"
                  placeholder="Nama & Gelar (Cth: Budi Santoso, S.Pd., M.Pd.)"
                  value={kepalaSekolahName}
                  onChange={(e) => setKepalaSekolahName(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                />
                <input
                  type="text"
                  placeholder="NIP (Kosongkan jika tidak ada)"
                  value={kepalaSekolahNip}
                  onChange={(e) => setKepalaSekolahNip(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>
              <div className="flex flex-col gap-2 p-3 bg-gray-50 rounded-lg border border-gray-200">
                <label className="text-xs font-bold text-gray-600 uppercase">
                  Wali Kelas
                </label>
                <input
                  type="text"
                  placeholder="Nama & Gelar (Cth: Siti Aminah, S.Pd.)"
                  value={waliKelasName}
                  onChange={(e) => setWaliKelasName(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                />
                <input
                  type="text"
                  placeholder="NIP (Kosongkan jika tidak ada)"
                  value={waliKelasNip}
                  onChange={(e) => setWaliKelasNip(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>
            </div>
          </div>

          {loading && (
            <p className="text-sm text-indigo-600 mt-4 italic font-semibold animate-pulse">
              Memuat data laporan...
            </p>
          )}
        </div>
      </div>

      {/* ================= AREA TERCETAK ================= */}

      {/* --- REKAP INDIVIDU --- */}
      {viewMode === 'individu' && selectedStudent && !loading && (
        <div className="bg-white p-8 rounded-xl shadow-sm border border-gray-100 print:shadow-none print:border-none print:p-0">
          <div className="text-center border-b-2 border-gray-800 pb-4 mb-6">
            <h1 className="text-2xl font-bold text-gray-900 uppercase tracking-wider">
              Laporan Nilai Siswa
            </h1>
            <p className="text-gray-600 mt-1 font-semibold">
              {selectedSemester === 'Semua'
                ? 'Tahun Ajaran Berjalan'
                : selectedSemester}
            </p>
          </div>

          <div className="flex items-center gap-6 mb-8">
            <div className="w-24 h-32 bg-gray-100 border-2 border-gray-300 rounded-md overflow-hidden flex items-center justify-center flex-shrink-0">
              {selectedStudent.photo_url ? (
                <img
                  src={selectedStudent.photo_url}
                  alt="Foto Siswa"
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
                    <td className="py-1 font-bold text-gray-700">Kelas</td>
                    <td className="py-1 text-gray-800">
                      : {selectedStudent.class_name}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1 font-bold text-gray-700">NIS</td>
                    <td className="py-1 text-gray-800">
                      : {selectedStudent.nis || '-'}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="mb-8">
            <h3 className="text-lg font-bold text-gray-800 mb-3 bg-gray-100 px-3 py-1 rounded border-l-4 border-indigo-600 print:bg-transparent print:border-b-2 print:border-l-0 print:border-gray-800 print:px-0">
              Capaian Nilai Akademik
            </h3>
            {filteredGrades.length === 0 ? (
              <p className="text-sm text-gray-500 italic">
                Tidak ada nilai untuk kriteria filter ini.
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
                    <th className="border border-gray-300 py-2 px-3 text-center">
                      Semester
                    </th>
                    <th className="border border-gray-300 py-2 px-3 text-center w-24">
                      Skor Akhir
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredGrades.map((grade, idx) => (
                    <tr key={idx}>
                      <td className="border border-gray-300 py-2 px-3 font-semibold text-gray-800">
                        {grade.subject}
                      </td>
                      <td className="border border-gray-300 py-2 px-3 text-gray-700">
                        Bab {grade.chapter}
                      </td>
                      <td className="border border-gray-300 py-2 px-3 text-gray-600 text-center text-xs">
                        {grade.semester || '-'}
                      </td>
                      <td className="border border-gray-300 py-2 px-3 text-center font-bold text-gray-900">
                        <span
                          className={
                            grade.score >= 75
                              ? 'text-green-600'
                              : 'text-red-600'
                          }
                        >
                          {grade.score}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Area Tanda Tangan Individu */}
          <div className="hidden print:flex justify-between items-end mt-16 px-8">
            <div className="text-center">
              <p className="text-sm text-gray-700 mb-20">
                Mengetahui,
                <br />
                Kepala Sekolah
              </p>
              <p className="font-bold text-sm text-gray-900 border-b border-gray-900 inline-block min-w-[150px] pb-1">
                {kepalaSekolahName ||
                  '........................................'}
              </p>
              <p className="text-xs text-gray-700 mt-1">
                NIP. {kepalaSekolahNip || '....................'}
              </p>
            </div>
            <div className="text-center">
              <p className="text-sm text-gray-700 mb-20">
                <br />
                Wali Kelas
              </p>
              <p className="font-bold text-sm text-gray-900 border-b border-gray-900 inline-block min-w-[150px] pb-1">
                {waliKelasName || '........................................'}
              </p>
              <p className="text-xs text-gray-700 mt-1">
                NIP. {waliKelasNip || '....................'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* --- REKAP KELAS (SEMUA SISWA) --- */}
      {viewMode === 'semua' && classMatrixData.rows.length > 0 && !loading && (
        <div className="bg-white p-4 md:p-8 rounded-xl shadow-sm border border-gray-100 print:shadow-none print:border-none print:p-0 overflow-x-auto">
          <div className="text-center border-b-2 border-gray-800 pb-4 mb-6">
            <h1 className="text-xl md:text-2xl font-bold text-gray-900 uppercase tracking-wider">
              Rekapitulasi Nilai Akademik
            </h1>
            <p className="text-gray-700 mt-1 font-semibold">
              {selectedClass ? `Kelas: ${selectedClass}` : 'Semua Kelas'} |{' '}
              {selectedSemester === 'Semua'
                ? 'Keseluruhan Semester'
                : selectedSemester}
            </p>
          </div>

          <div className="min-w-max">
            <table className="w-full border-collapse border border-gray-400 mb-8">
              <thead>
                <tr className="bg-gray-200 print:bg-gray-300">
                  <th className="border border-gray-400 py-2 px-2 w-8 text-center text-gray-800 font-bold text-[10px] md:text-xs">
                    No
                  </th>
                  <th className="border border-gray-400 py-2 px-2 min-w-[150px] text-left text-gray-800 font-bold text-[10px] md:text-xs">
                    Nama Siswa
                  </th>
                  <th className="border border-gray-400 py-2 px-2 text-center text-gray-800 font-bold text-[10px] md:text-xs">
                    Kelas
                  </th>

                  {/* Generate kolom dinamis berdasarkan subject & chapter (yang dicentang saja) */}
                  {classMatrixData.columns.map((col) => (
                    <th
                      key={col}
                      className="border border-gray-400 py-2 px-2 text-center text-gray-800 font-bold text-[9px] md:text-[11px] whitespace-nowrap"
                    >
                      {col}
                    </th>
                  ))}

                  <th className="border border-gray-400 py-2 px-2 text-center text-indigo-700 font-bold text-[10px] md:text-xs bg-indigo-50 print:bg-gray-300">
                    Rata-rata
                  </th>
                </tr>
              </thead>
              <tbody>
                {classMatrixData.rows.map((row: any, idx: number) => {
                  const avg =
                    row.count > 0 ? (row.total / row.count).toFixed(1) : '-';
                  return (
                    <tr key={idx} className="hover:bg-gray-50">
                      <td className="border border-gray-400 py-1 px-2 text-center font-medium text-gray-700 text-[10px] md:text-xs">
                        {idx + 1}
                      </td>
                      <td className="border border-gray-400 py-1 px-2 font-semibold text-gray-900 text-[10px] md:text-xs whitespace-nowrap">
                        {row.name}
                      </td>
                      <td className="border border-gray-400 py-1 px-2 text-center font-medium text-gray-700 text-[10px] md:text-xs whitespace-nowrap">
                        {row.class_name}
                      </td>

                      {/* Isi nilai masing-masing mapel/bab */}
                      {classMatrixData.columns.map((col) => {
                        const score = row.scores[col];
                        return (
                          <td
                            key={col}
                            className={`border border-gray-400 py-1 px-2 text-center font-bold text-[10px] md:text-xs ${
                              score && score < 75
                                ? 'text-red-600'
                                : 'text-gray-900'
                            }`}
                          >
                            {score ?? '-'}
                          </td>
                        );
                      })}

                      <td className="border border-gray-400 py-1 px-2 text-center font-bold text-indigo-700 text-[10px] md:text-xs bg-indigo-50/30 print:bg-transparent">
                        {avg}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Area Tanda Tangan Semua Siswa */}
          <div className="hidden print:flex justify-between items-end mt-12 px-12">
            <div className="text-center">
              <p className="text-sm text-gray-700 mb-20">
                Mengetahui,
                <br />
                Kepala Sekolah
              </p>
              <p className="font-bold text-sm text-gray-900 border-b border-gray-900 inline-block min-w-[150px] pb-1">
                {kepalaSekolahName ||
                  '........................................'}
              </p>
              <p className="text-xs text-gray-700 mt-1">
                NIP. {kepalaSekolahNip || '....................'}
              </p>
            </div>
            <div className="text-center">
              <p className="text-sm text-gray-700 mb-20">
                <br />
                Wali Kelas
              </p>
              <p className="font-bold text-sm text-gray-900 border-b border-gray-900 inline-block min-w-[150px] pb-1">
                {waliKelasName || '........................................'}
              </p>
              <p className="text-xs text-gray-700 mt-1">
                NIP. {waliKelasNip || '....................'}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
