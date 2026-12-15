import { useCallback, useEffect, useState } from 'react';
import { campusPulseApi } from '../services/campusPulseApi';

const REFRESH_MS = 30000;

/** Live pulse, timeline and per-building occupancy, refreshed every 30 seconds. */
export function useCampusPulse() {
  const [pulse, setPulse] = useState(null);
  const [history, setHistory] = useState([]);
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    try {
      const [p, h, l] = await Promise.all([
        campusPulseApi.getCurrentPulse(),
        campusPulseApi.getPulseHistory('today'),
        campusPulseApi.getPulseLocations(),
      ]);
      setPulse(p);
      setHistory(h);
      setLocations(l);
      setError('');
    } catch (err) {
      setError(err.response?.data?.detail || 'Live campus data could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, REFRESH_MS);
    return () => clearInterval(interval);
  }, [refresh]);

  return { pulse, history, locations, loading, error, refresh };
}

/** Rooms and running classes of one building. */
export function useBuildingDetails(buildingId) {
  const [state, setState] = useState({ id: null, details: null, error: false });

  useEffect(() => {
    if (!buildingId) return undefined;
    let active = true;
    campusPulseApi
      .investigateBlock(buildingId)
      .then((details) => active && setState({ id: buildingId, details, error: false }))
      .catch(() => active && setState({ id: buildingId, details: null, error: true }));
    return () => {
      active = false;
    };
  }, [buildingId]);

  // Never show the previous building's rooms while the next one loads.
  return state.id === buildingId ? state : { id: null, details: null, error: false };
}
