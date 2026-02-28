import { useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';
import { useNavigate } from 'react-router-dom';
import {
  UserPlus,
  CalendarCheck,
  FileEdit,
  BookOpen,
  ClipboardCheck,
  BarChart3,
  LogOut,
} from 'lucide-react';
import logo from '../assets/logokalper.png';

export default function TeacherDashboard() {
  const [user, setUser] = useState<any>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const checkSession = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        navigate('/login');
      } else {
        setUser(session.user);
      }
    };
    checkSession();
  }, [navigate]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/login');
  };

  if (!user)
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 text-blue-600 font-medium font-sans">
        Memuat Dashboard...
      </div>
    );

  const menus = [
    {
      title: 'Input Data Siswa',
      desc: 'Registrasi siswa baru',
      path: '/guru/input-siswa',
      icon: <UserPlus className="w-7 h-7 text-blue-500" />,
    },
    {
      title: 'Input Absensi',
      desc: 'Catat kehadiran harian',
      path: '/guru/input-absensi',
      icon: <CalendarCheck className="w-7 h-7 text-emerald-500" />,
    },
    {
      title: 'Input Nilai',
      desc: 'Input nilai per mata pelajaran',
      path: '/guru/input-nilai',
      icon: <FileEdit className="w-7 h-7 text-orange-500" />,
    },
    {
      title: 'Buku Penghubung',
      desc: 'Komunikasi dengan orang tua',
      path: '/guru/buku-penghubung',
      icon: <BookOpen className="w-7 h-7 text-purple-500" />,
    },
    {
      title: 'Rekap Kehadiran',
      desc: 'Laporan absensi & download PDF',
      path: '/guru/rekap-pdf',
      icon: <ClipboardCheck className="w-7 h-7 text-rose-500" />,
    },
    {
      title: 'Rekap Nilai',
      desc: 'Statistik nilai, total & rata-rata',
      path: '/guru/rekap-nilai',
      icon: <BarChart3 className="w-7 h-7 text-indigo-500" />,
    },
  ];

  return (
    <div className="min-h-screen bg-[#FDFDFD] font-sans">
      {/* Header Modern */}
      <nav className="bg-white/80 backdrop-blur-md border-b border-gray-100 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="flex justify-between h-20 items-center">
            <div className="flex items-center gap-4">
              <img src={logo} alt="Logo" className="h-10 w-auto" />
              <div className="hidden md:block">
                <h1 className="text-lg font-extrabold text-gray-900 tracking-tight">
                  Teacher Dashboard
                </h1>
                <p className="text-[10px] text-gray-400 uppercase font-bold tracking-[0.2em]">
                  Kalper System
                </p>
              </div>
            </div>

            <div className="flex items-center gap-6">
              <div className="text-right hidden sm:block">
                <p className="text-sm font-bold text-gray-800 leading-none">
                  {user.email}
                </p>
                <span className="text-[11px] text-emerald-500 font-bold uppercase tracking-wider">
                  Teacher
                </span>
              </div>
              <button
                onClick={handleLogout}
                className="flex items-center gap-2 bg-gray-50 hover:bg-red-50 text-gray-500 hover:text-red-600 px-4 py-2 rounded-xl transition-all duration-300 font-semibold text-xs border border-gray-200 hover:border-red-100"
              >
                <LogOut className="w-4 h-4" />
                <span>Logout</span>
              </button>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto p-8 lg:p-12">
        <header className="mb-12">
          <h2 className="text-4xl font-black text-gray-900 tracking-tight mb-2">
            Pusat Kendali Guru
          </h2>
          <p className="text-gray-500 font-medium">
            Selamat bertugas! Kelola semua data akademik dari satu tempat.
          </p>
        </header>

        {/* Grid Menu */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {menus.map((menu, index) => (
            <div
              key={index}
              onClick={() => navigate(menu.path)}
              className="group bg-white p-8 rounded-[2rem] border border-gray-100 hover:border-blue-500/30 shadow-[0_4px_20px_-10px_rgba(0,0,0,0.05)] hover:shadow-[0_20px_40px_-15px_rgba(59,130,246,0.15)] transition-all duration-500 cursor-pointer relative overflow-hidden"
            >
              <div className="mb-6 w-14 h-14 bg-gray-50 rounded-2xl flex items-center justify-center group-hover:bg-blue-50 group-hover:scale-110 transition-all duration-500">
                {menu.icon}
              </div>
              <h3 className="text-xl font-bold text-gray-800 mb-2 group-hover:text-blue-600 transition-colors">
                {menu.title}
              </h3>
              <p className="text-gray-400 text-sm leading-relaxed font-medium">
                {menu.desc}
              </p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
