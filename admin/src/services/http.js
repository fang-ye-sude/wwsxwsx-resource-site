export async function apiRequest(path, options = {}) {
  const headers = {
    ...(options.headers || {}),
  }

  const requestOptions = {
    credentials: 'include',
    ...options,
    headers,
  }

  if (options.body && !(options.body instanceof FormData)) {
    requestOptions.body = JSON.stringify(options.body)
    requestOptions.headers['Content-Type'] = 'application/json'
  }

  const response = await fetch(path, requestOptions)
  const payload = await response.json().catch(() => ({}))

  if (response.status === 401 || response.status === 403) {
    throw new Error('AUTH_REQUIRED')
  }

  if (!response.ok || payload.ok === false) {
    throw new Error(payload.message || '请求失败')
  }

  return payload.data
}
