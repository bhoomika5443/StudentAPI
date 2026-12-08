const API_BASE_URL = import.meta.env.VITE_API_URL || '';
let refreshInFlight;

async function request(path, { session, onSessionUpdated, retrying = false, ...options } = {}) {
  const response = await fetch(`${API_BASE_URL}/api${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
      ...options.headers
    }
  });

  if (response.status === 401 && session?.refreshToken && !retrying) {
    if (!refreshInFlight) {
      refreshInFlight = authService.refresh(session.refreshToken)
        .finally(() => { refreshInFlight = undefined; });
    }
    const refreshed = await refreshInFlight;
    const updatedSession = { ...session, ...refreshed };
    onSessionUpdated?.(updatedSession);
    return request(path, {
      ...options,
      session: updatedSession,
      onSessionUpdated,
      retrying: true
    });
  }

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(body.error || `Request failed (${response.status}).`);
    error.status = response.status;
    error.details = body.details || [];
    throw error;
  }
  return body;
}

export const authService = {
  register: (credentials) => request('/auth/register', {
    method: 'POST',
    body: JSON.stringify(credentials)
  }),
  login: (credentials) => request('/auth/login', {
    method: 'POST',
    body: JSON.stringify(credentials)
  }),
  refresh: (refreshToken) => request('/auth/refresh', {
    method: 'POST',
    body: JSON.stringify({ refreshToken })
  })
};

export const studentService = {
  getStudents: (session, filters, onSessionUpdated) => {
    const query = new URLSearchParams(filters);
    return request(`/students?${query}`, { session, onSessionUpdated });
  },
  getStudent: (session, id, onSessionUpdated) => request(`/students/${id}`, {
    session,
    onSessionUpdated
  }),
  createStudent: (session, student, onSessionUpdated) => request('/students', {
    session,
    onSessionUpdated,
    method: 'POST',
    body: JSON.stringify(student)
  }),
  updateStudent: (session, id, student, onSessionUpdated) => request(`/students/${id}`, {
    session,
    onSessionUpdated,
    method: 'PUT',
    body: JSON.stringify(student)
  }),
  patchStudent: (session, id, student, onSessionUpdated) => request(`/students/${id}`, {
    session,
    onSessionUpdated,
    method: 'PATCH',
    body: JSON.stringify(student)
  }),
  deleteStudent: (session, id, onSessionUpdated) => request(`/students/${id}`, {
    session,
    onSessionUpdated,
    method: 'DELETE'
  })
};
