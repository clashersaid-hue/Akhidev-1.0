import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';

export default function InputSiswa() {
  const [students, setStudents] = useState<any[]>([]);

  // State untuk form input manual
  const [name, setName] = useState('');
  const [nis, setNis] = useState('');
  const [className, setClassName] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null); // State file dikembalikan

  // State untuk mode EDIT
  const [editingId, setEditingId] = useState<string | null>(null);
  const [existingPhotoUrl, setExistingPhotoUrl] = useState('');

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  const navigate = useNavigate();

  useEffect(() => {
    fetchStudents();
  }, []);

  const fetchStudents = async () => {
    const { data, error } = await supabase
      .from('students')
      .select('*')
      .order('class_name', { ascending: true })
      .order('name', { ascending: true });

    if (!error && data) {
      setStudents(data);
    }
  };

  // ================= FUNGSI SUBMIT MANUAL (DENGAN UPLOAD BUCKET student-photos) =================
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage({ type: '', text: '' });

    try {
      let finalPhotoUrl = existingPhotoUrl;

      if (photoFile) {
        const fileExt = photoFile.name.split('.').pop();
        const fileName = `${Date.now()}_${Math.random()
          .toString(36)
          .substring(7)}.${fileExt}`;

        // Menggunakan bucket 'student-photos' sesuai yang Anda buat
        const { error: uploadError } = await supabase.storage
          .from('student-photos')
          .upload(fileName, photoFile);

        if (uploadError) throw uploadError;

        const { data: publicUrlData } = supabase.storage
          .from('student-photos')
          .getPublicUrl(fileName);

        finalPhotoUrl = publicUrlData.publicUrl;
      }

      const payload = {
        name: name,
        nis: nis,
        class_name: className,
        photo_url: finalPhotoUrl || null,
      };

      if (editingId) {
        const { error } = await supabase
          .from('students')
          .update(payload)
          .eq('id', editingId);
        if (error) throw error;
        setMessage({
          type: 'success',
          text: 'Data siswa berhasil diperbarui!',
        });
      } else {
        const { error } = await supabase.from('students').insert([payload]);
        if (error) throw error;
        setMessage({ type: 'success', text: 'Siswa berhasil ditambahkan!' });
      }

      resetForm();
      fetchStudents();
    } catch (error: any) {
      setMessage({ type: 'error', text: 'Gagal menyimpan: ' + error.message });
    } finally {
      setLoading(false);
      setTimeout(() => setMessage({ type: '', text: '' }), 3000);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setNis('');
    setClassName('');
    setExistingPhotoUrl('');
    setPhotoFile(null);
    const fileInput = document.getElementById('photoInput') as HTMLInputElement;
    if (fileInput) fileInput.value = '';
  };

  // ================= FUNGSI IMPORT EXCEL =================
  const handleExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    setMessage({ type: '', text: '' });

    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const data = evt.target?.result;
        const workbook = XLSX.read(data, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];

        const jsonData = XLSX.utils.sheet_to_json(worksheet);

        const payloads = jsonData
          .map((row: any) => {
            const rawNis =
              row['NIS'] ||
              row['Nis'] ||
              row['nis'] ||
              row['NISN'] ||
              row['nisn'] ||
              '';
            const rawName =
              row['Nama'] ||
              row['Nama Lengkap'] ||
              row['nama'] ||
              row['NAME'] ||
              '';
            const rawClass = row['Kelas'] || row['kelas'] || row['Class'] || '';

            return {
              nis: String(rawNis).trim(),
              name: String(rawName).trim(),
              class_name: String(rawClass).trim(),
              photo_url: null,
            };
          })
          .filter((item) => item.name !== '');

        if (payloads.length === 0) {
          throw new Error('Data kosong atau format kolom tidak sesuai.');
        }

        const { error } = await supabase.from('students').insert(payloads);
        if (error) throw error;

        setMessage({
          type: 'success',
          text: `Berhasil! ${payloads.length} data siswa dari Excel sukses diimpor.`,
        });
        fetchStudents();
      } catch (error: any) {
        setMessage({
          type: 'error',
          text: 'Gagal Import Excel: ' + error.message,
        });
      } finally {
        setLoading(false);
        e.target.value = '';
        setTimeout(() => setMessage({ type: '', text: '' }), 5000);
      }
    };
    reader.readAsArrayBuffer(file);
  };

  // ================= FUNGSI AKSI LAINNYA =================
  const handleEdit = (student: any) => {
    setEditingId(student.id);
    setName(student.name);
    setNis(student.nis || '');
    setClassName(student.class_name || '');
    setExistingPhotoUrl(student.photo_url || '');
    setPhotoFile(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id: string, studentName: string) => {
    if (!window.confirm(`Yakin ingin menghapus data ${studentName}?`)) return;
    try {
      const { error } = await supabase.from('students').delete().eq('id', id);
      if (error) throw error;
      fetchStudents();
    } catch (error: any) {
      alert('Gagal menghapus: ' + error.message);
    }
  };

  const handleDeleteAll = async () => {
    if (
      !window.confirm(
        '🚨 PERINGATAN BAHAYA!\n\nApakah Anda YAKIN ingin menghapus SEMUA data siswa?\nTindakan ini permanen dan tidak bisa dibatalkan!'
      )
    )
      return;
    if (!window.confirm('Yakin 100% hapus SEMUA?')) return;

    try {
      const ids = students.map((s) => s.id);
      if (ids.length === 0) return;
      const { error } = await supabase.from('students').delete().in('id', ids);
      if (error) throw error;

      fetchStudents();
      alert('Semua data siswa berhasil dikosongkan.');
    } catch (error: any) {
      alert('Gagal menghapus semua siswa: ' + error.message);
    }
  };

  return (
    <div className="max-w-5xl mx-auto p-4 md:p-8">
      {/* Header */}
      <div className="flex justify-between items-center mb-6 bg-white p-4 rounded-xl shadow-sm border border-gray-100">
        <div>
          <h2 className="text-xl font-bold text-gray-800">Input Data Siswa</h2>
          <p className="text-sm text-gray-500 mt-1">
            Kelola data siswa, NIS, dan kelas
          </p>
        </div>
        <button
          onClick={() => navigate('/guru')}
          className="text-gray-600 hover:text-gray-900 bg-gray-100 px-4 py-2 rounded-lg text-sm font-medium transition-colors"
        >
          Kembali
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

      {/* ================= FORM INPUT MANUAL ================= */}
      <div
        className={`p-6 rounded-xl shadow-sm border mb-6 transition-colors ${
          editingId ? 'bg-blue-50 border-blue-300' : 'bg-white border-gray-100'
        }`}
      >
        <div className="flex justify-between items-center mb-4">
          <h3 className="font-bold text-gray-800">
            {editingId ? '✏️ Edit Data Siswa' : '➕ Tambah Siswa Manual'}
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-sm text-red-600 font-bold hover:underline"
            >
              Batal Edit
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">
                NIS / NISN
              </label>
              <input
                type="text"
                value={nis}
                onChange={(e) => setNis(e.target.value)}
                placeholder="Contoh: 12345678"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none font-medium text-gray-700"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">
                Nama Lengkap
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Budi Santoso"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none font-medium text-gray-700"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">
                Kelas
              </label>
              <input
                type="text"
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                placeholder="Contoh: 10 IPA 1"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none font-medium text-gray-700 uppercase"
                required
              />
            </div>
          </div>

          <div className="pt-2">
            <label className="block text-sm font-bold text-gray-700 mb-2">
              Upload Foto Siswa (Opsional)
            </label>
            <div className="flex items-center gap-4">
              {editingId && existingPhotoUrl && !photoFile && (
                <img
                  src={existingPhotoUrl}
                  alt="Current"
                  className="w-12 h-12 rounded-full object-cover border border-gray-300"
                />
              )}
              <div className="flex-1">
                <input
                  id="photoInput"
                  type="file"
                  accept="image/*"
                  onChange={(e) =>
                    setPhotoFile(e.target.files ? e.target.files[0] : null)
                  }
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm text-gray-700 file:mr-4 file:py-1 file:px-3 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-blue-100 file:text-blue-700 hover:file:bg-blue-200"
                />
                {editingId && (
                  <p className="text-xs text-blue-600 mt-1">
                    Abaikan jika tidak ingin mengganti foto saat ini.
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-4">
            <button
              type="submit"
              disabled={loading}
              className={`text-white font-bold py-2.5 px-8 rounded-lg transition-colors disabled:opacity-50 shadow-sm ${
                editingId
                  ? 'bg-green-600 hover:bg-green-700'
                  : 'bg-blue-600 hover:bg-blue-700'
              }`}
            >
              {loading
                ? 'Menyimpan...'
                : editingId
                ? 'Simpan Perubahan'
                : 'Tambah Siswa'}
            </button>
          </div>
        </form>
      </div>

      {/* ================= AREA UPLOAD EXCEL (KHUSUS TAMBAH BARU) ================= */}
      {!editingId && (
        <div className="bg-emerald-50 p-5 rounded-xl border border-emerald-200 mb-8 flex flex-col md:flex-row items-center justify-between gap-4 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 left-0 w-1.5 h-full bg-emerald-500"></div>
          <div className="pl-2">
            <h3 className="font-bold text-emerald-800 text-lg flex items-center gap-2">
              📥 Import Massal dari Excel
            </h3>
            <p className="text-xs text-emerald-600 mt-1 font-medium">
              Siapkan file Excel dengan Header:{' '}
              <span className="bg-emerald-100 px-1 rounded text-emerald-900">
                NIS
              </span>
              ,{' '}
              <span className="bg-emerald-100 px-1 rounded text-emerald-900">
                Nama
              </span>
              ,{' '}
              <span className="bg-emerald-100 px-1 rounded text-emerald-900">
                Kelas
              </span>
            </p>
          </div>
          <div className="w-full md:w-auto">
            <label className="cursor-pointer bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-3 rounded-lg text-sm font-bold transition-colors shadow-sm w-full md:w-auto flex items-center justify-center whitespace-nowrap">
              {loading ? '⏳ Memproses...' : '📁 Pilih File Excel (.xlsx)'}
              <input
                type="file"
                accept=".xlsx, .xls, .csv"
                onChange={handleExcelImport}
                className="hidden"
                disabled={loading}
              />
            </label>
          </div>
        </div>
      )}

      {/* ================= TABEL DAFTAR SISWA ================= */}
      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-bold text-gray-800">
            Daftar Siswa Terdaftar{' '}
            <span className="text-sm bg-gray-100 px-2 py-0.5 rounded-full text-gray-500 font-medium ml-2">
              {students.length} Total
            </span>
          </h3>
          <button
            onClick={handleDeleteAll}
            disabled={students.length === 0}
            className="text-red-600 hover:text-white hover:bg-red-600 border border-red-600 px-3 py-1.5 rounded-lg text-xs font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            🗑️ Hapus Semua
          </button>
        </div>

        <div className="overflow-x-auto border border-gray-200 rounded-lg">
          <table className="w-full text-sm text-left">
            <thead className="bg-gray-50 text-gray-700 border-b border-gray-200">
              <tr>
                <th className="px-4 py-3 w-12 text-center">No</th>
                <th className="px-4 py-3">Profil Siswa</th>
                <th className="px-4 py-3">NIS</th>
                <th className="px-4 py-3">Kelas</th>
                <th className="px-4 py-3 w-32 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {students.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-8 text-center text-gray-500 italic"
                  >
                    Belum ada data siswa. Silakan input manual atau unggah file
                    Excel.
                  </td>
                </tr>
              ) : (
                students.map((student, index) => (
                  <tr key={student.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-center text-gray-500 font-medium align-middle">
                      {index + 1}
                    </td>
                    <td className="px-4 py-3 align-middle">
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
                        <span className="font-semibold text-gray-800">
                          {student.name}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 align-middle font-medium text-gray-600">
                      {student.nis || '-'}
                    </td>
                    <td className="px-4 py-3 align-middle font-medium text-gray-600">
                      {student.class_name || '-'}
                    </td>
                    <td className="px-4 py-3 align-middle text-center">
                      <div className="flex justify-center gap-2">
                        <button
                          onClick={() => handleEdit(student)}
                          className="text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-md transition-colors text-xs font-bold"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDelete(student.id, student.name)}
                          className="text-red-500 hover:text-red-700 bg-red-50 hover:bg-red-100 px-3 py-1.5 rounded-md transition-colors text-xs font-bold"
                        >
                          Hapus
                        </button>
                      </div>
                    </td>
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
