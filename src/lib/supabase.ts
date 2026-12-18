import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://ytenaxbmpoccwaeacvjq.supabase.co'
const supabasePublishableKey = 'sb_publishable_lLdWZkxucobQk0n8EubiiQ_mGphiobF'

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
})