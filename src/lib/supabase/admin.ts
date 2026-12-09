import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Cliente con la clave de servicio (salta las políticas de seguridad). SOLO para la ruta de cron:
 * siempre se filtra a mano por el dueño del proyecto. Nunca importar desde código que atiende a usuarios.
 */
export const adminConfigured = () => !!process.env.SUPABASE_SERVICE_ROLE_KEY && !!process.env.CRON_SECRET;
export function supabaseAdmin(): SupabaseClient {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
}
