// Cookie-authenticated mutations accept only same-origin browser requests.
export function requireSameOrigin(req) {
  if (['GET', 'HEAD'].includes(req.method)) return;
  const origin = req.headers.origin;
  const host = req.headers.host;
  if (
    req.method !== 'DELETE' &&
    !req.headers['content-type']?.startsWith('application/json')
  ) {
    const error = new Error('Use a JSON request.');
    error.status = 415;
    throw error;
  }
  if (!origin || new URL(origin).host !== host) {
    const error = new Error('Please use this site to make changes.');
    error.status = 403;
    throw error;
  }
}

export function apiError(res, error) {
  return res
    .status(error.status || 500)
    .json({
      error: error.status ? error.message : 'Unable to complete this request.',
    });
}
