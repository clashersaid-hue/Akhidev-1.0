import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { useNavigate } from 'react-router-dom';

export default function InputNilai() {
  const [students, setStudents] = useState<any[]>([]);

  // State untuk form input massal
  const [subject, setSubject] = useState('');
  const [chapter, setChapter] = useState('');
  const [semester, setSemester] = useState('Semester 1');
  const [grades, setGrades] = useState<{ [key: string]: string }>({});

  // State untuk Riwayat Nilai & Filter
  const [savedGrades, setSavedGrades] = useState<any[]>([]);
  const [filterSubject, setFilterSubject] = useState(''); // State Baru: Filter Mapel

  // State untuk Edit Baris Nilai
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editData, setEditData] = useState({
    subject: '',
    chapter: '',
    semester: '',
    score: '',
  });

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  const navigate = useNavigate();

  useEffect(() => {
    fetchStudents();
    fetchSavedGrades();
  }, []);

  const fetchStudents = async () => {
    const { data, error } = await supabase
      .from('students')
      .select('*')
      .order('name', { ascending: true });

    if (!error && data) {
      setStudents(data);
    }
  };

  const fetchSavedGrades = async () => {
    const { data, error } = await supabase
      .from('grades')
      .select('*, students(name)')
      .order('created_at', { ascending: false });

    if (!error && data) {
      setSavedGrades(data);
    }
  };

  const handleGradeChange = (studentId: string, value: string) => {
    if (Number(value) > 100) value = '100';
    if (Number(value) < 0) value = '0';
    setGrades((prev) => ({ ...prev, [studentId]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage({ type: '', text: '' });

    try {
      const recordsToInsert = students
        .filter(
          (student) =>
            grades[student.id] !== undefined && grades[student.id] !== ''
        )
        .map((student) => ({
          student_id: student.id,
          subject: subject,
          chapter: chapter,
          semester: semester,
          score: Number(grades[student.id]),
        }));

      if (recordsToInsert.length === 0) {
        throw new Error('Belum ada satupun nilai yang diisi.');
      }

      const { error } = await supabase.from('grades').insert(recordsToInsert);
      if (error) throw error;

      setMessage({ type: 'success', text: 'Nilai berhasil disimpan!' });

      setGrades({});
      fetchSavedGrades();
    } catch (error: any) {
      setMessage({ type: 'error', text: 'Gagal: ' + error.message });
    } finally {
      setLoading(false);
      setTimeout(() => setMessage({ type: '', text: '' }), 3000);
    }
  };

  const handleDelete = async (id: string, studentName: string) => {
    if (!window.confirm(`Yakin ingin menghapus nilai milik ${studentName}?`))
      return;

    try {
      const { error } = await supabase.from('grades').delete().eq('id', id);
      if (error) throw error;
      fetchSavedGrades();
    } catch (error: any) {
      alert('Gagal menghapus: ' + error.message);
    }
  };

  const handleEditClick = (grade: any) => {
    setEditingId(grade.id);
    setEditData({
      subject: grade.subject,
      chapter: grade.chapter,
      semester: grade.semester,
      score: String(grade.score),
    });
  };

  const handleUpdateEdit = async () => {
    try {
      let finalScore = Number(editData.score);
      if (finalScore > 100) finalScore = 100;
      if (finalScore < 0) finalScore = 0;

      const { error } = await supabase
        .from('grades')
        .update({
          subject: editData.subject,
          chapter: editData.chapter,
          semester: editData.semester,
          score: finalScore,
        })
        .eq('id', editingId);

      if (error) throw error;

      setEditingId(null);
      fetchSavedGrades();
      setMessage({
        type: 'success',
        text: 'Perubahan nilai berhasil disimpan!',
      });
      setTimeout(() => setMessage({ type: '', text: '' }), 3000);
    } catch (error: any) {
      alert('Gagal mengupdate nilai: ' + error.message);
    }
  };

  // -------------------------------------------------------------
  // FITUR FILTER: Ambil daftar Mapel Unik & Filter Data Tabel
  // -------------------------------------------------------------
  const uniqueSubjects = Array.from(
    new Set(savedGrades.map((g) => g.subject))
  ).sort();

  const filteredGrades = filterSubject
    ? savedGrades.filter((g) => g.subject === filterSubject)
    : savedGrades;

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-8">
      {/* Header */}
      <div className="flex justify-between items-center mb-6 bg-white p-4 rounded-xl shadow-sm border border-gray-100">
        <div>
          <h2 className="text-xl font-bold text-gray-800">Input Nilai Siswa</h2>
          <p className="text-sm text-gray-500 mt-1">
            Masukkan nilai per mata pelajaran, bab, & semester
          </p>
        </div>
        <button
          onClick={() => navigate('/guru')}
          className="text-gray-600 hover:text-gray-900 bg-gray-100 px-4 py-2 rounded-lg text-sm font-medium transition-colors"
        >
          Kembali ke Dashboard
        </button>
      </div>

      {message.text && (
        <div
          className={`p-4 mb-6 rounded-lg text-sm font-medium text-center shadow-sm ${
            message.type === 'success'
              ? 'bg-green-100 text-green-700'
              : 'bg-red-100 text-red-700'
          }`}
        >
          {message.text}
        </div>
      )}

      {/* ================= FORM INPUT UTAMA (MASAL) ================= */}
      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 mb-8">
        <form onSubmit={handleSubmit}>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">
                Mata Pelajaran
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Contoh: Matematika..."
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none font-medium text-gray-700"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">
                Bab / Topik
              </label>
              <input
                type="text"
                value={chapter}
                onChange={(e) => setChapter(e.target.value)}
                placeholder="Contoh: Bab 1 - Pecahan"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none font-medium text-gray-700"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">
                Semester
              </label>
              <select
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none font-medium text-gray-700"
                required
              >
                <option value="Semester 1">Semester 1 (Ganjil)</option>
                <option value="Semester 2">Semester 2 (Genap)</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto mb-6 border border-gray-200 rounded-lg">
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-50 text-gray-700 border-b border-gray-200">
                <tr>
                  <th className="px-4 py-3 w-12 text-center">No</th>
                  <th className="px-4 py-3">Profil Siswa</th>
                  <th className="px-4 py-3 w-32 md:w-48 text-center">
                    Nilai (0-100)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {students.length === 0 ? (
                  <tr>
                    <td
                      colSpan={3}
                      className="px-4 py-8 text-center text-gray-500 italic"
                    >
                      Belum ada data siswa.
                    </td>
                  </tr>
                ) : (
                  students.map((student, index) => (
                    <tr
                      key={student.id}
                      className="hover:bg-gray-50 transition-colors"
                    >
                      <td className="px-4 py-3 text-center text-gray-500 font-medium align-middle">
                        {index + 1}
                      </td>
                      <td className="px-4 py-3 font-medium text-gray-800 align-middle">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full overflow-hidden border border-gray-200 flex-shrink-0 bg-blue-50 flex items-center justify-center">
                            {student.photo_url ? (
                              <img
                                src={student.photo_url}
                                alt="Foto"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span className="text-xs font-bold text-blue-600">
                                {student.name.charAt(0)}
                              </span>
                            )}
                          </div>
                          <span>{student.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 align-middle">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          placeholder="-"
                          value={grades[student.id] || ''}
                          onChange={(e) =>
                            handleGradeChange(student.id, e.target.value)
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none text-center font-bold text-gray-700"
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={loading || students.length === 0}
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-8 rounded-lg transition-colors disabled:bg-blue-300 shadow-sm"
            >
              {loading ? 'Menyimpan...' : 'Simpan Nilai'}
            </button>
          </div>
        </form>
      </div>

      {/* ================= TABEL RIWAYAT NILAI TERSIMPAN ================= */}
      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
        {/* Kontrol Header Tabel & Filter */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4 border-b border-gray-100 pb-4">
          <div className="flex items-center gap-3">
            <h3 className="text-lg font-bold text-gray-800">
              📋 Riwayat Nilai
            </h3>
            <span className="text-xs font-bold bg-blue-50 text-blue-700 px-3 py-1 rounded-full border border-blue-100">
              {filteredGrades.length} Data
            </span>
          </div>

          {/* FILTER DROPDOWN MAPEL */}
          <div className="w-full md:w-64">
            <select
              value={filterSubject}
              onChange={(e) => setFilterSubject(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm font-semibold text-gray-700 bg-gray-50"
            >
              <option value="">Semua Mata Pelajaran</option>
              {uniqueSubjects.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto border border-gray-200 rounded-lg">
          <table className="w-full text-sm text-left">
            <thead className="bg-gray-50 text-gray-700 border-b border-gray-200">
              <tr>
                <th className="px-4 py-3 text-center">Nama Siswa</th>
                <th className="px-4 py-3">Mata Pelajaran</th>
                <th className="px-4 py-3">Bab / Topik</th>
                <th className="px-4 py-3">Semester</th>
                <th className="px-4 py-3 text-center">Nilai</th>
                <th className="px-4 py-3 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredGrades.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-gray-500 italic"
                  >
                    {filterSubject
                      ? `Belum ada nilai tersimpan untuk pelajaran ${filterSubject}.`
                      : 'Belum ada nilai yang tersimpan.'}
                  </td>
                </tr>
              ) : (
                filteredGrades.map((grade) => (
                  <tr
                    key={grade.id}
                    className={
                      editingId === grade.id ? 'bg-blue-50' : 'hover:bg-gray-50'
                    }
                  >
                    <td className="px-4 py-3 font-semibold text-gray-800 whitespace-nowrap align-middle">
                      {grade.students?.name || 'Siswa Dihapus'}
                    </td>

                    {/* MODE EDIT / TAMPILAN NORMAL */}
                    {editingId === grade.id ? (
                      <>
                        <td className="px-2 py-2">
                          <input
                            type="text"
                            value={editData.subject}
                            onChange={(e) =>
                              setEditData({
                                ...editData,
                                subject: e.target.value,
                              })
                            }
                            className="w-full border border-gray-300 rounded px-2 py-1 outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                          />
                        </td>
                        <td className="px-2 py-2">
                          <input
                            type="text"
                            value={editData.chapter}
                            onChange={(e) =>
                              setEditData({
                                ...editData,
                                chapter: e.target.value,
                              })
                            }
                            className="w-full border border-gray-300 rounded px-2 py-1 outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                          />
                        </td>
                        <td className="px-2 py-2">
                          <select
                            value={editData.semester}
                            onChange={(e) =>
                              setEditData({
                                ...editData,
                                semester: e.target.value,
                              })
                            }
                            className="w-full border border-gray-300 rounded px-2 py-1 outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                          >
                            <option value="Semester 1">Semester 1</option>
                            <option value="Semester 2">Semester 2</option>
                          </select>
                        </td>
                        <td className="px-2 py-2">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            value={editData.score}
                            onChange={(e) =>
                              setEditData({
                                ...editData,
                                score: e.target.value,
                              })
                            }
                            className="w-16 border border-gray-300 rounded px-2 py-1 outline-none focus:ring-2 focus:ring-blue-500 text-sm text-center font-bold mx-auto block"
                          />
                        </td>
                        <td className="px-4 py-3 text-center whitespace-nowrap">
                          <button
                            onClick={handleUpdateEdit}
                            className="bg-green-600 hover:bg-green-700 text-white px-3 py-1.5 rounded text-xs font-bold mr-2 shadow-sm"
                          >
                            Simpan
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            className="bg-gray-400 hover:bg-gray-500 text-white px-3 py-1.5 rounded text-xs font-bold shadow-sm"
                          >
                            Batal
                          </button>
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="px-4 py-3 text-gray-600 align-middle">
                          {grade.subject}
                        </td>
                        <td className="px-4 py-3 text-gray-600 align-middle">
                          {grade.chapter}
                        </td>
                        <td className="px-4 py-3 text-gray-600 align-middle">
                          <span className="bg-gray-100 text-gray-700 px-2 py-1 rounded text-xs font-medium">
                            {grade.semester}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center align-middle">
                          <span
                            className={`font-black text-base ${
                              grade.score >= 70
                                ? 'text-green-600'
                                : 'text-red-500'
                            }`}
                          >
                            {grade.score}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center align-middle whitespace-nowrap">
                          <button
                            onClick={() => handleEditClick(grade)}
                            className="text-blue-600 hover:bg-blue-100 bg-blue-50 px-3 py-1.5 rounded text-xs font-bold mr-2 transition-colors"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() =>
                              handleDelete(grade.id, grade.students?.name)
                            }
                            className="text-red-600 hover:bg-red-100 bg-red-50 px-3 py-1.5 rounded text-xs font-bold transition-colors"
                          >
                            Hapus
                          </button>
                        </td>
                      </>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
