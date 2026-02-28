import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { useNavigate } from 'react-router-dom';

export default function InputAbsensi() {
  const [students, setStudents] = useState<any[]>([]);
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [attendance, setAttendance] = useState<{ [key: string]: string }>({});
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  const navigate = useNavigate();

  // 1. Ambil data siswa saat pertama kali buka halaman
  useEffect(() => {
    fetchStudents();
  }, []);

  // 2. Ambil data absensi setiap kali TANGGAL atau DATA SISWA berubah
  useEffect(() => {
    if (students.length > 0) {
      fetchAttendanceForDate();
    }
  }, [date, students]);

  const fetchStudents = async () => {
    const { data, error } = await supabase
      .from('students')
      .select('*')
      .order('name', { ascending: true });

    if (!error && data) {
      setStudents(data);
    }
  };

  // FITUR BARU: Menarik data absensi yang sudah ada di tanggal yang dipilih
  const fetchAttendanceForDate = async () => {
    const { data: existingRecords, error } = await supabase
      .from('attendances')
      .select('student_id, status')
      .eq('date', date);

    if (!error) {
      const newAttendance: { [key: string]: string } = {};

      // Default: Set semua siswa ke 'Hadir' terlebih dahulu
      students.forEach((student) => {
        newAttendance[student.id] = 'Hadir';
      });

      // Jika di tanggal tsb sudah ada data sebelumnya, timpa default 'Hadir' dengan status aslinya
      if (existingRecords && existingRecords.length > 0) {
        existingRecords.forEach((record) => {
          newAttendance[record.student_id] = record.status;
        });
      }

      setAttendance(newAttendance);
    }
  };

  const handleStatusChange = (studentId: string, status: string) => {
    setAttendance((prev) => ({ ...prev, [studentId]: status }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage({ type: '', text: '' });

    try {
      const studentIds = students.map((s) => s.id);

      // LANGKAH 1: HAPUS DATA LAMA (ANTI-DUPLIKAT)
      // Hapus absensi di tanggal ini khusus untuk siswa-siswa tersebut
      const { error: deleteError } = await supabase
        .from('attendances')
        .delete()
        .eq('date', date)
        .in('student_id', studentIds);

      if (deleteError) throw deleteError;

      // LANGKAH 2: INSERT DATA BARU / UPDATE
      const recordsToInsert = students.map((student) => ({
        student_id: student.id,
        date: date,
        status: attendance[student.id],
      }));

      const { error: insertError } = await supabase
        .from('attendances')
        .insert(recordsToInsert);

      if (insertError) throw insertError;

      setMessage({
        type: 'success',
        text:
          'Data absensi tanggal ' + date + ' berhasil disimpan / diperbarui!',
      });
    } catch (error: any) {
      setMessage({
        type: 'error',
        text: 'Gagal menyimpan data: ' + error.message,
      });
    } finally {
      setLoading(false);
      setTimeout(() => setMessage({ type: '', text: '' }), 3000);
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-3 md:p-6">
      {/* Header */}
      <div className="flex justify-between items-center mb-4 bg-white p-3 md:p-4 rounded-xl shadow-sm border border-gray-100">
        <div>
          <h2 className="text-lg md:text-xl font-bold text-gray-800">
            Input Absensi Harian
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Catat atau perbarui kehadiran siswa
          </p>
        </div>
        <button
          onClick={() => navigate('/guru')}
          className="text-gray-600 hover:text-gray-900 bg-gray-100 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors"
        >
          Kembali
        </button>
      </div>

      {message.text && (
        <div
          className={`p-3 mb-4 rounded-lg text-sm font-medium text-center shadow-sm ${
            message.type === 'success'
              ? 'bg-green-100 text-green-700'
              : 'bg-red-100 text-red-700'
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="bg-white p-3 md:p-5 rounded-xl shadow-sm border border-gray-100">
        <form onSubmit={handleSubmit}>
          {/* Pilih Tanggal */}
          <div className="mb-4 max-w-xs mx-auto md:mx-0">
            <label className="block text-xs font-bold text-gray-500 mb-1 ml-1">
              Tanggal Absensi
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-1.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm font-medium text-gray-700 text-center md:text-left bg-blue-50/30"
              required
            />
          </div>

          {/* Daftar Siswa */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2 md:gap-3 mb-6">
            {students.length === 0 ? (
              <div className="col-span-full p-4 text-center text-gray-500 text-sm italic bg-gray-50 rounded-lg border border-gray-200">
                Belum ada data siswa.
              </div>
            ) : (
              students.map((student, index) => (
                <div
                  key={student.id}
                  className="relative flex flex-col items-center p-2 bg-white rounded-lg border border-gray-200 hover:border-blue-400 shadow-sm transition-all h-full"
                >
                  {/* Nomor di Pojok */}
                  <div className="absolute top-1.5 left-2 text-[10px] font-bold text-gray-400">
                    {index + 1}
                  </div>

                  {/* Foto Dipaksa Crop Bulat Sempurna */}
                  <div className="w-10 h-10 rounded-full overflow-hidden border border-gray-200 mt-2 flex-shrink-0 bg-gray-50 flex items-center justify-center">
                    {student.photo_url ? (
                      <img
                        src={student.photo_url}
                        alt="Foto"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-sm font-bold text-blue-600">
                        {student.name.charAt(0)}
                      </span>
                    )}
                  </div>

                  {/* Nama Siswa */}
                  <div className="mt-2 mb-3 font-semibold text-gray-700 text-xs text-center line-clamp-2 w-full px-1 min-h-[2rem] flex items-center justify-center">
                    {student.name}
                  </div>

                  {/* Tombol Kehadiran Berwarna */}
                  <div className="w-full grid grid-cols-2 border border-gray-300 rounded overflow-hidden mt-auto">
                    {['Hadir', 'Sakit', 'Izin', 'Alpa'].map((status, idx) => {
                      const isSelected = attendance[student.id] === status;

                      // === PERBAIKAN LOGIKA WARNA DI SINI ===
                      let colorClass =
                        'bg-gray-50 text-gray-600 hover:bg-gray-200'; // Default belum dipilih

                      if (isSelected) {
                        if (status === 'Hadir') {
                          colorClass = 'bg-emerald-500 text-white'; // Hijau
                        } else if (status === 'Sakit') {
                          colorClass = 'bg-amber-400 text-amber-950'; // Kuning (teks gelap agar jelas)
                        } else if (status === 'Izin') {
                          colorClass = 'bg-sky-500 text-white'; // Biru Terang
                        } else if (status === 'Alpa') {
                          colorClass = 'bg-rose-600 text-white'; // Merah
                        }
                      }

                      // Menambahkan garis batas antar kotak
                      const borderRight =
                        idx % 2 === 0 ? 'border-r border-gray-300' : '';
                      const borderBottom =
                        idx < 2 ? 'border-b border-gray-300' : '';

                      return (
                        <label
                          key={status}
                          className={`cursor-pointer flex items-center justify-center py-1.5 text-[10px] md:text-xs font-bold transition-colors duration-200 ${colorClass} ${borderRight} ${borderBottom}`}
                        >
                          <input
                            type="radio"
                            name={`status-${student.id}`}
                            value={status}
                            checked={isSelected}
                            onChange={() =>
                              handleStatusChange(student.id, status)
                            }
                            className="hidden absolute opacity-0 w-0 h-0"
                          />
                          {status}
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="flex justify-end pt-3 border-t border-gray-100">
            <button
              type="submit"
              disabled={loading || students.length === 0}
              className="w-full md:w-auto bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 px-8 rounded-lg transition-colors disabled:bg-blue-300 shadow-sm text-sm"
            >
              {loading ? 'Menyimpan...' : 'Simpan / Update Absensi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
