import { useEffect, useState } from 'react';
import api from '../services/api/client';

/**
 * Subjects from GET /core-hub/subjects ({ id, name, code, semester, faculty_id }).
 * Subjects taught by `facultyId` are listed first.
 */
export function useSubjects(facultyId) {
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    api
      .get('/core-hub/subjects')
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res.data) ? res.data : [];
        const mine = (s) => (facultyId != null && s.faculty_id === facultyId ? 0 : 1);
        setSubjects([...list].sort((a, b) => mine(a) - mine(b) || (a.code || '').localeCompare(b.code || '')));
      })
      .catch((err) => active && setError(err.response?.data?.detail || 'Unable to load subjects'))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [facultyId]);

  return { subjects, loading, error };
}

export const subjectOptionLabel = (s) => `${s.code ? `${s.code} · ` : ''}${s.name} (Sem ${s.semester ?? '—'})`;

export default useSubjects;
