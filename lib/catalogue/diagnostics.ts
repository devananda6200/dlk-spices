type QueryFailure = { status: number; error: { code?: string; message?: string } | null }

/** Fixed diagnostic messages: never forward raw database errors, tokens or query contents. */
export function diagnoseCatalogueQuery({ status, error }: QueryFailure) {
  const code = error?.code?.trim() || 'NO_ERROR_CODE'
  if (status === 0 || /fetch failed|network|timeout|aborted/i.test(error?.message ?? '')) {
    return { kind: 'connection', status, code, action: 'Cannot reach Supabase. Check the project URL, project status, DNS and network access.' }
  }
  if (status === 401) {
    return { kind: 'configuration', status, code, action: 'Check that the Supabase URL and publishable key belong to the same active project.' }
  }
  if (status === 403 || code === '42501') {
    return { kind: 'permissions', status, code, action: 'Check catalogue table grants and row-level policies. Do not disable RLS or use a secret key in the browser.' }
  }
  if (status === 404 || ['42P01', '42703', 'PGRST200', 'PGRST204', 'PGRST205'].includes(code)) {
    return { kind: 'schema', status, code, action: 'Apply the unapplied catalogue migrations in README.md, then retry.' }
  }
  return { kind: 'service', status, code, action: 'Check the Supabase project status and database/API logs, then retry.' }
}
