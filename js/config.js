/* =========================================================
   Instagram — configuration
   ---------------------------------------------------------
   The prototype runs fully in "demo mode" with no backend.
   Add your Supabase project URL + anon key below and the
   create-post flow will upload images to Supabase Storage.

   NOTE: the anon key is public by design. Never put a
   service_role key in a static site. Protect data with RLS.
   ========================================================= */

window.APP_CONFIG = {
  supabaseUrl: 'https://wzknvwcngvqghabmelnn.supabase.co',
  supabaseAnonKey: 'sb_publishable_Bl-SrBPPGyIs5VOXfL1RXg_c3VyoJum', // public publishable key
  storageBucket: 'media',   // public bucket created by supabase/schema.sql
  demoMode: true            // flip to false once auth is wired
};

window.isSupabaseConfigured = function () {
  var cfg = window.APP_CONFIG || {};
  return Boolean(cfg.supabaseUrl && cfg.supabaseAnonKey);
};

var supabaseClientPromise = null;

/**
 * Lazily loads supabase-js from the CDN (no build step required)
 * and returns a singleton client.
 */
window.getSupabase = function () {
  if (!window.isSupabaseConfigured()) {
    return Promise.reject(new Error('Supabase is not configured yet.'));
  }
  if (supabaseClientPromise) return supabaseClientPromise;

  supabaseClientPromise = new Promise(function (resolve, reject) {
    function create() {
      try {
        if (!window.supabase || !window.supabase.createClient) {
          reject(new Error('supabase-js failed to load.'));
          return;
        }
        var client = window.supabase.createClient(
          window.APP_CONFIG.supabaseUrl,
          window.APP_CONFIG.supabaseAnonKey
        );
        resolve(client);
      } catch (err) {
        reject(err);
      }
    }

    if (window.supabase && window.supabase.createClient) {
      create();
      return;
    }

    var script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js';
    script.async = true;
    script.onload = create;
    script.onerror = function () {
      reject(new Error('Could not load supabase-js from the CDN.'));
    };
    document.head.appendChild(script);
  });

  return supabaseClientPromise;
};

/**
 * Ensures there is a Supabase session so storage policies that require
 * `authenticated` work in the demo. Enable "Allow anonymous sign-ins"
 * in Supabase → Authentication → Providers, or sign in a real user first.
 */
window.ensureSupabaseSession = function () {
  return window.getSupabase().then(function (client) {
    return client.auth.getSession().then(function (result) {
      if (result.data && result.data.session) return client;
      return client.auth.signInAnonymously().then(function (signIn) {
        if (signIn.error) throw signIn.error;
        return client;
      });
    });
  });
};

/**
 * Uploads a File to Supabase Storage and returns its public URL.
 * Falls back to a local data URL when Supabase is not configured.
 */
window.uploadPostImage = function (file) {
  if (!window.isSupabaseConfigured()) {
    return Promise.reject(new Error('Supabase is not configured.'));
  }

  return window.ensureSupabaseSession().then(function (client) {
    var bucket = window.APP_CONFIG.storageBucket || 'media';
    var ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
    var safeExt = /^(png|jpe?g|webp|gif|avif)$/.test(ext) ? ext : 'jpg';
    var path = 'posts/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + safeExt;

    return client.storage
      .from(bucket)
      .upload(path, file, {
        cacheControl: '3600',
        upsert: false,
        contentType: file.type || 'image/jpeg'
      })
      .then(function (result) {
        if (result.error) throw result.error;
        var publicUrl = client.storage.from(bucket).getPublicUrl(path);
        if (!publicUrl || !publicUrl.data || !publicUrl.data.publicUrl) {
          throw new Error('Could not resolve the public URL.');
        }
        return publicUrl.data.publicUrl;
      });
  });
};
