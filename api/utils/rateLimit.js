// Per-process limiter. Behind multiple instances, replace with a shared store.
export function rateLimit({ max, windowMs, capacity = 10000 }) {
  const buckets = new Map();
  return (req, res, next) => {
    const now = Date.now();
    for (const [key, bucket] of buckets) {
      if (bucket.until <= now) buckets.delete(key);
    }
    const key = req.ip;
    let bucket = buckets.get(key);
    if (!bucket) {
      if (buckets.size >= capacity) {
        res.set('Retry-After', String(Math.ceil(windowMs / 1000)));
        return res.status(429).json({ success: false, message: 'Demasiadas solicitudes. Intenta más tarde.' });
      }
      bucket = { count: 0, until: now + windowMs };
      buckets.set(key, bucket);
    }
    bucket.count++;
    if (bucket.count > max) {
      res.set('Retry-After', String(Math.ceil((bucket.until - now) / 1000)));
      return res.status(429).json({ success: false, message: 'Demasiadas solicitudes. Intenta más tarde.' });
    }
    next();
  };
}
