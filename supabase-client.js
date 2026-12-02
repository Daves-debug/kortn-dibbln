// ========================================
// SUPABASE KONFIGURATION
// ========================================

const SUPABASE_URL = "https://idochnjnreebpqjidoco.supabase.co";

const SUPABASE_KEY = "sb_publishable_t7AVIP_WRQEecLDpaCWtaw_IE-yGMWS";

// ========================================
// SUPABASE CLIENT
// ========================================

let supabaseClient = null;

if (window.supabase) {

    supabaseClient = window.supabase.createClient(
        SUPABASE_URL,
        SUPABASE_KEY,
        {
            auth: {
                autoRefreshToken: true,
                persistSession: true,
                detectSessionInUrl: true
            }
        }
    );

    console.log("Supabase Client initialisiert.");

} else {

    console.warn("Supabase ist nicht verfügbar.");

}