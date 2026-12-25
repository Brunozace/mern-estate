import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { trackTraffic } from '../lib/traffic';

export default function TrafficTracker() {
  const location = useLocation();
  const previous = useRef(null);
  useEffect(() => {
    if (previous.current === location.key) return;
    previous.current = location.key;
    if (['/', '/search', '/about'].includes(location.pathname)) {
      trackTraffic('page_view', location.pathname);
    }
  }, [location.key, location.pathname]);
  return null;
}
