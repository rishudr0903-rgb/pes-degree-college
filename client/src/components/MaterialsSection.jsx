import React, { useEffect, useState } from 'react';
import { Upload, Download, Eye, Trash2, FileText, FolderOpen, Pencil, X } from 'lucide-react';
import { apiFetch, getMaterialDownloadUrl } from '../api';

const SEMESTERS = ['I', 'II', 'III', 'IV', 'V', 'VI'];

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function MaterialsSection({ user, courses, notify }) {
  const canUpload = ['teacher', 'principal', 'admin'].includes(user.role);
  const isStudent = user.role === 'student';

  const [materials, setMaterials] = useState([]);
  const [studentCtx, setStudentCtx] = useState(null);
  const [loading, setLoading] = useState(false);

  // Filters
  const [filterCourse, setFilterCourse] = useState(user.role === 'teacher' ? user.course : 'ALL');
  const [filterSem, setFilterSem] = useState(isStudent ? (user.semester || 'I') : 'ALL');
  const [search, setSearch] = useState('');

  // Upload / Edit Form
  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [course, setCourse] = useState(user.role === 'teacher' ? user.course : (courses[0]?.code || 'BCA'));
  const [semester, setSemester] = useState('I');
  const [subject, setSubject] = useState('');
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  async function loadMaterials() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (!isStudent && filterCourse !== 'ALL') params.set('course', filterCourse);
      if (isStudent || filterSem !== 'ALL') params.set('semester', filterSem);
      if (search.trim()) params.set('q', search.trim());

      const res = await apiFetch(`/materials?${params.toString()}`);
      setMaterials(res.materials || []);
      if (res.studentContext) setStudentCtx(res.studentContext);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMaterials();
  }, [filterCourse, filterSem]);

  function resetForm() {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setCourse(user.role === 'teacher' ? user.course : (courses[0]?.code || 'BCA'));
    setSemester('I');
    setSubject('');
    setFile(null);
    const inputEl = document.getElementById('material-file-input');
    if (inputEl) inputEl.value = '';
  }

  function startEdit(m) {
    setEditingId(m._id);
    setTitle(m.title || '');
    setDescription(m.description || '');
    setCourse(m.course || (user.role === 'teacher' ? user.course : 'BCA'));
    setSemester(m.semester || 'I');
    setSubject(m.subject || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleUpload(e) {
    e.preventDefault();
    if (!editingId && !file) {
      notify('Please choose a file (PDF, Image, DOC, PPT, etc.)', 'error');
      return;
    }
    setUploading(true);
    try {
      let res;
      if (editingId) {
        res = await apiFetch(`/materials/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify({ title, description, course, semester, subject }),
        });
      } else {
        const fd = new FormData();
        fd.append('title', title);
        fd.append('description', description);
        fd.append('course', course);
        fd.append('semester', semester);
        fd.append('subject', subject);
        fd.append('file', file);
        res = await apiFetch('/materials', { method: 'POST', body: fd });
      }
      notify(res.message, 'success');
      resetForm();
      await loadMaterials();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(id, matTitle) {
    if (!window.confirm(`Delete "${matTitle}"?`)) return;
    try {
      const res = await apiFetch(`/materials/${id}`, { method: 'DELETE' });
      notify(res.message, 'success');
      await loadMaterials();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  return (
    <div>
      {isStudent && (
        <div className="card" style={{ background: 'linear-gradient(135deg, #eff6ff 0%, #f8fafc 100%)' }}>
          <h2 className="card-title" style={{ marginBottom: 6 }}>
            <FolderOpen size={19} /> My Course Study Materials &amp; Notes
          </h2>
          <p style={{ margin: 0, fontSize: 13, color: '#475569' }}>
            Automatically filtered for your enrolled Course: <strong>{studentCtx?.course || user.course}</strong> ·
            Semester: <strong>{studentCtx?.semester || user.semester || 'I'}</strong> ·
            Subjects: <strong>{(studentCtx?.subjects || user.subjects || []).join(', ') || 'All Course Subjects'}</strong>
          </p>
        </div>
      )}

      {canUpload && (
        <div className="card">
          <h2 className="card-title">
            <Upload size={19} />{' '}
            {editingId ? `Edit Study Material: ${title}` : 'Upload Study Material (PDF, Image, DOC, PPT, XLS, ZIP)'}
          </h2>
          <form onSubmit={handleUpload}>
            <div className="form-grid">
              <div className="form-group">
                <label>Title *</label>
                <input
                  className="form-control"
                  placeholder="e.g. Unit 1 Web Notes"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label>Course *</label>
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
              <div className="form-group">
                <label>Semester *</label>
                <select className="form-control" value={semester} onChange={(e) => setSemester(e.target.value)}>
                  {SEMESTERS.map((s) => (
                    <option key={s} value={s}>Semester {s}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Subject *</label>
                <input
                  className="form-control"
                  placeholder="e.g. WEB, C++, DBMS"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  required
                />
              </div>
              {!editingId && (
                <div className="form-group">
                  <label>Select File (All formats, max 25MB) *</label>
                  <input
                    id="material-file-input"
                    className="form-control"
                    type="file"
                    accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.csv,.zip,.png,.jpg,.jpeg,.webp,.gif"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                    required
                  />
                </div>
              )}
              <div className="form-group">
                <label>Description (Optional)</label>
                <input
                  className="form-control"
                  placeholder="Short note about this file"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
              <button type="submit" className="btn btn-primary" disabled={uploading}>
                <Upload size={15} /> {uploading ? 'Saving...' : editingId ? 'Update Material' : 'Upload Material'}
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
          {!isStudent && user.role !== 'teacher' && (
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
          <select
            className="form-control"
            style={{ maxWidth: 170 }}
            value={filterSem}
            onChange={(e) => setFilterSem(e.target.value)}
          >
            <option value="ALL">All Semesters</option>
            {SEMESTERS.map((s) => (
              <option key={s} value={s}>Semester {s}</option>
            ))}
          </select>
          <input
            className="form-control"
            style={{ maxWidth: 250 }}
            placeholder="Search title or subject..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button type="button" className="btn btn-secondary" onClick={loadMaterials} disabled={loading}>
            {loading ? 'Loading...' : 'Filter'}
          </button>
        </div>

        <h3 style={{ margin: '8px 0 12px', fontSize: 16 }}>
          <FileText size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          Available Notes &amp; Files ({materials.length})
        </h3>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Title</th>
                <th>Course · Sem</th>
                <th>Subject</th>
                <th>File</th>
                <th>Uploaded By</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {materials.length === 0 ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', color: '#64748b' }}>
                    No study materials found for the selected filter.
                  </td>
                </tr>
              ) : (
                materials.map((m) => {
                  const isPreviewable =
                    String(m.mimeType || '').includes('pdf') || String(m.mimeType || '').startsWith('image/');
                  return (
                    <tr key={m._id}>
                      <td>
                        <strong>{m.title}</strong>
                        {m.description && <div style={{ fontSize: 12, color: '#64748b' }}>{m.description}</div>}
                      </td>
                      <td>{m.course} · <span className="badge badge-info">Sem {m.semester}</span></td>
                      <td><strong>{m.subject}</strong></td>
                      <td>
                        <div style={{ fontSize: 13 }}>{m.originalName}</div>
                        <small style={{ color: '#64748b' }}>{formatBytes(m.fileSize)}</small>
                      </td>
                      <td>
                        {m.uploadedByName || m.uploadedBy}
                        <div><small style={{ color: '#64748b', textTransform: 'uppercase' }}>{m.uploadedByRole}</small></div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <a
                            className="btn btn-primary btn-sm"
                            href={getMaterialDownloadUrl(m._id, false)}
                            download={m.originalName}
                          >
                            <Download size={13} /> Download
                          </a>
                          {isPreviewable && (
                            <a
                              className="btn btn-secondary btn-sm"
                              href={getMaterialDownloadUrl(m._id, true)}
                              target="_blank"
                              rel="noreferrer"
                            >
                              <Eye size={13} /> View
                            </a>
                          )}
                          {canUpload && (user.role !== 'teacher' || m.uploadedBy === user.username) && (
                            <>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => startEdit(m)}
                              >
                                <Pencil size={13} /> Edit
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() => handleDelete(m._id, m.title)}
                              >
                                <Trash2 size={13} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
