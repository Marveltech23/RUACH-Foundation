/* ══════════════════════════════════════════════════════════════════════════
   RUACH Foundation — Shared Admin Panel Utilities (Supabase Auth + Storage)
   ══════════════════════════════════════════════════════════════════════════ */

function escHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function slugify(str) {
  return String(str || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

function fmtDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return isNaN(d) ? dateStr : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function fmtNaira(amount) {
  return '₦' + Number(amount || 0).toLocaleString('en-NG');
}

function showToast(message, type = 'success') {
  let el = document.getElementById('adminToast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'adminToast';
    el.className = 'toast';
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.className = 'toast show' + (type === 'error' ? ' error' : '');
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => {
    el.className = 'toast';
  }, 3400);
}

function renderAdminChrome(activeKey) {
  const links = [
    { key: 'dashboard', href: 'index.html', label: 'Dashboard' },
    { key: 'gallery', href: 'gallery.html', label: 'Gallery' },
    { key: 'blog', href: 'blog.html', label: 'Blog Posts' },
    { key: 'events', href: 'events.html', label: 'Events & Regs' },
    { key: 'donations', href: 'donations.html', label: 'Donations' },
    { key: 'inquiries', href: 'inquiries.html', label: 'Inquiries' }
  ];

  const sidebar = document.getElementById('adminSidebar');
  if (sidebar) {
    sidebar.innerHTML = `
      <a href="../index.html" class="admin-brand">
        <img src="../images/logoAsset 3.png" alt="RUACH Foundation">
        <div class="admin-brand-text">RUACH<span>Admin Portal</span></div>
      </a>
      <nav class="admin-nav">
        ${links.map(l => `<a href="${l.href}" class="${l.key === activeKey ? 'active' : ''}">${l.label}</a>`).join('')}
        <div class="admin-nav-divider"></div>
        <a href="../index.html" target="_blank">View Live Site ↗</a>
      </nav>
      <div class="admin-sidebar-footer">
        <div class="admin-user-email" id="adminUserEmail">Checking session…</div>
        <button type="button" class="btn btn-outline btn-sm" style="width:100%;color:var(--ivory);border-color:rgba(255,255,255,.25)" onclick="signOutAdmin()">Sign Out</button>
      </div>
    `;
  }

  const mobileBar = document.getElementById('adminMobileBar');
  if (mobileBar) {
    mobileBar.innerHTML = `
      <div style="font-family:var(--serif);font-size:1.1rem;font-weight:600;color:var(--gold-light)">RUACH Admin</div>
      <button type="button" class="admin-menu-btn" onclick="document.getElementById('adminSidebar').classList.toggle('open')">Menu</button>
    `;
  }
}

async function requireAdminAuth() {
  if (!window.isSupabaseConfigured || !window.isSupabaseConfigured()) {
    const main = document.querySelector('.admin-main');
    if (main && !document.getElementById('sbConfigWarn')) {
      const warn = document.createElement('div');
      warn.id = 'sbConfigWarn';
      warn.className = 'config-banner';
      warn.innerHTML = '<strong>Supabase not connected yet.</strong> Open <code>frontend/js/supabase-config.js</code> and paste your <code>SUPABASE_URL</code> and <code>SUPABASE_ANON_KEY</code>, then sign in at <a href="login.html" style="text-decoration:underline">Admin Login</a>.';
      main.prepend(warn);
    }
    const emailEl = document.getElementById('adminUserEmail');
    if (emailEl) emailEl.textContent = 'Not connected';
    return null;
  }

  const sb = window.getSupabaseClient();
  const { data: { session }, error } = await sb.auth.getSession();
  if (error || !session) {
    window.location.href = 'login.html';
    return null;
  }

  const emailEl = document.getElementById('adminUserEmail');
  if (emailEl) emailEl.textContent = session.user.email || 'Admin';
  return sb;
}

async function signOutAdmin() {
  const sb = window.getSupabaseClient ? window.getSupabaseClient() : null;
  if (sb) await sb.auth.signOut();
  window.location.href = 'login.html';
}

const MAX_UPLOAD_MB = 10;
const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;

function loadHeic2Any() {
  if (window.heic2any) return Promise.resolve(window.heic2any);
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js';
    s.onload = () => resolve(window.heic2any);
    s.onerror = () => reject(new Error('Could not load HEIC converter. Please convert the photo to JPG/PNG and try again.'));
    document.head.appendChild(s);
  });
}

function optimizeImageBlob(blob, maxDim = 2000, quality = 0.86) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width <= maxDim && height <= maxDim && blob.size <= 2.5 * 1024 * 1024) {
        resolve(blob);
        return;
      }
      if (width > height && width > maxDim) {
        height = Math.round((height * maxDim) / width);
        width = maxDim;
      } else if (height > maxDim) {
        width = Math.round((width * maxDim) / height);
        height = maxDim;
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob((out) => resolve(out || blob), 'image/jpeg', quality);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(blob);
    };
    img.src = url;
  });
}

async function prepareImageForUpload(file) {
  if (file.size > MAX_UPLOAD_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    throw new Error(`Image is ${mb} MB. Maximum allowed size is ${MAX_UPLOAD_MB} MB.`);
  }

  let uploadBlob = file;
  let fileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const isHeic = /\.(heic|heif)$/i.test(file.name) || /heic|heif/i.test(file.type || '');

  if (isHeic) {
    showToast('Converting iPhone HEIC image to JPG for browser compatibility…');
    const heic2any = await loadHeic2Any();
    const converted = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.88 });
    uploadBlob = Array.isArray(converted) ? converted[0] : converted;
    fileName = fileName.replace(/\.(heic|heif)$/i, '.jpg');
  }

  const isOptimizable = !/gif|svg/i.test(uploadBlob.type || '');
  if (isOptimizable && (uploadBlob.size > 2.5 * 1024 * 1024 || isHeic)) {
    const optimized = await optimizeImageBlob(uploadBlob);
    if (optimized && optimized.size > 0) {
      uploadBlob = optimized;
      if (!/\.(jpg|jpeg)$/i.test(fileName) && uploadBlob.type === 'image/jpeg') {
        fileName = fileName.replace(/\.[^.]+$/, '') + '.jpg';
      }
    }
  }

  return {
    blob: uploadBlob,
    fileName,
    contentType: uploadBlob.type || 'image/jpeg'
  };
}

/* Upload an image file (up to 10MB, auto-converts HEIC → JPG & optimizes large photos) */
async function uploadMediaFile(sb, file, folder = 'uploads') {
  if (!file) return null;
  const bucket = (window.RUACH_CONFIG && window.RUACH_CONFIG.STORAGE_BUCKET) || 'ruach-media';
  const prepared = await prepareImageForUpload(file);
  const filePath = `${folder}/${Date.now()}-${prepared.fileName}`;

  const { error: uploadErr } = await sb.storage
    .from(bucket)
    .upload(filePath, prepared.blob, {
      cacheControl: '3600',
      contentType: prepared.contentType,
      upsert: false
    });

  if (uploadErr) throw uploadErr;

  const { data } = sb.storage.from(bucket).getPublicUrl(filePath);
  return data.publicUrl;
}

/* Clear frontend localStorage caches after admin updates */
function bustFrontendCache(key) {
  try { localStorage.removeItem('ruach:sb:' + key); } catch (e) {}
}
