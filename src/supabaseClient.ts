import { createClient } from '@supabase/supabase-js';

// Ambil URL dan Key ini dari menu "Project Settings -> API" di Supabase Anda
const supabaseUrl = 'https://esuujbngjqzptxbqjmqv.supabase.co';
const supabaseKey =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVzdXVqYm5nanF6cHR4YnFqbXF2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzIwNTQ0ODIsImV4cCI6MjA4NzYzMDQ4Mn0.nlbeZJ1mlRVxrLMdVrvwts2r1Pgbxg-fvMgq8XNfqW8'; // (Biarkan panjang seperti asli milik Anda)

export const supabase = createClient(supabaseUrl, supabaseKey);
