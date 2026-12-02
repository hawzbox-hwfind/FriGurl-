// FriGurl Configuration - FIXED: window. so paystack.js can see it
window.TOKEN_SERVER = "https://frigurl-token-server.vercel.app";
window.SUPABASE_URL = "https://oypkdcmmhqdqhyssqykd.supabase.co";
window.SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im95cGtkY21taHFkcWh5c3NxeWtkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU5NDk5MzMsImV4cCI6MjExMTUyNTkzM30.5xs3JPCOburlrK7NjEKGDpk-HriCmIlnXh4qJZeZFuo";
window.PAYSTACK_PUBLIC_KEY = "pk_live_daf92e4d9947cb9ef301c64f7497d68dbff99af2";
window.PAYSTACK_VERIFY_URL = window.TOKEN_SERVER + "/api/verify-paystack";

var TOKEN_SERVER = window.TOKEN_SERVER;
var SUPABASE_URL = window.SUPABASE_URL;
var SUPABASE_KEY = window.SUPABASE_KEY;
var PAYSTACK_PUBLIC_KEY = window.PAYSTACK_PUBLIC_KEY;
var PAYSTACK_VERIFY_URL = window.PAYSTACK_VERIFY_URL;

window.COINS_PER_MINUTE = 200;
