require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.SUPABASE_URL || "YOUR_SUPABASE_URL";
const supabaseKey = process.env.SUPABASE_ANON_KEY || "YOUR_SUPABASE_ANON_KEY";

let supabase = null;
try {
    supabase = createClient(supabaseUrl, supabaseKey);
} catch (err) {
    console.warn('⚠️  Supabase client could not be initialized:', err.message);
    console.warn('⚠️  Running in demo mode — routes using Supabase will not work.');
    console.warn('⚠️  Update .env with valid SUPABASE_URL and SUPABASE_ANON_KEY to enable full functionality.');
}

module.exports = supabase;
