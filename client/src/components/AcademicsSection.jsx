import React, { useEffect, useState } from 'react';
import { Award, Trash2, Search, Pencil, X } from 'lucide-react';
import { apiFetch } from '../api';

const SEMESTERS = ['ALL', 'I', 'II', 'III', 'IV', 'V', 'VI'];

export default function AcademicsSection({ user, courses, notify }) {
  const canEdit = ['admin', 'principal', 'teacher'].includes(user.role);
  const [records, setRecords] = useState([]);
  const [filterCourse, setFilterCourse] = useState(user.role === 'teacher' ? user.course : 'ALL');
  const [filterSem, setFilterSem] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);

  // Add / Edit form state
  const [editingId, setEditingId] = useState(null);
  const [studentUsername, setStudentUsername] = useState('');
  const [course, setCourse] = useState(user.role === 'teacher' ? user.course : (courses[0]?.code || 'BCA'));
  const [semester, setSemester] = useState('I');
  const [subjectCode, setSubjectCode] = useState('');
  const [subjectName, setSubjectName] = useState('');
  const [seMarks, setSeMarks] = useState('');
  const [iaMarks, setIaMarks] = useState('');
  const [classesAttended, setClassesAttended] = useState('');
  const [totalClasses, setTotalClasses] = useState('100');
  const [saving, setSaving] = useState(false);

  async function loadRecords() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (canEdit && user.role !== 'teacher' && filterCourse !== 'ALL') params.set('course', filterCourse);
      if (filterSem !== 'ALL') params.set('semester', filterSem);
      if (search.trim()) params.set('q', search.trim());
      const res = await apiFetch(`/academics?${params.toString()}`);
      setRecords(res.records || []);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRecords();
  }, [filterCourse, filterSem]);

  function resetForm() {
    setEditingId(null);
    setStudentUsername('');
    setCourse(user.role === 'teacher' ? user.course : (courses[0]?.code || 'BCA'));
    setSemester('I');
    setSubjectCode('');
    setSubjectName('');
    setSeMarks('');
    setIaMarks('');
    setClassesAttended('');
    setTotalClasses('100');
  }

  function startEdit(rec) {
    setEditingId(rec._id);
    setStudentUsername(rec.studentUsername || '');
    setCourse(rec.course || (user.role === 'teacher' ? user.course : 'BCA'));
    setSemester(rec.semester || 'I');
    setSubjectCode(rec.subjectCode || '');
    setSubjectName(rec.subjectName || '');
    setSeMarks(String(rec.seMarks ?? 0));
    setIaMarks(String(rec.iaMarks ?? 0));
    setClassesAttended(String(rec.classesAttended ?? 0));
    setTotalClasses(String(rec.totalClasses ?? 100));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        studentUsername,
        course,
        semester,
        subjectCode,
        subjectName,
        seMarks: Number(seMarks),
        iaMarks: Number(iaMarks),
        classesAttended: Number(classesAttended),
        totalClasses: Number(totalClasses),
      };

      const res = editingId
        ? await apiFetch(`/academics/${editingId}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          })
        : await apiFetch('/academics', {
            method: 'POST',
            body: JSON.stringify(payload),
          });

      notify(res.message, 'success');
      resetForm();
      await loadRecords();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    if (!window.confirm('Delete this academic record?')) return;
    try {
      const res = await apiFetch(`/academics/${id}`, { method: 'DELETE' });
      notify(res.message, 'success');
      if (editingId === id) resetForm();
      await loadRecords();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  return (
    <div>
      {canEdit && (
        <div className="card">
          <h2 className="card-title">
            <Award size={19} />{' '}
            {editingId ? `Edit Marks & Attendance (${studentUsername})` : 'Add Student Marks & Attendance'}
          </h2>
          <form onSubmit={handleSave}>
            <div className="form-grid">
              <div className="form-group">
                <label>Student USN *</label>
                <input
                  className="form-control"
                  placeholder="e.g. U21ME24S0015"
                  value={studentUsername}
                  onChange={(e) => setStudentUsername(e.target.value)}
                  disabled={Boolean(editingId)}
                  required
                />
              </div>
              <div className="form-group">
                <label>Course</label>
                <select
                  className="form-control"
                  value={course}
                  onChange={(e) => setCourse(e.target.value)}
                  disabled={user.role === 'teacher' || Boolean(editingId)}
                >
                  {courses.map((c) => (
                    <option key={c.code} value={c.code}>{c.code}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Semester</label>
                <select className="form-control" value={semester} onChange={(e) => setSemester(e.target.value)}>
                  {SEMESTERS.filter((s) => s !== 'ALL').map((s) => (
                    <option key={s} value={s}>Sem {s}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Subject Code</label>
                <input
                  className="form-control"
                  placeholder="e.g. WEB001"
                  value={subjectCode}
                  onChange={(e) => setSubjectCode(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>Subject Name *</label>
                <input
                  className="form-control"
                  placeholder="e.g. WEB, C++, DBMS"
                  value={subjectName}
                  onChange={(e) => setSubjectName(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label>SE Marks (0-80)</label>
                <input
                  className="form-control"
                  type="number"
                  min="0"
                  max="80"
                  value={seMarks}
                  onChange={(e) => setSeMarks(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label>IA Marks (0-20)</label>
                <input
                  className="form-control"
                  type="number"
                  min="0"
                  max="20"
                  value={iaMarks}
                  onChange={(e) => setIaMarks(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label>Classes Attended</label>
                <input
                  className="form-control"
                  type="number"
                  min="0"
                  value={classesAttended}
                  onChange={(e) => setClassesAttended(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label>Total Classes</label>
                <input
                  className="form-control"
                  type="number"
                  min="1"
                  value={totalClasses}
                  onChange={(e) => setTotalClasses(e.target.value)}
                  required
                />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : editingId ? 'Update Marks & Attendance' : 'Save Marks & Attendance'}
              </button>
              {editingId && (
                <button type="button" className="btn btn-secondary" onClick={resetForm}>
                  <X size={14} /> Cancel Edit
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <div className="filter-bar">
          {canEdit && user.role !== 'teacher' && (
            <select
              className="form-control"
              style={{ maxWidth: 180 }}
              value={filterCourse}
              onChange={(e) => setFilterCourse(e.target.value)}
            >
              <option value="ALL">All Courses</option>
              {courses.map((c) => (
                <option key={c.code} value={c.code}>{c.code}</option>
              ))}
            </select>
          )}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {SEMESTERS.map((s) => (
              <button
                key={s}
                type="button"
                className={`btn btn-sm ${filterSem === s ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setFilterSem(s)}
              >
                {s === 'ALL' ? 'All Semesters' : `Sem ${s}`}
              </button>
            ))}
          </div>
          {canEdit && (
            <>
              <input
                className="form-control"
                style={{ maxWidth: 220 }}
                placeholder="Search USN or Subject..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <button type="button" className="btn btn-secondary btn-sm" onClick={loadRecords} disabled={loading}>
                <Search size={14} /> Search
              </button>
            </>
          )}
        </div>

        <h3 style={{ margin: '8px 0 12px', fontSize: 16 }}>
          {user.role === 'student' ? 'My Results & Attendance' : 'Student Results & Attendance'} ({records.length})
        </h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {canEdit && <th>USN</th>}
                <th>Course · Sem</th>
                <th>Subject</th>
                <th>SE + IA = Total</th>
                <th>Grade / Status</th>
                <th>Attendance</th>
                {canEdit && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {records.length === 0 ? (
                <tr><td colSpan="7" style={{ textAlign: 'center', color: '#64748b' }}>No academic records found.</td></tr>
              ) : (
                records.map((r) => (
                  <tr key={r._id}>
                    {canEdit && <td><strong>{r.studentUsername}</strong></td>}
                    <td>{r.course} · <span className="badge badge-info">Sem {r.semester}</span></td>
                    <td><strong>{r.subjectName}</strong> {r.subjectCode && <small style={{ color: '#64748b' }}>({r.subjectCode})</small>}</td>
                    <td>{r.seMarks} + {r.iaMarks} = <strong>{r.marksObtained}/{r.maxMarks}</strong></td>
                    <td>
                      <strong>{r.grade}</strong>{' '}
                      <span className={`badge ${r.resultStatus === 'Pass' ? 'badge-pass' : 'badge-fail'}`}>
                        {r.resultStatus}
                      </span>
                    </td>
                    <td>{r.classesAttended}/{r.totalClasses} (<strong>{r.attendancePct}%</strong>)</td>
                    {canEdit && (
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => startEdit(r)}>
                            <Pencil size={13} /> Edit
                          </button>
                          <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDelete(r._id)}>
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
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
