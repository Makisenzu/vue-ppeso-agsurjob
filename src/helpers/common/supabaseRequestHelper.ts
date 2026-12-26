/**
 * The `{ error }` message an Edge Function returned with a non-2xx status (supabase-js keeps it in the response
 * body), or `notDeployed` when Supabase itself answered that the function doesn't exist.
 */
export async function readFunctionError(error: unknown, notDeployed: string): Promise<string | null> {
  const response = (error as { context?: Response } | null)?.context
  if (!response || typeof response.json !== 'function') return null
  try {
    const body = (await response.clone().json()) as { error?: string; message?: string }
    return response.status === 404 && !body.error ? notDeployed : body.error || body.message || null
  } catch {
    return null
  }
}

/** ILIKE needs %, _ and \ escaped to match them literally */
export function likePattern(value: string): string {
  return `%${value.replace(/[\\%_]/g, (c) => `\\${c}`)}%`
}
