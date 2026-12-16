/**
 * Translate raw database / network errors into messages a user can act on.
 */
export function friendlyTransactionError(err: unknown, fallback: string): string {
  const raw =
    err instanceof Error
      ? err.message
      : typeof err === 'string'
      ? err
      : (err as { message?: string } | null)?.message ?? ''
  const msg = String(raw || '')

  if (/numeric field overflow|value out of range|out of range|too large/i.test(msg)) {
    return 'Nominal terlalu besar. Maksimal Rp 9.999.999.999.999.'
  }
  if (/invalid input syntax for type (date|timestamp)|invalid date|date\/time field value out of range/i.test(msg)) {
    return 'Tanggal tidak valid. Periksa kembali tanggal transaksi.'
  }
  if (/failed to fetch|networkerror|network request failed|load failed/i.test(msg)) {
    return 'Koneksi bermasalah. Periksa internet kamu lalu coba lagi.'
  }
  return msg || fallback
}
