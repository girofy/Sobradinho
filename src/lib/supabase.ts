import { createClient } from '@supabase/supabase-js';

// Chave PÚBLICA (publishable): pode ficar no código. Quem protege os dados são as regras (RLS) do banco.
// NUNCA coloque aqui a chave "service_role" ou "secret".
const URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? 'https://ptykoajcxcdrezhfomwy.supabase.co';
const KEY = (import.meta.env.VITE_SUPABASE_KEY as string | undefined) ?? 'sb_publishable_TPfu2HGBXq5qfvx6_vyLRQ_JsnCH4XA';

export const supabase = createClient(URL, KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
});
