// FriGurl Configuration
// Update values in this file only when a key or endpoint changes.
// Do not expose secret keys in this file. Only public keys belong here.

const TOKEN_SERVER = "https://frigurl-token-server.vercel.app";
const SUPABASE_URL = "https://oypkdcmmhqdqhyssqykd.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im95cGtkY21taHFkcWh5c3NxeWtkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU5NDk5MzMsImV4cCI6MjExMTUyNTkzM30.5xs3JPCOburlrK7NjEKGDpk-HriCmIlnXh4qJZeZFuo";
const PAYSTACK_PUBLIC_KEY = "pk_live_daf92e4d9947cb9ef301c64f7497d68dbff99af2";

// Paystack verification is handled by your secure token server.
// The server must verify the reference with Paystack and return { ok: true }.
const PAYSTACK_VERIFY_URL = TOKEN_SERVER + "/api/verify-paystack";
