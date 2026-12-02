import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const supabase = url && key ? createClient<Database>(url, key) : null

export function backend() {
  if (!supabase) throw new Error('Die Datenbankverbindung ist noch nicht eingerichtet.')
  return supabase
}

export function failureMessage(error: unknown) {
  if (typeof error === 'object' && error && 'message' in error && typeof error.message === 'string') {
    return error.message
  }
  return 'Der Vorgang konnte nicht abgeschlossen werden.'
}
