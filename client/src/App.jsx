import React, { useEffect, useState } from 'react';
import {
  LogOut,
  Award,
  FolderOpen,
  Wallet,
  Users,
  BookMarked,
  LayoutDashboard,
} from 'lucide-react';
import { apiFetch, getToken, setToken } from './api';
import LoginView from './components/LoginView';
import AcademicsSection from './components/AcademicsSection';
import MaterialsSection from './components/MaterialsSection';
import FeesSection from './components/FeesSection';
import CoursesSection from './components/CoursesSection';
import UsersSection from './components/UsersSection';

export default function App() {
  const [user, setUser] = useState(null);
  const [courses, setCourses] = useState([]);
  const [activeTab, setActiveTab] = useState('academics');
  const [booting, setBooting] = useState(true);
  const [toast, setToast] = useState(null);

  function notify(message, type = 'success') {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4000);
  }

  async function loadCourses() {
    try {
      const res = await apiFetch('/courses');
      setCourses(res.courses || []);
    } catch {
      // Fallback empty
    }
  }

  useEffect(() => {
    async function boot() {
      await loadCourses();
      const token = getToken();
      if (token) {
        try {
          const res = await apiFetch('/auth/me');
          setUser(res.user);
          setActiveTab(res.user.role === 'admin' ? 'fees' : 'academics');
        } catch {
          setToken('');
        }
      }
      setBooting(false);
    }
    boot();
  }, []);

  function handleLoginSuccess(loggedInUser) {
    setUser(loggedInUser);
    setActiveTab(loggedInUser.role === 'admin' ? 'fees' : 'academics');
  }

  function handleLogout() {
    setToken('');
    setUser(null);
    notify('Logged out successfully.', 'success');
  }

  if (booting) {
    return (
      <div className="login-page">
        <div className="card" style={{ padding: '28px 36px', textAlign: 'center' }}>
          <h2 style={{ margin: 0, color: '#0b3c78' }}>Loading PES College Portal...</h2>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <LoginView courses={courses} onLoginSuccess={handleLoginSuccess} notify={notify} />
        {toast && <div className={`toast toast-${toast.type}`}>{toast.message}</div>}
      </>
    );
  }

  const tabs = [];
  if (user.role === 'student') {
    tabs.push(
      { id: 'academics', label: 'Results & Attendance', icon: Award },
      { id: 'materials', label: 'Study Materials & Notes', icon: FolderOpen },
      { id: 'fees', label: 'My Fees & Receipts', icon: Wallet }
    );
  } else if (user.role === 'teacher') {
    tabs.push(
      { id: 'academics', label: 'Marks & Attendance', icon: Award },
      { id: 'materials', label: 'Upload & Manage Notes', icon: FolderOpen },
      { id: 'users', label: 'Students Directory', icon: Users }
    );
  } else if (user.role === 'principal') {
    tabs.push(
      { id: 'academics', label: 'All Marks & Attendance', icon: Award },
      { id: 'materials', label: 'Upload & Manage Notes', icon: FolderOpen },
      { id: 'users', label: 'Teachers & Students', icon: Users },
      { id: 'fees', label: 'Fees Overview (Year-wise)', icon: Wallet }
    );
  } else if (user.role === 'admin') {
    tabs.push(
      { id: 'fees', label: 'Fees & Year-wise Ledger', icon: Wallet },
      { id: 'courses', label: 'Manage Courses', icon: BookMarked },
      { id: 'materials', label: 'Upload & Manage Notes', icon: FolderOpen },
      { id: 'users', label: 'Users & Accounts', icon: Users },
      { id: 'academics', label: 'Marks & Attendance', icon: Award }
    );
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-brand">
          <h1>
            <LayoutDashboard size={20} style={{ verticalAlign: 'middle', marginRight: 8 }} />
            PES Degree College Portal
          </h1>
          <p>
            Welcome, <strong>{user.fullName}</strong> ({user.username}) · {user.course}
            {user.year ? ` · ${user.year}` : ''}
            {user.semester ? ` · Sem ${user.semester}` : ''}
          </p>
        </div>
        <div className="topbar-user">
          <span className="role-pill">{user.role}</span>
          <button type="button" className="btn btn-logout" onClick={handleLogout}>
            <LogOut size={15} /> Logout
          </button>
        </div>
      </header>

      <main className="main-container">
        <nav className="nav-tabs">
          {tabs.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                className={`nav-tab ${activeTab === t.id ? 'active' : ''}`}
                onClick={() => setActiveTab(t.id)}
              >
                <Icon size={16} />
                {t.label}
              </button>
            );
          })}
        </nav>

        {activeTab === 'academics' && <AcademicsSection user={user} courses={courses} notify={notify} />}
        {activeTab === 'materials' && <MaterialsSection user={user} courses={courses} notify={notify} />}
        {activeTab === 'fees' && <FeesSection user={user} courses={courses} notify={notify} />}
        {activeTab === 'courses' && user.role === 'admin' && (
          <CoursesSection courses={courses} onCoursesUpdated={loadCourses} notify={notify} />
        )}
        {activeTab === 'users' && ['admin', 'principal', 'teacher'].includes(user.role) && (
          <UsersSection user={user} courses={courses} notify={notify} />
        )}
      </main>

      {toast && <div className={`toast toast-${toast.type}`}>{toast.message}</div>}
    </div>
  );
}
