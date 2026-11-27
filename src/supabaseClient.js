import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://wqtcfnkmjqyahjqgjgjb.supabase.co';
const supabaseAnonKey = 'sb_publishable_CtBmE8J5URFqNTPxvWIYyw_QQwXcn40';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);