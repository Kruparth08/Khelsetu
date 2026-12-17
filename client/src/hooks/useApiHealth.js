import { useCallback, useEffect, useState } from 'react';
import apiRequest from '../services/apiClient.js';

export function useApiHealth() {
  const [status, setStatus] = useState({
    loading: true,
    apiConnected: false,
    dbConnected: false,
    dbReason: '',
    integrations: { cloudinary: false, email: false, payments: false },
    error: '',
  });

  const refresh = useCallback(async () => {
    setStatus((prev) => ({ ...prev, loading: true, error: '' }));
    try {
      const [apiRes, dbRes] = await Promise.allSettled([
        apiRequest('/api/health'),
        apiRequest('/api/health/db'),
      ]);

      const apiOk = apiRes.status === 'fulfilled' && apiRes.value?.success;
      const dbOk = dbRes.status === 'fulfilled' && Boolean(dbRes.value?.data?.connected);
      const dbReason =
        dbRes.status === 'fulfilled'
          ? dbRes.value?.data?.reason || ''
          : dbRes.reason?.message || 'Database check failed';

      setStatus({
        loading: false,
        apiConnected: apiOk,
        dbConnected: dbOk,
        dbReason,
        integrations: apiOk ? apiRes.value.data?.integrations || {} : {},
        error: apiOk ? '' : apiRes.reason?.message || 'Backend API unreachable',
      });
    } catch (err) {
      setStatus((prev) => ({
        ...prev,
        loading: false,
        apiConnected: false,
        dbConnected: false,
        error: err.message,
      }));
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { ...status, refresh };
}

export default useApiHealth;
