import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { supabase } from './supabaseClient'; // Sesuaikan path jika file ini di dalam folder

export default function ProtectedRoute({
  children,
}: {
  children: React.ReactNode;
}) {
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Cek apakah ada user yang sedang login saat ini
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    // Pantau jika user tiba-tiba logout
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="p-8 text-center text-gray-500">
        Memeriksa akses keamanan...
      </div>
    );
  }

  // Jika tidak ada sesi login, tendang ke halaman /login
  if (!session) {
    return <Navigate to="/login" replace />;
  }

  // Jika lolos (sudah login), izinkan masuk ke halaman yang dituju
  return <>{children}</>;
}
