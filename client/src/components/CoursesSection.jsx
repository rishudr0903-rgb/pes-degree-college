import React, { useState } from 'react';
import { PlusCircle, Trash2, BookMarked, Pencil, Save, X } from 'lucide-react';
import { apiFetch } from '../api';

export default function CoursesSection({ courses, onCoursesUpdated, notify }) {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [durationYears, setDurationYears] = useState(3);
  const [defaultFee, setDefaultFee] = useState(50000);
  const [subjects, setSubjects] = useState('');
  const [saving, setSaving] = useState(false);

  // Edit state
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [editDuration, setEditDuration] = useState(3);
  const [editFee, setEditFee] = useState(50000);
  const [editSubjects, setEditSubjects] = useState('');
  const [updating, setUpdating] = useState(false);

  async function handleAddCourse(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const data = await apiFetch('/courses', {
        method: 'POST',
        body: JSON.stringify({ code, name, durationYears, defaultFee, subjects }),
      });
      notify(data.message, 'success');
      setCode('');
      setName('');
      setSubjects('');
      await onCoursesUpdated();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  function startEdit(course) {
    setEditingId(course._id);
    setEditName(course.name || '');
    setEditDuration(course.durationYears || 3);
    setEditFee(course.defaultFee || 50000);
    setEditSubjects((course.subjects || []).join(', '));
  }

  function cancelEdit() {
    setEditingId(null);
  }

  async function handleSaveEdit(id) {
    setUpdating(true);
    try {
      const data = await apiFetch(`/courses/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: editName,
          durationYears: Number(editDuration),
          defaultFee: Number(editFee),
          subjects: editSubjects,
        }),
      });
      notify(data.message || 'Course & subjects updated!', 'success');
      setEditingId(null);
      await onCoursesUpdated();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setUpdating(false);
    }
  }

  async function handleDelete(id, courseCode) {
    if (!window.confirm(`Delete course ${courseCode}?`)) return;
    try {
      const data = await apiFetch(`/courses/${id}`, { method: 'DELETE' });
      notify(data.message, 'success');
      await onCoursesUpdated();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  return (
    <div>
      <div className="card">
        <h2 className="card-title">
          <PlusCircle size={19} /> Add New Course (Syncs Everywhere Automatically)
        </h2>
        <form onSubmit={handleAddCourse}>
          <div className="form-grid">
            <div className="form-group">
              <label>Course Code *</label>
              <input
                className="form-control"
                placeholder="e.g. BBA, MCA, BA"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label>Course Full Name *</label>
              <input
                className="form-control"
                placeholder="e.g. Bachelor of Business Administration"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label>Duration (Years)</label>
              <input
                className="form-control"
                type="number"
                min="1"
                max="5"
                value={durationYears}
                onChange={(e) => setDurationYears(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>Default Annual Fee (₹)</label>
              <input
                className="form-control"
                type="number"
                min="0"
                value={defaultFee}
                onChange={(e) => setDefaultFee(e.target.value)}
              />
            </div>
            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label>Subjects (comma separated)</label>
              <input
                className="form-control"
                placeholder="e.g. MANAGEMENT, MARKETING, FINANCE, ACCOUNTING"
                value={subjects}
                onChange={(e) => setSubjects(e.target.value)}
              />
            </div>
          </div>
          <button type="submit" className="btn btn-primary" disabled={saving} style={{ marginTop: 14 }}>
            {saving ? 'Adding Course...' : 'Add Course & Sync Portal'}
          </button>
        </form>
      </div>

      <div className="card">
        <h2 className="card-title">
          <BookMarked size={19} /> Active College Courses &amp; Subjects ({courses.length})
        </h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Course Name</th>
                <th>Duration</th>
                <th>Default Fee</th>
                <th>Subjects</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {courses.map((c) => {
                const isEditing = editingId === c._id;
                return (
                  <tr key={c._id || c.code}>
                    <td><strong>{c.code}</strong></td>
                    <td>
                      {isEditing ? (
                        <input
                          className="form-control"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                        />
                      ) : (
                        c.name
                      )}
                    </td>
                    <td>
                      {isEditing ? (
                        <input
                          className="form-control"
                          type="number"
                          min="1"
                          max="5"
                          style={{ width: 80 }}
                          value={editDuration}
                          onChange={(e) => setEditDuration(e.target.value)}
                        />
                      ) : (
                        `${c.durationYears} Years`
                      )}
                    </td>
                    <td>
                      {isEditing ? (
                        <input
                          className="form-control"
                          type="number"
                          min="0"
                          style={{ width: 110 }}
                          value={editFee}
                          onChange={(e) => setEditFee(e.target.value)}
                        />
                      ) : (
                        `₹${Number(c.defaultFee || 0).toLocaleString()}`
                      )}
                    </td>
                    <td>
                      {isEditing ? (
                        <input
                          className="form-control"
                          placeholder="Comma-separated subjects e.g. WEB, C++, DBMS"
                          value={editSubjects}
                          onChange={(e) => setEditSubjects(e.target.value)}
                        />
                      ) : (
                        (c.subjects || []).map((s) => (
                          <span key={s} className="badge badge-info" style={{ marginRight: 4, marginBottom: 4 }}>
                            {s}
                          </span>
                        ))
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {isEditing ? (
                          <>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={updating}
                              onClick={() => handleSaveEdit(c._id)}
                            >
                              <Save size={13} /> {updating ? 'Saving...' : 'Save'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={cancelEdit}
                            >
                              <X size={13} /> Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => startEdit(c)}
                            >
                              <Pencil size={13} /> Edit Subjects
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => handleDelete(c._id, c.code)}
                            >
                              <Trash2 size={13} /> Delete
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
