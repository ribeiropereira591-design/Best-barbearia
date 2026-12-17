import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://uefligrerdniynthodkz.supabase.co';

const supabaseKey = 'sb_publishable_Q42H05Eg4WPSjULBzpkKog_6wvYV8WN';

export const supabase = createClient(supabaseUrl, supabaseKey);
