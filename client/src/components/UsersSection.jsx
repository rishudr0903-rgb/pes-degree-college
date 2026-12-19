import React, { useEffect, useState } from 'react';
import { Users, UserPlus, Trash2, Search, Pencil, X } from 'lucide-react';
import { apiFetch } from '../api';

export default function UsersSection({ user, courses, notify }) {
  const [users, setUsers] = useState([]);
  const [roleFilter, setRoleFilter] = useState(user.role === 'teacher' ? 'student' : 'ALL');
  const [courseFilter, setCourseFilter] = useState(user.role === 'teacher' ? user.course : 'ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);

  // Add / Edit Form
  const [editingId, setEditingId] = useState(null);
  const [role, setRole] = useState('student');
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [course, setCourse] = useState(user.role === 'teacher' ? user.course : (courses[0]?.code || 'BCA'));
  const [semester, setSemester] = useState('I');
  const [year, setYear] = useState('1st Year');
  const [subjects, setSubjects] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [saving, setSaving] = useState(false);

  async function loadUsers() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (roleFilter !== 'ALL') params.set('role', roleFilter);
      if (courseFilter !== 'ALL') params.set('course', courseFilter);
      if (search.trim()) params.set('q', search.trim());
      const res = await apiFetch(`/users?${params.toString()}`);
      setUsers(res.users || []);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUsers();
  }, [roleFilter, courseFilter]);

  function resetForm() {
    setEditingId(null);
    setRole('student');
    setUsername('');
    setFullName('');
    setEmail('');
    setPassword('');
    setCourse(user.role === 'teacher' ? user.course : (courses[0]?.code || 'BCA'));
    setSemester('I');
    setYear('1st Year');
    setSubjects('');
    setMobileNumber('');
  }

  function startEdit(u) {
    setEditingId(u.id);
    setRole(u.role || 'student');
    setUsername(u.username || '');
    setFullName(u.fullName || '');
    setEmail(u.email || '');
    setPassword('');
    setCourse(u.course || (courses[0]?.code || 'BCA'));
    setSemester(u.semester || 'I');
    setYear(u.year || '1st Year');
    setSubjects(Array.isArray(u.subjects) ? u.subjects.join(', ') : '');
    setMobileNumber(u.mobileNumber || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleSaveUser(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        fullName,
        email,
        course,
        year,
        semester,
        subjects,
        mobileNumber,
      };
      if (password.trim()) {
        payload.password = password;
      }

      const res = editingId
        ? await apiFetch(`/users/${editingId}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          })
        : await apiFetch('/users', {
            method: 'POST',
            body: JSON.stringify({ ...payload, username, role, password }),
          });

      notify(res.message, 'success');
      resetForm();
      await loadUsers();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id, uname) {
    if (!window.confirm(`Delete account ${uname}?`)) return;
    try {
      const res = await apiFetch(`/users/${id}`, { method: 'DELETE' });
      notify(res.message, 'success');
      if (editingId === id) resetForm();
      await loadUsers();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  return (
    <div>
      <div className="card">
        <h2 className="card-title">
          <UserPlus size={19} />{' '}
          {editingId ? `Edit Account: ${username}` : 'Add New Student / Teacher Account'}
        </h2>
        <form onSubmit={handleSaveUser}>
          <div className="form-grid">
            <div className="form-group">
              <label>Role</label>
              <select
                className="form-control"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                disabled={user.role === 'teacher' || Boolean(editingId)}
              >
                <option value="student">Student</option>
                {user.role !== 'teacher' && <option value="teacher">Teacher</option>}
                {user.role === 'admin' && <option value="principal">Principal</option>}
              </select>
            </div>
            <div className="form-group">
              <label>Username / USN *</label>
              <input
                className="form-control"
                placeholder="e.g. U21ME24S0099"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={Boolean(editingId)}
                required
              />
            </div>
            <div className="form-group">
              <label>Full Name *</label>
              <input
                className="form-control"
                placeholder="Full Name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label>Registered Email (for OTP)</label>
              <input
                className="form-control"
                type="email"
                placeholder="student@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>{editingId ? 'New Password (leave blank to keep)' : 'Password (min 6 chars) *'}</label>
              <input
                className="form-control"
                type="password"
                placeholder={editingId ? 'Leave blank to keep current' : 'Min 6 characters'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required={!editingId}
              />
            </div>
            <div className="form-group">
              <label>Course</label>
              <select
                className="form-control"
                value={course}
                onChange={(e) => setCourse(e.target.value)}
                disabled={user.role === 'teacher'}
              >
                {courses.map((c) => (
                  <option key={c.code} value={c.code}>{c.code}</option>
                ))}
              </select>
            </div>
            {role === 'student' && (
              <>
                <div className="form-group">
                  <label>Academic Year</label>
                  <select className="form-control" value={year} onChange={(e) => setYear(e.target.value)}>
                    <option value="1st Year">1st Year</option>
                    <option value="2nd Year">2nd Year</option>
                    <option value="3rd Year">3rd Year</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Semester</label>
                  <select className="form-control" value={semester} onChange={(e) => setSemester(e.target.value)}>
                    {['I', 'II', 'III', 'IV', 'V', 'VI'].map((s) => (
                      <option key={s} value={s}>Sem {s}</option>
                    ))}
                  </select>
                </div>
              </>
            )}
            <div className="form-group">
              <label>Subjects (comma separated)</label>
              <input
                className="form-control"
                placeholder="e.g. WEB, C++, DBMS"
                value={subjects}
                onChange={(e) => setSubjects(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>Mobile Number</label>
              <input
                className="form-control"
                placeholder="10-digit mobile"
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
              />
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Update Account' : 'Create Account'}
            </button>
            {editingId && (
              <button type="button" className="btn btn-secondary" onClick={resetForm}>
                <X size={14} /> Cancel Edit
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="card">
        <div className="filter-bar">
          {user.role !== 'teacher' && (
            <>
              <select
                className="form-control"
                style={{ maxWidth: 160 }}
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
              >
                <option value="ALL">All Roles</option>
                <option value="student">Students</option>
                <option value="teacher">Teachers</option>
                <option value="principal">Principal</option>
              </select>
              <select
                className="form-control"
                style={{ maxWidth: 180 }}
                value={courseFilter}
                onChange={(e) => setCourseFilter(e.target.value)}
              >
                <option value="ALL">All Courses</option>
                {courses.map((c) => (
                  <option key={c.code} value={c.code}>{c.code}</option>
                ))}
              </select>
            </>
          )}
          <input
            className="form-control"
            style={{ maxWidth: 240 }}
            placeholder="Search username, name, email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button type="button" className="btn btn-secondary" onClick={loadUsers} disabled={loading}>
            <Search size={15} /> Search
          </button>
        </div>

        <h3 style={{ margin: '8px 0 12px', fontSize: 16 }}>
          <Users size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          Directory ({users.length})
        </h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Username</th>
                <th>Full Name</th>
                <th>Role</th>
                <th>Course · Year · Sem</th>
                <th>Subjects</th>
                <th>Email / Mobile</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td><strong>{u.username}</strong></td>
                  <td>{u.fullName}</td>
                  <td><span className="badge badge-info">{u.role}</span></td>
                  <td>
                    {u.course}
                    {u.year && ` · ${u.year}`}
                    {u.semester && ` · Sem ${u.semester}`}
                  </td>
                  <td>{(u.subjects || []).join(', ') || '-'}</td>
                  <td>
                    <div>{u.email || '-'}</div>
                    {u.mobileNumber && <small style={{ color: '#64748b' }}>{u.mobileNumber}</small>}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => startEdit(u)}
                      >
                        <Pencil size={13} /> Edit
                      </button>
                      {(user.role === 'admin' || user.role === 'principal') && u.role !== 'admin' && (
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDelete(u.id, u.username)}
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
