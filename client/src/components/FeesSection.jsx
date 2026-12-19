import React, { useEffect, useState } from 'react';
import { Wallet, Receipt, Trash2, Search, Pencil, X } from 'lucide-react';
import { apiFetch } from '../api';

const YEARS = ['ALL', '1st Year', '2nd Year', '3rd Year'];
const MODES = ['UPI', 'Cash', 'Bank Transfer / NEFT', 'Card / POS', 'DD / Cheque', 'Fee Adjustment'];

export default function FeesSection({ user, courses, notify }) {
  const canEditFees = user.role === 'admin' || user.role === 'principal';
  const isAdmin = user.role === 'admin';
  const [activeYear, setActiveYear] = useState('ALL');
  const [courseFilter, setCourseFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [data, setData] = useState({ records: [], payments: [], yearSummary: {}, record: null });
  const [loading, setLoading] = useState(false);

  // Admin / Principal form
  const [editingFee, setEditingFee] = useState(false);
  const [studentUsername, setStudentUsername] = useState('');
  const [year, setYear] = useState('1st Year');
  const [totalFee, setTotalFee] = useState('');
  const [paidFee, setPaidFee] = useState('');
  const [paymentMode, setPaymentMode] = useState('UPI');
  const [remarks, setRemarks] = useState('');
  const [saving, setSaving] = useState(false);

  async function loadFees() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (activeYear !== 'ALL') params.set('year', activeYear);
      if (courseFilter !== 'ALL') params.set('course', courseFilter);
      if (search.trim()) params.set('q', search.trim());
      const res = await apiFetch(`/fees?${params.toString()}`);
      setData(res);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadFees();
  }, [activeYear, courseFilter]);

  async function handleSaveFee(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch('/fees', {
        method: 'POST',
        body: JSON.stringify({
          studentUsername,
          year,
          totalFee: Number(totalFee),
          paidFee: Number(paidFee),
          paymentMode,
          remarks,
        }),
      });
      notify(res.message, 'success');
      setEditingFee(false);
      setStudentUsername('');
      setTotalFee('');
      setPaidFee('');
      setRemarks('');
      await loadFees();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteHistory(id) {
    if (!window.confirm('Delete this payment ledger entry?')) return;
    try {
      const res = await apiFetch(`/fees/history/${id}`, { method: 'DELETE' });
      notify(res.message, 'success');
      await loadFees();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  function startEditFee(r) {
    setEditingFee(true);
    setStudentUsername(r.studentUsername || '');
    setYear(r.year || '1st Year');
    setTotalFee(String(r.totalFee ?? 0));
    setPaidFee(String(r.paidFee ?? 0));
    setRemarks('Fee updated');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function cancelEditFee() {
    setEditingFee(false);
    setStudentUsername('');
    setTotalFee('');
    setPaidFee('');
    setRemarks('');
  }

  if (user.role === 'student') {
    const rec = data.record;
    const balance = rec ? Math.max(0, Number(rec.totalFee) - Number(rec.paidFee)) : 0;
    return (
      <div>
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-label">Academic Year</div>
            <div className="stat-value" style={{ fontSize: 20 }}>{rec?.year || user.year || '1st Year'}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Total Fee</div>
            <div className="stat-value">₹{Number(rec?.totalFee || 0).toLocaleString()}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Paid Fee</div>
            <div className="stat-value" style={{ color: '#15803d' }}>₹{Number(rec?.paidFee || 0).toLocaleString()}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Pending Balance</div>
            <div className="stat-value" style={{ color: balance > 0 ? '#b91c1c' : '#15803d' }}>
              ₹{balance.toLocaleString()}
            </div>
          </div>
        </div>

        <div className="card">
          <h2 className="card-title"><Receipt size={19} /> My Payment &amp; Ledger History</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Receipt No</th>
                  <th>Year</th>
                  <th>Amount Paid</th>
                  <th>Balance After</th>
                  <th>Mode</th>
                  <th>Remarks</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {(data.payments || []).length === 0 ? (
                  <tr><td colSpan="7" style={{ textAlign: 'center', color: '#64748b' }}>No fee payments recorded yet.</td></tr>
                ) : (
                  data.payments.map((p) => (
                    <tr key={p._id}>
                      <td><strong>{p.receiptNo}</strong></td>
                      <td><span className="badge badge-info">{p.year}</span></td>
                      <td>₹{Number(p.amountChange || p.newPaid).toLocaleString()}</td>
                      <td>₹{Number(p.balanceAfter || 0).toLocaleString()}</td>
                      <td>{p.paymentMode}</td>
                      <td>{p.remarks || '-'}</td>
                      <td>{new Date(p.recordedAt).toLocaleDateString()}</td>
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

  const yrSummary = data.yearSummary || {};

  return (
    <div>
      {/* Year-wise Tabs: All Years | 1st Year | 2nd Year | 3rd Year */}
      <div className="nav-tabs" style={{ marginBottom: 16 }}>
        {YEARS.map((yr) => (
          <button
            key={yr}
            type="button"
            className={`nav-tab ${activeYear === yr ? 'active' : ''}`}
            onClick={() => setActiveYear(yr)}
          >
            <Wallet size={15} />
            {yr === 'ALL' ? 'All Years Ledger' : `${yr} Section`}
            {yr !== 'ALL' && yrSummary[yr] && (
              <span className="badge badge-info" style={{ marginLeft: 4 }}>
                {yrSummary[yr].studentCount}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Year Summary Cards */}
      <div className="stats-grid">
        {['1st Year', '2nd Year', '3rd Year'].map((yr) => {
          const s = yrSummary[yr] || { studentCount: 0, totalFee: 0, paidFee: 0, pendingFee: 0, paymentCount: 0 };
          return (
            <div
              key={yr}
              className="stat-card"
              style={{
                cursor: 'pointer',
                borderColor: activeYear === yr ? '#1d4ed8' : undefined,
                background: activeYear === yr ? '#eff6ff' : undefined,
              }}
              onClick={() => setActiveYear(yr)}
            >
              <div className="stat-label">{yr} Summary ({s.studentCount} students)</div>
              <div className="stat-value" style={{ fontSize: 19, color: '#15803d' }}>
                Collected: ₹{Number(s.paidFee).toLocaleString()}
              </div>
              <div style={{ fontSize: 12, color: '#b91c1c', marginTop: 4, fontWeight: 600 }}>
                Pending: ₹{Number(s.pendingFee).toLocaleString()} · {s.paymentCount} Receipts
              </div>
            </div>
          );
        })}
      </div>

      {canEditFees && (
        <div className="card">
          <h2 className="card-title">
            <Wallet size={19} /> {editingFee ? `Edit Fee for ${studentUsername}` : 'Record / Update Student Fee'}
          </h2>
          <form onSubmit={handleSaveFee}>
            <div className="form-grid">
              <div className="form-group">
                <label>Student USN *</label>
                <input
                  className="form-control"
                  placeholder="e.g. U21ME24S0015"
                  value={studentUsername}
                  onChange={(e) => setStudentUsername(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label>Academic Year *</label>
                <select className="form-control" value={year} onChange={(e) => setYear(e.target.value)}>
                  <option value="1st Year">1st Year</option>
                  <option value="2nd Year">2nd Year</option>
                  <option value="3rd Year">3rd Year</option>
                </select>
              </div>
              <div className="form-group">
                <label>Total Fee (₹) *</label>
                <input
                  className="form-control"
                  type="number"
                  min="0"
                  value={totalFee}
                  onChange={(e) => setTotalFee(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label>Paid Fee (₹) *</label>
                <input
                  className="form-control"
                  type="number"
                  min="0"
                  value={paidFee}
                  onChange={(e) => setPaidFee(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label>Payment Mode</label>
                <select className="form-control" value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)}>
                  {MODES.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Remarks</label>
                <input
                  className="form-control"
                  placeholder="e.g. 1st Installment"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : editingFee ? 'Update Fee & Generate Receipt' : 'Save Fee & Generate Receipt'}
              </button>
              {editingFee && (
                <button type="button" className="btn btn-secondary" onClick={cancelEditFee}>
                  <X size={14} /> Cancel Edit
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      {/* Filter Bar */}
      <div className="card">
        <div className="filter-bar">
          <select
            className="form-control"
            style={{ maxWidth: 200 }}
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
          >
            <option value="ALL">All Courses</option>
            {courses.map((c) => (
              <option key={c.code} value={c.code}>{c.code}</option>
            ))}
          </select>
          <input
            className="form-control"
            style={{ maxWidth: 260 }}
            placeholder="Search USN, Name, Receipt No..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button type="button" className="btn btn-secondary" onClick={loadFees} disabled={loading}>
            <Search size={15} /> {loading ? 'Loading...' : 'Search'}
          </button>
        </div>

        <h3 style={{ margin: '10px 0', fontSize: 16 }}>
          {activeYear === 'ALL' ? 'All Years' : activeYear} — Student Fee Status ({(data.records || []).length})
        </h3>
        <div className="table-wrap" style={{ marginBottom: 24 }}>
          <table>
            <thead>
              <tr>
                <th>USN</th>
                <th>Course</th>
                <th>Year</th>
                <th>Total Fee</th>
                <th>Paid Fee</th>
                <th>Balance</th>
                <th>Status</th>
                {canEditFees && <th>Action</th>}
              </tr>
            </thead>
            <tbody>
              {(data.records || []).length === 0 ? (
                <tr><td colSpan="8" style={{ textAlign: 'center', color: '#64748b' }}>No records for {activeYear}.</td></tr>
              ) : (
                data.records.map((r) => {
                  const bal = Math.max(0, Number(r.totalFee) - Number(r.paidFee));
                  return (
                    <tr key={r._id}>
                      <td><strong>{r.studentUsername}</strong></td>
                      <td>{r.course}</td>
                      <td><span className="badge badge-info">{r.year || '1st Year'}</span></td>
                      <td>₹{Number(r.totalFee).toLocaleString()}</td>
                      <td>₹{Number(r.paidFee).toLocaleString()}</td>
                      <td>₹{bal.toLocaleString()}</td>
                      <td>
                        <span className={`badge ${bal === 0 ? 'badge-pass' : 'badge-warn'}`}>
                          {bal === 0 ? 'Cleared' : 'Pending'}
                        </span>
                      </td>
                      {canEditFees && (
                        <td>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => startEditFee(r)}>
                            <Pencil size={13} /> Edit
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <h3 style={{ margin: '10px 0', fontSize: 16 }}>
          <Receipt size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          {activeYear === 'ALL' ? 'All Years' : activeYear} — Payment &amp; Ledger History ({(data.payments || []).length})
        </h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Receipt No</th>
                <th>USN / Name</th>
                <th>Course · Year</th>
                <th>Change</th>
                <th>New Paid</th>
                <th>Balance After</th>
                <th>Mode / Remarks</th>
                <th>Date</th>
                {isAdmin && <th>Action</th>}
              </tr>
            </thead>
            <tbody>
              {(data.payments || []).length === 0 ? (
                <tr><td colSpan="9" style={{ textAlign: 'center', color: '#64748b' }}>No ledger history for {activeYear}.</td></tr>
              ) : (
                data.payments.map((p) => (
                  <tr key={p._id}>
                    <td><strong>{p.receiptNo}</strong></td>
                    <td>{p.studentUsername}<br /><small style={{ color: '#64748b' }}>{p.studentName}</small></td>
                    <td>{p.course} · <span className="badge badge-info">{p.year || '1st Year'}</span></td>
                    <td style={{ color: Number(p.amountChange) >= 0 ? '#15803d' : '#b91c1c', fontWeight: 700 }}>
                      {Number(p.amountChange) >= 0 ? '+' : ''}₹{Number(p.amountChange).toLocaleString()}
                    </td>
                    <td>₹{Number(p.newPaid).toLocaleString()}</td>
                    <td>₹{Number(p.balanceAfter).toLocaleString()}</td>
                    <td>{p.paymentMode}<br /><small style={{ color: '#64748b' }}>{p.remarks || '-'}</small></td>
                    <td>{new Date(p.recordedAt).toLocaleDateString()}</td>
                    {isAdmin && (
                      <td>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDeleteHistory(p._id)}
                        >
                          <Trash2 size={13} />
                        </button>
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
