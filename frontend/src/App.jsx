import { useCallback, useEffect, useRef, useState } from 'react';
import { authService, studentService } from './api.js';

const emptyStudent = {
  name: '',
  rollNumber: '',
  email: '',
  marks: [],
  enrolledAt: '',
  isActive: true
};

function App() {
  const [session, setSession] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('student-api-session') || 'null');
    } catch {
      return null;
    }
  });
  const sessionRef = useRef(session);
  const [authMode, setAuthMode] = useState('login');
  const [credentials, setCredentials] = useState({ email: '', password: '' });
  const [students, setStudents] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, totalItems: 0, totalPages: 0 });
  const [filters, setFilters] = useState({ search: '', sortBy: 'enrolledAt', sortOrder: 'desc' });
  const [form, setForm] = useState(emptyStudent);
  const [editingId, setEditingId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  const persistSession = useCallback((nextSession) => {
    sessionRef.current = nextSession;
    localStorage.setItem('student-api-session', JSON.stringify(nextSession));
    setSession(nextSession);
  }, []);

  const logout = useCallback(() => {
    sessionRef.current = null;
    localStorage.removeItem('student-api-session');
    setSession(null);
    setStudents([]);
    setForm(emptyStudent);
    setEditingId('');
  }, []);

  const loadStudents = useCallback(async (page = 1) => {
    const currentSession = sessionRef.current;
    if (!currentSession?.token) return;
    setLoading(true);
    setError('');
    try {
      const result = await studentService.getStudents(currentSession, {
        page: String(page),
        limit: '10',
        ...(filters.search.trim() ? { search: filters.search.trim() } : {}),
        sortBy: filters.sortBy,
        sortOrder: filters.sortOrder
      }, persistSession);
      setStudents(result.data);
      setPagination(result.pagination);
    } catch (requestError) {
      setError(requestError.message);
      if (requestError.status === 401) logout();
    } finally {
      setLoading(false);
    }
  }, [session, filters, persistSession, logout]);

  useEffect(() => {
    loadStudents(1);
  }, [loadStudents]);

  async function submitAuth(event) {
    event.preventDefault();
    setError('');
    try {
      const authenticate = authMode === 'register' ? authService.register : authService.login;
      persistSession(await authenticate(credentials));
      setCredentials({ email: '', password: '' });
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  function updateForm(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function updateMark(index, field, value) {
    setForm((current) => ({
      ...current,
      marks: current.marks.map((mark, markIndex) =>
        markIndex === index ? { ...mark, [field]: value } : mark)
    }));
  }

  async function submitStudent(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    const student = {
      name: form.name,
      rollNumber: form.rollNumber || undefined,
      email: form.email || undefined,
      marks: form.marks.map((mark) => ({ subject: mark.subject, score: Number(mark.score) })),
      ...(form.enrolledAt ? { enrolledAt: new Date(form.enrolledAt).toISOString() } : {}),
      isActive: form.isActive
    };
    try {
      if (editingId) {
        await studentService.updateStudent(sessionRef.current, editingId, student, persistSession);
        setNotice('Student updated.');
      } else {
        await studentService.createStudent(sessionRef.current, student, persistSession);
        setNotice('Student created.');
      }
      setForm(emptyStudent);
      setEditingId('');
      await loadStudents(1);
    } catch (requestError) {
      setError(requestError.message);
      if (requestError.status === 401) logout();
    }
  }

  function startEditing(student) {
    setEditingId(student._id);
    setForm({
      name: student.name,
      rollNumber: student.rollNumber || '',
      email: student.email,
      marks: (student.marks || []).map((mark) => ({
        subject: mark.subject,
        score: String(mark.score)
      })),
      enrolledAt: student.enrolledAt ? new Date(student.enrolledAt).toISOString().slice(0, 10) : '',
      isActive: student.isActive
    });
    setNotice('');
    setError('');
  }

  async function removeStudent(id) {
    if (!window.confirm('Delete this student?')) return;
    setError('');
    setNotice('');
    try {
      await studentService.deleteStudent(sessionRef.current, id, persistSession);
      setNotice('Student deleted.');
      const nextPage = students.length === 1 && pagination.page > 1 ? pagination.page - 1 : pagination.page;
      await loadStudents(nextPage);
    } catch (requestError) {
      setError(requestError.message);
      if (requestError.status === 401) logout();
    }
  }

  if (!session?.token) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <p className="eyebrow">STUDENT MANAGEMENT</p>
          <h1>{authMode === 'login' ? 'Welcome back' : 'Create an account'}</h1>
          <p className="muted">Sign in to manage student records.</p>
          {error && <p className="alert error">{error}</p>}
          <form onSubmit={submitAuth} className="stack">
            <label>Email<input type="email" autoComplete="email" required value={credentials.email} onChange={(event) => setCredentials({ ...credentials, email: event.target.value })} /></label>
            <label>Password<input type="password" autoComplete={authMode === 'login' ? 'current-password' : 'new-password'} minLength="8" required value={credentials.password} onChange={(event) => setCredentials({ ...credentials, password: event.target.value })} /></label>
            <button type="submit">{authMode === 'login' ? 'Sign in' : 'Register'}</button>
          </form>
          <button className="text-button" onClick={() => { setError(''); setAuthMode(authMode === 'login' ? 'register' : 'login'); }}>
            {authMode === 'login' ? 'Need an account? Register' : 'Already registered? Sign in'}
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="page">
      <header className="topbar">
        <div>
          <p className="eyebrow">STUDENT MANAGEMENT</p>
          <h1>Students</h1>
        </div>
        <div className="account">
          <span>{session.user?.email}</span>
          <button className="secondary" onClick={logout}>Sign out</button>
        </div>
      </header>

      {error && <p className="alert error" role="alert">{error}</p>}
      {notice && <p className="alert success" role="status">{notice}</p>}

      <section className="panel">
        <h2>{editingId ? 'Edit student' : 'Add student'}</h2>
        <form className="student-form" onSubmit={submitStudent}>
          <label>Name<input required maxLength="100" value={form.name} onChange={(event) => updateForm('name', event.target.value)} /></label>
          <label>Roll number<input maxLength="50" value={form.rollNumber} onChange={(event) => updateForm('rollNumber', event.target.value)} /></label>
          <label>Email<input type="email" value={form.email} onChange={(event) => updateForm('email', event.target.value)} /></label>
          <label>Enrollment date<input type="date" value={form.enrolledAt} onChange={(event) => updateForm('enrolledAt', event.target.value)} /></label>
          <label className="checkbox-label"><input type="checkbox" checked={form.isActive} onChange={(event) => updateForm('isActive', event.target.checked)} />Active</label>
          <div className="marks-editor">
            <span className="field-title">Marks</span>
            {form.marks.map((mark, index) => (
              <div className="mark-row" key={`mark-${index}`}>
                <input aria-label={`Subject ${index + 1}`} placeholder="Subject" required value={mark.subject} onChange={(event) => updateMark(index, 'subject', event.target.value)} />
                <input aria-label={`Score ${index + 1}`} placeholder="Score" type="number" step="any" required value={mark.score} onChange={(event) => updateMark(index, 'score', event.target.value)} />
                <button type="button" className="secondary" onClick={() => updateForm('marks', form.marks.filter((_, markIndex) => markIndex !== index))}>Remove</button>
              </div>
            ))}
            <button type="button" className="secondary add-mark" onClick={() => updateForm('marks', [...form.marks, { subject: '', score: '' }])}>Add mark</button>
          </div>
          <div className="form-actions">
            <button type="submit">{editingId ? 'Save changes' : 'Add student'}</button>
            {editingId && <button type="button" className="secondary" onClick={() => { setEditingId(''); setForm(emptyStudent); }}>Cancel</button>}
          </div>
        </form>
      </section>

      <section className="panel">
        <div className="list-heading">
          <div><h2>Student records</h2><p className="muted">{pagination.totalItems} total</p></div>
          <form className="filters" onSubmit={(event) => { event.preventDefault(); loadStudents(1); }}>
            <input aria-label="Search students by name" placeholder="Search by name" value={filters.search} onChange={(event) => setFilters({ ...filters, search: event.target.value })} />
            <select aria-label="Sort students by" value={filters.sortBy} onChange={(event) => setFilters({ ...filters, sortBy: event.target.value })}>
              <option value="enrolledAt">Enrollment date</option>
              <option value="name">Name</option>
              <option value="rollNumber">Roll number</option>
              <option value="marks">Marks</option>
            </select>
            <select aria-label="Sort direction" value={filters.sortOrder} onChange={(event) => setFilters({ ...filters, sortOrder: event.target.value })}>
              <option value="desc">Descending</option>
              <option value="asc">Ascending</option>
            </select>
            <button type="submit" className="secondary">Apply</button>
          </form>
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Name</th><th>Roll number</th><th>Email</th><th>Marks</th><th>Enrolled</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {students.map((student) => (
                <tr key={student._id}>
                  <td>{student.name}</td>
                  <td>{student.rollNumber || '—'}</td>
                  <td>{student.email || '—'}</td>
                  <td>{(student.marks || []).map((mark) => `${mark.subject}: ${mark.score}`).join(', ') || '—'}</td>
                  <td>{student.enrolledAt ? new Date(student.enrolledAt).toLocaleDateString() : '—'}</td>
                  <td>{student.isActive ? 'Active' : 'Inactive'}</td>
                  <td className="row-actions">
                    <button className="text-button" onClick={() => startEditing(student)}>Edit</button>
                    <button className="text-button danger-text" onClick={() => removeStudent(student._id)}>Delete</button>
                  </td>
                </tr>
              ))}
              {!loading && students.length === 0 && <tr><td colSpan="7" className="empty">No students found.</td></tr>}
              {loading && <tr><td colSpan="7" className="empty">Loading students…</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="pagination">
          <button className="secondary" disabled={pagination.page <= 1 || loading} onClick={() => loadStudents(pagination.page - 1)}>Previous</button>
          <span>Page {pagination.page} of {Math.max(pagination.totalPages, 1)}</span>
          <button className="secondary" disabled={pagination.page >= pagination.totalPages || loading} onClick={() => loadStudents(pagination.page + 1)}>Next</button>
        </div>
      </section>
    </main>
  );
}

export default App;
