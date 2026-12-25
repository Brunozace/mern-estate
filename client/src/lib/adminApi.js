export async function adminApi(path, { method = 'GET', body, csrfToken, signal } = {}) {
  const headers = { 'X-Admin-Request': '1' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (csrfToken) headers['X-Admin-CSRF'] = csrfToken;
  const response = await fetch(`/api/admin${path}`, {
    method, headers, credentials: 'include', cache: 'no-store', signal,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let data;
  try { data = await response.json(); } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('El servidor no respondió correctamente. Intenta nuevamente.');
  }
  if (!response.ok) {
    const error = new Error(data.message || 'No se pudo completar la solicitud');
    error.status = response.status;
    throw error;
  }
  return data;
}
