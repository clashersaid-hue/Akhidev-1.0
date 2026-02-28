import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { useNavigate } from 'react-router-dom';

export default function BukuPenghubung() {
  const [students, setStudents] = useState<any[]>([]);
  const [selectedStudent, setSelectedStudent] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [type, setType] = useState('Informasi'); // State Kategori kembali!
  const [description, setDescription] = useState('');

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  const navigate = useNavigate();

  useEffect(() => {
    fetchStudents();
  }, []);

  const fetchStudents = async () => {
    const { data, error } = await supabase
      .from('students')
      .select('id, name, nis')
      .order('name', { ascending: true });

    if (!error && data) {
      setStudents(data);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent) {
      setMessage({
        type: 'error',
        text: 'Silakan pilih siswa terlebih dahulu.',
      });
      return;
    }

    setLoading(true);
    setMessage({ type: '', text: '' });

    try {
      // Mengirimkan type dan description sesuai dengan struktur tabel baru
      const { error } = await supabase.from('incidents').insert([
        {
          student_id: selectedStudent,
          date: date,
          type: type,
          description: description,
        },
      ]);

      if (error) throw error;

      setMessage({
        type: 'success',
        text: 'Catatan Buku Penghubung berhasil dikirim!',
      });

      setDescription('');
      setSelectedStudent('');
      setType('Informasi'); // Reset ke default
    } catch (error: any) {
      setMessage({
        type: 'error',
        text: 'Gagal mengirim catatan: ' + error.message,
      });
    } finally {
      setLoading(false);
      setTimeout(() => setMessage({ type: '', text: '' }), 3000);
    }
  };

  return (
    <div className="max-w-3xl mx-auto p-4 md:p-8">
      <div className="flex justify-between items-center mb-6 bg-white p-4 rounded-xl shadow-sm border border-gray-100">
        <div>
          <h2 className="text-xl font-bold text-gray-800">Buku Penghubung</h2>
          <p className="text-sm text-gray-500 mt-1">
            Kirim pesan, catatan kejadian, atau evaluasi ke orang tua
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

      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">
                Pilih Siswa
              </label>
              <select
                value={selectedStudent}
                onChange={(e) => setSelectedStudent(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm font-medium text-gray-700"
                required
              >
                <option value="" disabled>
                  -- Pilih Siswa --
                </option>
                {students.map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.name} {student.nis ? `(${student.nis})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">
                Tanggal Catatan
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm font-medium text-gray-700"
                required
              />
            </div>
          </div>

          {/* Tombol Pilih Kategori Dikembalikan */}
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">
              Kategori Catatan
            </label>
            <div className="grid grid-cols-3 gap-3">
              {['Informasi', 'Prestasi', 'Evaluasi'].map((cat) => {
                const isSelected = type === cat;
                return (
                  <label
                    key={cat}
                    className={`cursor-pointer border text-center py-2 px-3 rounded-lg text-sm font-bold transition-all ${
                      isSelected && cat === 'Informasi'
                        ? 'bg-blue-100 border-blue-400 text-blue-700 shadow-sm'
                        : isSelected && cat === 'Prestasi'
                        ? 'bg-green-100 border-green-400 text-green-700 shadow-sm'
                        : isSelected && cat === 'Evaluasi'
                        ? 'bg-red-100 border-red-400 text-red-700 shadow-sm'
                        : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="kategori"
                      value={cat}
                      checked={isSelected}
                      onChange={() => setType(cat)}
                      className="hidden absolute opacity-0 w-0 h-0"
                    />
                    {cat}
                  </label>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">
              Isi Catatan / Deskripsi Kejadian
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Contoh: Budi hari ini sangat aktif di kelas, namun perlu lebih fokus saat mengerjakan tugas matematika..."
              rows={6}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm text-gray-700 resize-y"
              required
            ></textarea>
          </div>

          <div className="flex justify-end pt-4 border-t border-gray-100">
            <button
              type="submit"
              disabled={loading}
              className="w-full md:w-auto bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-8 rounded-lg transition-colors disabled:bg-blue-300 shadow-sm text-sm"
            >
              {loading ? 'Menyimpan...' : 'Kirim Pesan ke Orang Tua'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
