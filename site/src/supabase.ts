import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

if (!supabaseUrl || !publishableKey) {
  throw new Error('Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to initialize Supabase Auth.')
}

// Use the project’s browser-safe publishable key.
if (!publishableKey.startsWith('sb_publishable_')) {
  throw new Error('VITE_SUPABASE_PUBLISHABLE_KEY must be a Supabase publishable key.')
}

export const supabase = createClient(supabaseUrl, publishableKey, {
  auth: {
    // Keep sessions across reloads and refresh access tokens before they expire.
    persistSession: true,
    autoRefreshToken: true,
  },
})
