import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import ParentDashboard from './pages/ParentDashboard';
import Login from './pages/Login';
import TeacherDashboard from './pages/TeacherDashboard';
import InputSiswa from './pages/InputSiswa';
import InputAbsensi from './pages/InputAbsensi';
import InputNilai from './pages/InputNilai';
import BukuPenghubung from './pages/BukuPenghubung';
import RekapPDF from './pages/RekapPDF';
import RekapNilai from './pages/RekapNilai';

// Import komponen penjaga pintu yang baru kita buat
import ProtectedRoute from './ProtectedRoute';

function App() {
  return (
    <Router>
      <Routes>
        {/* === RUTE PUBLIK (Bisa diakses siapa saja / Orang Tua) === */}
        <Route path="/" element={<ParentDashboard />} />
        <Route path="/login" element={<Login />} />

        {/* === RUTE RAHASIA (Hanya bisa diakses jika sudah Login) === */}
        <Route
          path="/guru"
          element={
            <ProtectedRoute>
              <TeacherDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/guru/input-siswa"
          element={
            <ProtectedRoute>
              <InputSiswa />
            </ProtectedRoute>
          }
        />
        <Route
          path="/guru/input-absensi"
          element={
            <ProtectedRoute>
              <InputAbsensi />
            </ProtectedRoute>
          }
        />
        <Route
          path="/guru/input-nilai"
          element={
            <ProtectedRoute>
              <InputNilai />
            </ProtectedRoute>
          }
        />
        <Route
          path="/guru/buku-penghubung"
          element={
            <ProtectedRoute>
              <BukuPenghubung />
            </ProtectedRoute>
          }
        />
        <Route
          path="/guru/rekap-pdf"
          element={
            <ProtectedRoute>
              <RekapPDF />
            </ProtectedRoute>
          }
        />
        <Route
          path="/guru/rekap-nilai"
          element={
            <ProtectedRoute>
              <RekapNilai />
            </ProtectedRoute>
          }
        />
      </Routes>
    </Router>
  );
}

export default App;
