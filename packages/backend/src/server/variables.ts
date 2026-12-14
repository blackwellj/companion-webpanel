/** Read a variable through Companion's documented HTTP API. No button required. */
export type VariableResult =
  | { status: 'ok'; value: string }
  | { status: 'missing' | 'unavailable' }

export async function readVariable(
  host: string, port: number, label: string, name: string,
  fetchImpl: typeof fetch = fetch,
): Promise<VariableResult> {
  // Never allow a path segment to alter the endpoint.
  if (!label || !name || label === '.' || label === '..' || name === '.' || name === '..') {
    return { status: 'missing' }
  }
  const endpoint = label === 'custom'
    ? `/api/custom-variable/${encodeURIComponent(name)}/value`
    : `/api/variable/${encodeURIComponent(label)}/${encodeURIComponent(name)}/value`
  try {
    const response = await fetchImpl(`http://${host}:${port}${endpoint}`, {
      signal: AbortSignal.timeout(1500),
      redirect: 'error',
    })
    if (response.status === 404) return { status: 'missing' }
    if (!response.ok) return { status: 'unavailable' }
    return { status: 'ok', value: await response.text() }
  } catch {
    return { status: 'unavailable' }
  }
}
