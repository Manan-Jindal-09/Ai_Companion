const { createClient } = require('@supabase/supabase-js');

const isSupabaseEnabled = () => process.env.DATA_PROVIDER === 'supabase';

const getSupabaseAdmin = () => {
  const url = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url) {
    throw new Error('SUPABASE_URL is required when DATA_PROVIDER=supabase');
  }

  if (!serviceRoleKey) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is required when DATA_PROVIDER=supabase');
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
};

module.exports = {
  isSupabaseEnabled,
  getSupabaseAdmin,
};
