const fs = require('fs');
const path = require('path');
const axios = require('axios');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '../dreamwed_bot_db.json');

const SUPABASE_URL = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
const SUPABASE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY || '').trim();

const supabaseStatus = {
  configured: Boolean(SUPABASE_URL && SUPABASE_KEY),
  connected: false,
  lastGallerySync: null,
  lastError: null
};

function isSupabaseConfigured() {
  return Boolean(SUPABASE_URL && SUPABASE_KEY);
}

function getSupabaseHeaders(extra = {}) {
  return {
    'apikey': SUPABASE_KEY,
    'Authorization': `Bearer ${SUPABASE_KEY}`,
    'Content-Type': 'application/json',
    ...extra
  };
}

function getSupabaseStatus() {
  return { ...supabaseStatus };
}

async function syncToSupabase(table, record, method = 'POST', matchColumn = 'id', matchValue = null) {
  if (!isSupabaseConfigured()) return null;
  try {
    const url = method === 'POST' 
      ? `${SUPABASE_URL}/rest/v1/${table}`
      : `${SUPABASE_URL}/rest/v1/${table}?${matchColumn}=eq.${encodeURIComponent(matchValue)}`;
      
    const headers = getSupabaseHeaders({ 'Prefer': 'return=representation' });

    let res;
    if (method === 'POST') {
      res = await axios.post(url, record, { headers, timeout: 8000 });
    } else if (method === 'PATCH' || method === 'PUT') {
      res = await axios.patch(url, record, { headers, timeout: 8000 });
    } else if (method === 'DELETE') {
      res = await axios.delete(url, { headers, timeout: 8000 });
    }
    supabaseStatus.connected = true;
    supabaseStatus.lastError = null;
    console.log(`[SUPABASE SYNC] Successfully synced ${method} to ${table}`);
    return res ? res.data : null;
  } catch (err) {
    const msg = err.response ? JSON.stringify(err.response.data) : err.message;
    supabaseStatus.lastError = msg;
    console.warn(`[SUPABASE SYNC WARNING] Failed to sync ${method} to ${table}:`, msg);
    return null;
  }
}

async function upsertGalleryStateToSupabase(gallery) {
  if (!isSupabaseConfigured() || !gallery || !gallery.id) return false;
  try {
    const payload = {
      gallery_id: gallery.id,
      selected_photo_ids: Array.isArray(gallery.selectedPhotoIds) ? gallery.selectedPhotoIds : [],
      selections_detail: Array.isArray(gallery.selectionsDetail) ? gallery.selectionsDetail : [],
      viewers: Array.isArray(gallery.viewers) ? gallery.viewers : [],
      updated_at: new Date().toISOString()
    };
    const url = `${SUPABASE_URL}/rest/v1/gallery_selections?on_conflict=gallery_id`;
    const headers = getSupabaseHeaders({
      'Prefer': 'resolution=merge-duplicates,return=representation'
    });
    await axios.post(url, payload, { headers, timeout: 8000 });
    supabaseStatus.connected = true;
    supabaseStatus.lastGallerySync = payload.updated_at;
    supabaseStatus.lastError = null;
    console.log(`[SUPABASE SYNC] Saved gallery_selections for ${gallery.id} (${payload.selected_photo_ids.length} selected)`);
    return true;
  } catch (err) {
    const msg = err.response ? JSON.stringify(err.response.data) : err.message;
    supabaseStatus.lastError = msg;
    console.warn(`[SUPABASE SYNC WARNING] Failed to upsert gallery_selections for ${gallery.id}:`, msg);
    return false;
  }
}

async function upsertProposalToSupabase(proposal) {
  if (!isSupabaseConfigured() || !proposal || !proposal.id) return false;
  try {
    const payload = {
      id: String(proposal.id),
      client_name: String(proposal.clientName || ''),
      data: proposal,
      updated_at: new Date().toISOString()
    };
    const url = `${SUPABASE_URL}/rest/v1/vip_proposals?on_conflict=id`;
    const headers = getSupabaseHeaders({
      'Prefer': 'resolution=merge-duplicates,return=representation'
    });
    await axios.post(url, payload, { headers, timeout: 15000 });
    supabaseStatus.connected = true;
    supabaseStatus.lastError = null;
    console.log(`[SUPABASE SYNC] Saved vip_proposal ${payload.id} (${payload.client_name})`);
    return true;
  } catch (err) {
    const msg = err.response ? JSON.stringify(err.response.data) : err.message;
    supabaseStatus.lastError = msg;
    console.warn(`[SUPABASE SYNC WARNING] Failed to upsert vip_proposal ${proposal.id}:`, msg);
    return false;
  }
}

async function fetchProposalFromSupabase(id) {
  if (!isSupabaseConfigured() || !id) return null;
  try {
    const url = `${SUPABASE_URL}/rest/v1/vip_proposals?id=eq.${encodeURIComponent(String(id))}&select=*`;
    const res = await axios.get(url, { headers: getSupabaseHeaders(), timeout: 8000 });
    if (res && Array.isArray(res.data) && res.data[0] && res.data[0].data) {
      const prop = res.data[0].data;
      data.vip_proposals = data.vip_proposals || [];
      const idx = data.vip_proposals.findIndex(p => p.id === prop.id);
      if (idx > -1) data.vip_proposals[idx] = prop;
      else data.vip_proposals.unshift(prop);
      saveToDisk();
      return prop;
    }
  } catch (err) {
    const msg = err.response ? JSON.stringify(err.response.data) : err.message;
    console.warn(`[SUPABASE SYNC WARNING] Failed to fetch vip_proposal ${id}:`, msg);
  }
  return null;
}

async function deleteProposalFromSupabase(id) {
  if (!isSupabaseConfigured() || !id) return false;
  try {
    const url = `${SUPABASE_URL}/rest/v1/vip_proposals?id=eq.${encodeURIComponent(String(id))}`;
    await axios.delete(url, { headers: getSupabaseHeaders(), timeout: 8000 });
    return true;
  } catch (err) {
    const msg = err.response ? JSON.stringify(err.response.data) : err.message;
    console.warn(`[SUPABASE SYNC WARNING] Failed to delete vip_proposal ${id}:`, msg);
    return false;
  }
}

async function restoreProposalsFromSupabase() {
  if (!isSupabaseConfigured()) return;
  try {
    const res = await axios.get(`${SUPABASE_URL}/rest/v1/vip_proposals?select=*&order=updated_at.desc`, {
      headers: getSupabaseHeaders(),
      timeout: 12000
    });
    if (res && Array.isArray(res.data)) {
      data.vip_proposals = res.data.map(row => row.data).filter(Boolean);
      console.log(`[SUPABASE SYNC] Restored ${data.vip_proposals.length} vip_proposals from Supabase.`);
    }
  } catch (err) {
    const msg = err.response ? JSON.stringify(err.response.data) : err.message;
    console.warn('[SUPABASE SYNC WARNING] Failed to restore vip_proposals from Supabase:', msg);
  }
}

async function restoreGallerySelectionsFromSupabase() {
  if (!isSupabaseConfigured()) {
    console.warn('[SUPABASE SYNC] SUPABASE_URL / SUPABASE_KEY not set — gallery selections will only persist to local disk.');
    return;
  }
  try {
    const res = await axios.get(`${SUPABASE_URL}/rest/v1/gallery_selections?select=*`, {
      headers: getSupabaseHeaders(),
      timeout: 8000
    });
    if (res && Array.isArray(res.data)) {
      let restored = 0;
      for (const row of res.data) {
        const g = (data.galleries || []).find(item => item.id === row.gallery_id);
        if (g) {
          if (Array.isArray(row.selected_photo_ids)) g.selectedPhotoIds = row.selected_photo_ids;
          if (Array.isArray(row.selections_detail)) g.selectionsDetail = row.selections_detail;
          if (Array.isArray(row.viewers)) g.viewers = row.viewers;
          if (row.updated_at) g.updated_at = row.updated_at;
          restored++;
        }
      }
      supabaseStatus.connected = true;
      supabaseStatus.lastGallerySync = new Date().toISOString();
      supabaseStatus.lastError = null;
      console.log(`[SUPABASE SYNC] Restored gallery_selections for ${restored} gallery(ies).`);
    }
  } catch (err) {
    const msg = err.response ? JSON.stringify(err.response.data) : err.message;
    supabaseStatus.connected = false;
    supabaseStatus.lastError = msg;
    console.warn('[SUPABASE SYNC WARNING] Failed to restore gallery_selections from Supabase:', msg);
  }
}

let data = {
  customers: [],
  messages: [],
  reminders: [],
  bookings: [],
  projects: [],
  project_chats: [],
  activity_logs: [],
  staff_users: [],
  galleries: []
};

function getDbDate(dateObj = new Date()) {
  return dateObj.toISOString().replace('T', ' ').substring(0, 19);
}

function saveToDisk() {
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.error('❌ Failed to save database to disk:', err.message);
  }
}

function seedMockData() {
  console.log('[DB SEED] Seeding default bookings and projects...');
  
  const mockBookings = [
    {
      customer_name: "Akash s",
      customer_phone: "8138060591",
      customer_email: "akash@gmail.com",
      customer_address: "Kerala",
      coverage_type: "single",
      coverage_side: "groom",
      event_date: "2026-08-30",
      event_venue: "Kochi, Kerala",
      package_name: "Bride or Groom Engagement",
      package_price: 28999,
      total_price: 28999,
      advance_paid: 5000,
      status: "confirmed",
      bride_password: null,
      groom_password: "groom_akash"
    }
  ];

  data.bookings = data.bookings || [];
  data.projects = data.projects || [];
  
  mockBookings.forEach((b, index) => {
    const id = index + 1;
    const invoiceNo = `DW-2026-${String(id).padStart(3, '0')}`;
    const newBooking = {
      id,
      customer_name: b.customer_name,
      customer_phone: b.customer_phone,
      customer_email: b.customer_email,
      customer_address: b.customer_address,
      customer_name_2: "",
      customer_phone_2: "",
      customer_email_2: "",
      customer_address_2: "",
      coverage_type: b.coverage_type,
      coverage_side: b.coverage_side,
      event_date: b.event_date,
      event_venue: b.event_venue,
      package_name: b.package_name,
      package_price: b.package_price,
      add_ons: [],
      total_price: b.total_price,
      advance_paid: b.advance_paid,
      balance_amount: b.total_price - b.advance_paid,
      invoice_number: invoiceNo,
      invoice_date: getDbDate().split(' ')[0],
      status: b.status,
      payment_milestones: [
        { label: `Advance - Wedding Photography (${b.package_name})`, amount: b.advance_paid, date: getDbDate().split(' ')[0], status: 'Paid' },
        { label: 'Second Payment (Event Day)', amount: 0, date: b.event_date, status: 'Pending' },
        { label: 'Final Payment (Before Delivery)', amount: b.total_price - b.advance_paid, date: '', status: 'Pending' }
      ],
      bride_password: b.bride_password,
      groom_password: b.groom_password,
      bride_selections: [],
      groom_selections: [],
      selection_locked: false,
      drive_link: "https://drive.google.com/drive/folders/1A2B3C4D5E6F7G8H9I0J",
      travel_charges: "Excluded",
      stay_charges: "Excluded",
      coverage_scope: b.coverage_type,
      pincode: "",
      created_at: getDbDate(),
      updated_at: getDbDate()
    };
    data.bookings.push(newBooking);

    if (newBooking.status === "confirmed") {
      const projId = data.projects.length + 1;
      const defaultPhotos = [
        { id: 1, url: "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&q=80&w=600", favorited: false, categories: [], comment: "" },
        { id: 2, url: "https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&q=80&w=600", favorited: false, categories: [], comment: "" },
        { id: 3, url: "https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&q=80&w=600", favorited: false, categories: [], comment: "" },
        { id: 4, url: "https://images.unsplash.com/photo-1606800052052-a08af7148866?auto=format&fit=crop&q=80&w=600", favorited: false, categories: [], comment: "" },
        { id: 5, url: "https://images.unsplash.com/photo-1532712938310-34cb3982ef74?auto=format&fit=crop&q=80&w=600", favorited: false, categories: [], comment: "" },
        { id: 6, url: "https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?auto=format&fit=crop&q=80&w=600", favorited: false, categories: [], comment: "" },
        { id: 7, url: "https://images.unsplash.com/photo-1507504038482-76210f52b6d1?auto=format&fit=crop&q=80&w=600", favorited: false, categories: [], comment: "" },
        { id: 8, url: "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&q=80&w=600", favorited: false, categories: [], comment: "" }
      ];

      const newProject = {
        id: projId,
        booking_id: newBooking.id,
        couple_name: newBooking.customer_name,
        wedding_date: newBooking.event_date,
        current_step: 1, 
        timeline_steps: [
          { name: "Photos Uploaded", completed: true, updated_at: getDbDate() },
          { name: "Client Selected Photos", completed: false, updated_at: null },
          { name: "Video Editing Completed", completed: false, updated_at: null },
          { name: "Album Design Pending Approval", completed: false, updated_at: null },
          { name: "Final Delivery Completed", completed: false, updated_at: null }
        ],
        package_details: {
          photography: "Traditional + Candid (4-Camera coverage)",
          video: "Cinematic Pre-Wedding Video + Teaser Reel + Highlight Film",
          album: "One 80-Page Premium Couture Leather Layflat Album",
          edited_photos: "120 color-corrected high-res photos included",
          delivery_items: "Premium Signature bag, custom photo calendar & USB drive"
        },
        gallery_images: defaultPhotos,
        deliveries: {
          video_teaser_url: "https://www.youtube.com/embed/S9-SrdnKsMs",
          video_status: "pending", 
          album_pdf_url: "https://dreamwedstories.co.in/draft-album.pdf",
          album_status: "pending",
          final_download_url: ""
        },
        created_at: getDbDate(),
        updated_at: getDbDate()
      };
      data.projects.push(newProject);
    }
  });

  if (!data.staff_users || data.staff_users.length === 0) {
    data.staff_users = [
      {
        id: 1,
        username: "designer",
        password: "designer",
        role: "designer",
        display_name: "Lead Album Designer",
        assigned_projects: [1],
        created_at: getDbDate()
      },
      {
        id: 2,
        username: "editor",
        password: "editor",
        role: "editor",
        display_name: "Lead Video Editor",
        assigned_projects: [1],
        created_at: getDbDate()
      }
    ];
  }
}

async function initDB() {
  if (fs.existsSync(DB_PATH)) {
    try {
      let fileContent = fs.readFileSync(DB_PATH, 'utf8');
      if (fileContent.trim()) {
        // Strip BOM if present
        if (fileContent.charCodeAt(0) === 0xFEFF) {
          fileContent = fileContent.slice(1);
        }
        data = JSON.parse(fileContent);
      }
    } catch (e) {
      console.error('⚠️ Error loading database JSON:', e.message);
    }
  }
  
  data.customers = data.customers || [];
  data.messages = data.messages || [];
  data.reminders = data.reminders || [];
  data.bookings = data.bookings || [];
  data.projects = data.projects || [];
  data.project_chats = data.project_chats || [];
  data.activity_logs = data.activity_logs || [];
  data.staff_users = data.staff_users || [];
  data.office_budgets = data.office_budgets || [];
  data.office_invoices = data.office_invoices || [];
  data.galleries = data.galleries || [];
  data.vip_proposals = data.vip_proposals || [];
  data.office_settings = data.office_settings || {
    ratesVersion: 2,
    photoCharge: 12000,
    videoCharge: 12000,
    stdPhotoCharge: 6000,
    stdVideoCharge: 6000,
    stdPerPhotoCharge: 100,
    albumCoverCharge: 2000,
    albumLeafCharge: 75,
    albumDesigningCharge: 300,
    videoEditingCharge: 4000,
    pendriveCharge: 1000,
    frame12x18Charge: 290,
    reelCharge: 500
  };

  // Async load initial states from Supabase if configured
  if (isSupabaseConfigured()) {
    try {
      const headers = getSupabaseHeaders();

      console.log('[SUPABASE SYNC] Restoring database states from Supabase...');
      const [bookingsRes, projectsRes, profilesRes] = await Promise.all([
        axios.get(`${SUPABASE_URL}/rest/v1/bookings`, { headers, timeout: 8000 }).catch(() => null),
        axios.get(`${SUPABASE_URL}/rest/v1/projects`, { headers, timeout: 8000 }).catch(() => null),
        axios.get(`${SUPABASE_URL}/rest/v1/profiles`, { headers, timeout: 8000 }).catch(() => null)
      ]);

      if (bookingsRes && Array.isArray(bookingsRes.data) && bookingsRes.data.length > 0) {
        data.bookings = bookingsRes.data;
        console.log(`[SUPABASE SYNC] Restored ${data.bookings.length} bookings from Supabase.`);
      } else {
        console.log(`[SUPABASE SYNC] Keeping local bookings (count: ${data.bookings.length}).`);
      }

      if (projectsRes && Array.isArray(projectsRes.data) && projectsRes.data.length > 0) {
        data.projects = projectsRes.data;
        console.log(`[SUPABASE SYNC] Restored ${data.projects.length} projects from Supabase.`);
      } else {
        console.log(`[SUPABASE SYNC] Keeping local projects (count: ${data.projects.length}).`);
      }

      if (profilesRes && Array.isArray(profilesRes.data) && profilesRes.data.length > 0) {
        data.customers = profilesRes.data;
        console.log(`[SUPABASE SYNC] Restored ${data.customers.length} profiles from Supabase.`);
      } else {
        console.log(`[SUPABASE SYNC] Keeping local profiles (count: ${data.customers.length}).`);
      }
    } catch (err) {
      console.warn('[SUPABASE SYNC WARNING] Failed to load data from Supabase, using local JSON cache:', err.message);
    }
  }

  await restoreGallerySelectionsFromSupabase();
  await restoreProposalsFromSupabase();
  // Seed mock data only if the database is completely empty on startup
  if (data.bookings.length === 0 && data.projects.length === 0) {
    console.log('[DB INITIALIZE] Database empty on startup. Seeding default mock data...');
    seedMockData();
    // Sync seeded data to Supabase
    for (const b of data.bookings) {
      syncToSupabase('bookings', b, 'POST').catch(() => null);
    }
    for (const p of data.projects) {
      syncToSupabase('projects', p, 'POST').catch(() => null);
    }
  }

  saveToDisk();
  console.log('✅ Pure JavaScript database initialized successfully');
}

// Mock better-sqlite3 API for server.js
const mockDB = {
  prepare(sql) {
    const normalizedSql = sql.replace(/\s+/g, ' ').trim();
    
    return {
      run(...args) {
        // Handle: UPDATE customers SET status = ? WHERE customer_number = ?
        if (normalizedSql.includes('UPDATE customers SET status = ? WHERE customer_number = ?')) {
          const status = args[0];
          const rawNum = args[1];
          const fullNumber = rawNum.includes('whatsapp') ? rawNum : `whatsapp:+${rawNum.replace(/\D/g, '')}`;
          const customer = data.customers.find(c => c.customer_number === fullNumber);
          if (customer) {
            customer.status = status;
            customer.updated_at = getDbDate();
            saveToDisk();
            syncToSupabase('profiles', customer, 'PATCH', 'customer_number', fullNumber);
          }
          return { changes: 1 };
        }
        return { changes: 0 };
      },
      
      get(...args) {
        // Handle: SELECT * FROM customers WHERE customer_number = ?
        if (normalizedSql.includes('FROM customers WHERE customer_number = ?')) {
          const rawNum = args[0];
          const fullNumber = rawNum.includes('whatsapp') ? rawNum : `whatsapp:+${rawNum.replace(/\D/g, '')}`;
          return data.customers.find(c => c.customer_number === fullNumber) || null;
        }
        return null;
      },
      
      all(...args) {
        // Handle: Dashboard stats and list
        if (normalizedSql.includes('message_count')) {
          return data.customers.map(c => {
            const msgs = data.messages.filter(m => m.customer_number === c.customer_number);
            const lastMsgObj = msgs[msgs.length - 1];
            return {
              ...c,
              last_message: lastMsgObj ? lastMsgObj.message : null,
              message_count: msgs.length
            };
          }).sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));
        }
        
        // Handle: SELECT * FROM messages WHERE customer_number = ? ORDER BY created_at ASC
        if (normalizedSql.includes('FROM messages WHERE customer_number = ?')) {
          const rawNum = args[0];
          const fullNumber = rawNum.includes('whatsapp') ? rawNum : `whatsapp:+${rawNum.replace(/\D/g, '')}`;
          return data.messages
            .filter(m => m.customer_number === fullNumber)
            .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
        }
        
        return [];
      }
    };
  }
};

function getDB() {
  return mockDB;
}

function saveMessage(customerNumber, role, message) {
  data.messages.push({
    id: data.messages.length + 1,
    customer_number: customerNumber,
    role: role,
    message: message,
    created_at: getDbDate()
  });
  
  let customer = data.customers.find(c => c.customer_number === customerNumber);
  if (customer) {
    customer.updated_at = getDbDate();
  }
  saveToDisk();
}

function getOrCreateCustomer(customerNumber) {
  let customer = data.customers.find(c => c.customer_number === customerNumber);
  if (!customer) {
    customer = {
      id: data.customers.length + 1,
      customer_number: customerNumber,
      name: null,
      wedding_date: null,
      venue: null,
      package_interested: null,
      status: 'new',
      availability_checked: 0,
      owner_confirmed: null,
      created_at: getDbDate(),
      updated_at: getDbDate()
    };
    data.customers.push(customer);
    saveToDisk();
    syncToSupabase('profiles', customer, 'POST');
  }
  return customer;
}

function updateCustomer(customerNumber, fields) {
  let customer = data.customers.find(c => c.customer_number === customerNumber);
  if (customer) {
    Object.assign(customer, fields);
    customer.updated_at = getDbDate();
    saveToDisk();
    syncToSupabase('profiles', customer, 'PATCH', 'customer_number', customerNumber);
  }
}

function getChatHistory(customerNumber, limit = 20) {
  return data.messages
    .filter(m => m.customer_number === customerNumber)
    .slice(-limit)
    .map(m => ({ role: m.role, message: m.message }));
}

function scheduleReminder(customerNumber, type, delayMinutes) {
  const scheduledAt = getDbDate(new Date(Date.now() + delayMinutes * 60 * 1000));
  // Remove existing unsent reminder of same type for this customer
  data.reminders = data.reminders.filter(
    r => !(r.customer_number === customerNumber && r.reminder_type === type && r.sent === 0)
  );
  data.reminders.push({
    id: data.reminders.length + 1,
    customer_number: customerNumber,
    reminder_type: type,
    scheduled_at: scheduledAt,
    sent: 0,
    created_at: getDbDate()
  });
  saveToDisk();
}

function getPendingReminders() {
  const now = getDbDate();
  return data.reminders.filter(r => r.sent === 0 && r.scheduled_at <= now);
}

function markReminderSent(id) {
  let reminder = data.reminders.find(r => r.id === Number(id));
  if (reminder) {
    reminder.sent = 1;
    saveToDisk();
  }
}

function getBookings() {
  return (data.bookings || []).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
}

function getBooking(id) {
  return (data.bookings || []).find(b => b.id === Number(id)) || null;
}

function saveBooking(booking) {
  data.bookings = data.bookings || [];
  const id = data.bookings.length > 0 ? Math.max(...data.bookings.map(b => b.id)) + 1 : 1;
  
  const invoiceNo = booking.invoice_number || `DW-${new Date().getFullYear()}-${String(id).padStart(3, '0')}`;
  
  const newBooking = {
    id,
    customer_name: booking.customer_name || 'Anonymous Client',
    customer_phone: booking.customer_phone || '',
    customer_email: booking.customer_email || '',
    customer_address: booking.customer_address || '',
    customer_name_2: booking.customer_name_2 || '',
    customer_phone_2: booking.customer_phone_2 || '',
    customer_email_2: booking.customer_email_2 || '',
    customer_address_2: booking.customer_address_2 || '',
    coverage_type: booking.coverage_type || 'single',
    coverage_side: booking.coverage_side || '',
    event_date: booking.event_date || '',
    event_venue: booking.event_venue || '',
    package_name: booking.package_name || 'Custom Package',
    package_price: Number(booking.package_price) || 0,
    add_ons: booking.add_ons || [],
    total_price: Number(booking.total_price) || Number(booking.package_price) || 0,
    advance_paid: Number(booking.advance_paid) || 0,
    balance_amount: (Number(booking.total_price) || 0) - (Number(booking.advance_paid) || 0),
    invoice_number: invoiceNo,
    invoice_date: booking.invoice_date || getDbDate().split(' ')[0],
    status: booking.status || 'pending',
    payment_milestones: booking.payment_milestones || [
      { label: `Advance - Wedding Photography (${booking.package_name || 'Custom Package'})`, amount: Number(booking.advance_paid) || 0, date: booking.invoice_date || getDbDate().split(' ')[0], status: 'Paid' },
      { label: 'Second Payment (Event Day)', amount: 0, date: booking.event_date || '', status: 'Pending' },
      { label: 'Final Payment (Before Delivery)', amount: (Number(booking.total_price) || 0) - (Number(booking.advance_paid) || 0), date: '', status: 'Pending' }
    ],
    bride_password: (booking.coverage_type === 'both' || booking.coverage_scope === 'both')
      ? (booking.bride_password || `bride${String(Math.floor(Math.random() * 900) + 100)}`)
      : null,
    groom_password: booking.groom_password || `groom${String(Math.floor(Math.random() * 900) + 100)}`,
    bride_selections: booking.bride_selections || [],
    groom_selections: booking.groom_selections || [],
    selection_locked: booking.selection_locked !== undefined ? booking.selection_locked : false,
    drive_link: booking.drive_link || "https://drive.google.com/drive/folders/1A2B3C4D5E6F7G8H9I0J",
    travel_charges: booking.travel_charges || "Excluded",
    stay_charges: booking.stay_charges || "Excluded",
    coverage_scope: booking.coverage_scope || booking.coverage_type || "both",
    pincode: booking.pincode || "",
    created_at: getDbDate(),
    updated_at: getDbDate()
  };
  
  data.bookings.push(newBooking);
  saveToDisk();
  syncToSupabase('bookings', newBooking, 'POST');
  return newBooking;
}

function updateBooking(id, fields) {
  data.bookings = data.bookings || [];
  const booking = data.bookings.find(b => b.id === Number(id));
  if (booking) {
    Object.assign(booking, fields);
    // recalculate balance just in case
    if (fields.total_price !== undefined || fields.advance_paid !== undefined) {
      booking.balance_amount = (Number(booking.total_price) || 0) - (Number(booking.advance_paid) || 0);
    }
    booking.updated_at = getDbDate();
    saveToDisk();
    syncToSupabase('bookings', booking, 'PATCH', 'id', id);
    return booking;
  }
  return null;
}

function confirmBooking(id) {
  const booking = updateBooking(id, { status: 'confirmed' });
  if (booking) {
    createProjectFromBooking(booking);
  }
  return booking;
}

function deleteBooking(id) {
  data.bookings = data.bookings || [];
  const before = data.bookings.length;
  data.bookings = data.bookings.filter(b => b.id !== Number(id));
  if (data.bookings.length < before) {
    saveToDisk();
    syncToSupabase('bookings', null, 'DELETE', 'id', id);
    return true;
  }
  return false;
}

function getBookingByPhone(phone) {
  data.bookings = data.bookings || [];
  const normalizedInput = phone.replace(/\D/g, '');
  if (!normalizedInput) return null;
  
  return data.bookings.find(b => {
    const normalizedBookingPhone = (b.customer_phone || '').replace(/\D/g, '');
    const normalizedBookingPhone2 = (b.customer_phone_2 || '').replace(/\D/g, '');
    return normalizedBookingPhone === normalizedInput || 
           normalizedBookingPhone.endsWith(normalizedInput) || 
           normalizedInput.endsWith(normalizedBookingPhone) ||
           (normalizedBookingPhone2 && (
             normalizedBookingPhone2 === normalizedInput ||
             normalizedBookingPhone2.endsWith(normalizedInput) ||
             normalizedInput.endsWith(normalizedBookingPhone2)
           ));
  }) || null;
}

function getProjects() {
  data.projects = data.projects || [];
  return data.projects;
}

function getProject(id) {
  data.projects = data.projects || [];
  return data.projects.find(p => p.id === Number(id) || p.booking_id === Number(id)) || null;
}

function logActivity(projectId, user, action) {
  data.activity_logs = data.activity_logs || [];
  const id = data.activity_logs.length > 0 ? Math.max(...data.activity_logs.map(l => l.id)) + 1 : 1;
  data.activity_logs.push({
    id,
    project_id: Number(projectId),
    user,
    action,
    timestamp: getDbDate()
  });
  saveToDisk();
}

function getProjectLogs(projectId) {
  data.activity_logs = data.activity_logs || [];
  return data.activity_logs.filter(l => l.project_id === Number(projectId));
}

function createProjectFromBooking(booking) {
  data.projects = data.projects || [];
  
  let project = data.projects.find(p => p.booking_id === booking.id);
  if (project) return project;
  
  const id = data.projects.length > 0 ? Math.max(...data.projects.map(p => p.id)) + 1 : 1;
  
  const defaultPhotos = [
    { id: 1, url: "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&q=80&w=600", favorited: false, categories: [], comment: "" },
    { id: 2, url: "https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&q=80&w=600", favorited: false, categories: [], comment: "" },
    { id: 3, url: "https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&q=80&w=600", favorited: false, categories: [], comment: "" },
    { id: 4, url: "https://images.unsplash.com/photo-1606800052052-a08af7148866?auto=format&fit=crop&q=80&w=600", favorited: false, categories: [], comment: "" },
    { id: 5, url: "https://images.unsplash.com/photo-1532712938310-34cb3982ef74?auto=format&fit=crop&q=80&w=600", favorited: false, categories: [], comment: "" },
    { id: 6, url: "https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?auto=format&fit=crop&q=80&w=600", favorited: false, categories: [], comment: "" },
    { id: 7, url: "https://images.unsplash.com/photo-1507504038482-76210f52b6d1?auto=format&fit=crop&q=80&w=600", favorited: false, categories: [], comment: "" },
    { id: 8, url: "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&q=80&w=600", favorited: false, categories: [], comment: "" }
  ];
  
  project = {
    id,
    booking_id: booking.id,
    couple_name: booking.customer_name,
    wedding_date: booking.event_date,
    current_step: 1, 
    timeline_steps: [
      { name: "Photos Uploaded", completed: true, updated_at: getDbDate() },
      { name: "Client Selected Photos", completed: false, updated_at: null },
      { name: "Video Editing Completed", completed: false, updated_at: null },
      { name: "Album Design Pending Approval", completed: false, updated_at: null },
      { name: "Final Delivery Completed", completed: false, updated_at: null }
    ],
    package_details: {
      photography: "Traditional + Candid (4-Camera coverage)",
      video: "Cinematic Pre-Wedding Video + Teaser Reel + Highlight Film",
      album: "One 80-Page Premium Couture Leather Layflat Album",
      edited_photos: "120 color-corrected high-res photos included",
      delivery_items: "Premium Signature bag, custom photo calendar & USB drive"
    },
    gallery_images: defaultPhotos,
    deliveries: {
      video_teaser_url: "https://www.youtube.com/embed/S9-SrdnKsMs",
      video_status: "pending", 
      album_pdf_url: "https://dreamwedstories.co.in/draft-album.pdf",
      album_status: "pending",
      final_download_url: ""
    },
    created_at: getDbDate(),
    updated_at: getDbDate()
  };
  
  data.projects.push(project);
  logActivity(id, "System", "Project Workspace created and pre-filled with photo gallery");
  saveToDisk();
  syncToSupabase('projects', project, 'POST');
  return project;
}

function getProjectByPhone(phone) {
  data.projects = data.projects || [];
  const booking = getBookingByPhone(phone);
  if (booking) {
    let project = data.projects.find(p => p.booking_id === booking.id);
    if (!project) {
      project = createProjectFromBooking(booking);
    }
    return { project, booking };
  }
  return null;
}

function updateProject(id, fields) {
  data.projects = data.projects || [];
  const project = data.projects.find(p => p.id === Number(id));
  if (project) {
    Object.assign(project, fields);
    project.updated_at = getDbDate();
    saveToDisk();
    syncToSupabase('projects', project, 'PATCH', 'id', id);
    return project;
  }
  return null;
}

function saveProjectMessage(projectId, channel, sender, text) {
  data.project_chats = data.project_chats || [];
  let chat = data.project_chats.find(c => c.project_id === Number(projectId) && c.channel === channel);
  if (!chat) {
    chat = {
      id: data.project_chats.length + 1,
      project_id: Number(projectId),
      channel,
      messages: []
    };
    data.project_chats.push(chat);
  }
  const newMsg = {
    id: chat.messages.length + 1,
    sender,
    text,
    timestamp: getDbDate()
  };
  chat.messages.push(newMsg);
  
  // Log message in activity
  const senderName = sender === "client" ? "Client" : sender.charAt(0).toUpperCase() + sender.slice(1);
  logActivity(projectId, senderName, `Sent message in channel ${channel.replace('client-', '')}`);
  
  saveToDisk();
  return chat.messages;
}

function getProjectChats(projectId, channel) {
  data.project_chats = data.project_chats || [];
  const chat = data.project_chats.find(c => c.project_id === Number(projectId) && c.channel === channel);
  return chat ? chat.messages : [];
}

// ==================== STAFF USER MANAGEMENT ====================

function getStaffUsers() {
  data.staff_users = data.staff_users || [];
  return data.staff_users;
}

function getStaffUser(username) {
  data.staff_users = data.staff_users || [];
  return data.staff_users.find(u => u.username.toLowerCase() === username.toLowerCase()) || null;
}

function createStaffUser(userData) {
  data.staff_users = data.staff_users || [];
  const id = data.staff_users.length > 0 ? Math.max(...data.staff_users.map(u => u.id)) + 1 : 1;
  const user = {
    id,
    username: userData.username.trim(),
    password: userData.password.trim(),
    role: userData.role || 'editor', // 'editor' or 'designer'
    display_name: userData.display_name || userData.username,
    assigned_projects: userData.assigned_projects || [], // array of project IDs
    created_at: getDbDate()
  };
  data.staff_users.push(user);
  saveToDisk();
  return user;
}

function updateStaffUser(id, fields) {
  data.staff_users = data.staff_users || [];
  const user = data.staff_users.find(u => u.id === Number(id));
  if (user) {
    Object.assign(user, fields);
    saveToDisk();
    return user;
  }
  return null;
}

function deleteStaffUser(id) {
  data.staff_users = data.staff_users || [];
  const before = data.staff_users.length;
  data.staff_users = data.staff_users.filter(u => u.id !== Number(id));
  if (data.staff_users.length < before) {
    saveToDisk();
    return true;
  }
  return false;
}

function authenticateStaff(username, password) {
  const user = getStaffUser(username);
  if (user && user.password === password) {
    return user;
  }
  return null;
}

function deleteProject(id) {
  data.projects = data.projects || [];
  const before = data.projects.length;
  data.projects = data.projects.filter(p => p.id !== Number(id));
  if (data.projects.length < before) {
    saveToDisk();
    return true;
  }
  return false;
}

function deleteAllBookings() {
  data.bookings = [];
  saveToDisk();
  return true;
}

function deleteAllProjects() {
  data.projects = [];
  saveToDisk();
  return true;
}


function getProjectAllChats(projectId) {
  data.project_chats = data.project_chats || [];
  return data.project_chats
    .filter(c => c.project_id === Number(projectId))
    .map(c => ({ channel: c.channel, messages: c.messages }));
}

function getOfficeBudgets() {
  data.office_budgets = data.office_budgets || [];
  return data.office_budgets;
}

function saveOfficeBudget(budget) {
  data.office_budgets = data.office_budgets || [];
  const idx = data.office_budgets.findIndex(b => b.id === budget.id);
  if (idx > -1) {
    data.office_budgets[idx] = budget;
  } else {
    data.office_budgets.push(budget);
  }
  saveToDisk();
  return budget;
}

function deleteOfficeBudget(id) {
  data.office_budgets = data.office_budgets || [];
  data.office_budgets = data.office_budgets.filter(b => b.id !== id);
  saveToDisk();
}

function getOfficeInvoices() {
  data.office_invoices = data.office_invoices || [];
  return data.office_invoices;
}

function saveOfficeInvoice(invoice) {
  data.office_invoices = data.office_invoices || [];
  if (!invoice.id) {
    invoice.id = invoice.invoiceNo || `inv_${Date.now()}`;
  }
  const idx = data.office_invoices.findIndex(i => i.invoiceNo === invoice.invoiceNo || i.id === invoice.id);
  if (idx > -1) {
    data.office_invoices[idx] = invoice;
  } else {
    data.office_invoices.push(invoice);
  }
  saveToDisk();
  return invoice;
}

function deleteOfficeInvoice(id) {
  data.office_invoices = data.office_invoices || [];
  data.office_invoices = data.office_invoices.filter(i => i.invoiceNo !== id && i.id !== id);
  saveToDisk();
}

function getOfficeSettings() {
  data.office_settings = data.office_settings || {
    ratesVersion: 2,
    photoCharge: 12000,
    videoCharge: 12000,
    stdPhotoCharge: 6000,
    stdVideoCharge: 6000,
    stdPerPhotoCharge: 100,
    albumCoverCharge: 2000,
    albumLeafCharge: 75,
    albumDesigningCharge: 300,
    videoEditingCharge: 4000,
    pendriveCharge: 1000,
    frame12x18Charge: 290,
    reelCharge: 500
  };
  return data.office_settings;
}

function saveOfficeSettings(settings) {
  data.office_settings = settings;
  saveToDisk();
  return settings;
}

function getGalleries() {
  return data.galleries || [];
}

function getGallery(id) {
  if (!id) return null;
  data.galleries = data.galleries || [];
  const cleanId = String(id).trim().toLowerCase();
  const cleanDigits = cleanId.replace(/\D/g, "");

  return data.galleries.find(g => {
    const gId = String(g.id || "").toLowerCase().trim();
    const gName = String(g.name || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, '-');
    const gAccess = String(g.accessCode || "").toLowerCase().trim();
    const gGuest = String(g.guestCode || "").toLowerCase().trim();
    const gSelect = String(g.selectionCode || "").toLowerCase().trim();
    const gBride = String(g.brideCode || "").toLowerCase().trim();
    const gGroom = String(g.groomCode || "").toLowerCase().trim();

    const gAccDigits = gAccess.replace(/\D/g, "");
    const gIdDigits = gId.replace(/\D/g, "");

    return gId === cleanId ||
      gName === cleanId ||
      gAccess === cleanId ||
      gGuest === cleanId ||
      gSelect === cleanId ||
      gBride === cleanId ||
      gGroom === cleanId ||
      (cleanId && gAccess.endsWith(cleanId)) ||
      (cleanId && gId.endsWith(cleanId)) ||
      (cleanDigits.length >= 2 && (cleanDigits === gAccDigits || cleanDigits === gIdDigits));
  }) || null;
}

function saveGallery(gallery) {
  data.galleries = data.galleries || [];
  
  let existingIndex = -1;
  if (gallery.id) {
    existingIndex = data.galleries.findIndex(g => g.id === gallery.id);
  } else if (gallery.name) {
    existingIndex = data.galleries.findIndex(g => g.name.toLowerCase().trim() === gallery.name.toLowerCase().trim());
  }
  
  if (existingIndex > -1) {
    const existing = data.galleries[existingIndex];
    const updated = {
      ...existing,
      name: gallery.name || existing.name,
      groomName: gallery.groomName !== undefined ? gallery.groomName : (existing.groomName || ""),
      brideName: gallery.brideName !== undefined ? gallery.brideName : (existing.brideName || ""),
      weddingDate: gallery.weddingDate !== undefined ? gallery.weddingDate : (existing.weddingDate || ""),
      location: gallery.location !== undefined ? gallery.location : (existing.location || ""),
      gdriveLink: gallery.gdriveLink || existing.gdriveLink,
      extraDriveLink: gallery.extraDriveLink !== undefined ? gallery.extraDriveLink : (existing.extraDriveLink || ""),
      coverUrl: gallery.coverUrl || existing.coverUrl,
      coverAlign: gallery.coverAlign || existing.coverAlign || "center",
      coverTextAlign: gallery.coverTextAlign || existing.coverTextAlign || "center",
      coverFont: gallery.coverFont || existing.coverFont || "cormorant",
      coverColor: gallery.coverColor || existing.coverColor || "#b4975a",
      theme: gallery.theme || existing.theme || "editorial",
      accessCode: gallery.accessCode || existing.accessCode,
      selectionCode: gallery.selectionCode !== undefined ? gallery.selectionCode : (existing.selectionCode || existing.accessCode || ""),
      guestCode: gallery.guestCode !== undefined ? gallery.guestCode : (existing.guestCode || existing.accessCode || ""),
      brideCode: gallery.brideCode !== undefined ? gallery.brideCode : (existing.brideCode || ""),
      groomCode: gallery.groomCode !== undefined ? gallery.groomCode : (existing.groomCode || ""),
      loginMode: gallery.loginMode || existing.loginMode || "two_code_mode",
      storyData: gallery.storyData !== undefined ? gallery.storyData : (existing.storyData || null),
      photos: gallery.photos && gallery.photos.length > 0 ? gallery.photos : (existing.photos || []),
      updated_at: getDbDate()
    };
    data.galleries[existingIndex] = updated;
    saveToDisk();
    return updated;
  } else {
    const groomName = gallery.groomName || "";
    const brideName = gallery.brideName || "";
    const name = gallery.name || (groomName && brideName ? `${groomName} & ${brideName}` : (groomName || brideName || "Dreamwed Wedding"));
    const id = gallery.id || `gallery-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Math.floor(100 + Math.random() * 900)}`;
    const accessCode = gallery.accessCode || String(Math.floor(1000 + Math.random() * 9000));
    const newGallery = {
      id,
      name,
      groomName,
      brideName,
      weddingDate: gallery.weddingDate || "",
      location: gallery.location || "",
      gdriveLink: gallery.gdriveLink,
      extraDriveLink: gallery.extraDriveLink || "",
      coverUrl: gallery.coverUrl || "https://images.unsplash.com/photo-1519741497674-611481863552?q=80&w=800",
      coverAlign: gallery.coverAlign || "center",
      coverTextAlign: gallery.coverTextAlign || "center",
      coverFont: gallery.coverFont || "cormorant",
      coverColor: gallery.coverColor || "#b4975a",
      theme: gallery.theme || "editorial",
      accessCode,
      selectionCode: gallery.selectionCode || `SELECT-${accessCode}`,
      guestCode: gallery.guestCode || `GUEST-${accessCode}`,
      brideCode: gallery.brideCode || `BRIDE-${accessCode}`,
      groomCode: gallery.groomCode || `GROOM-${accessCode}`,
      loginMode: gallery.loginMode || "two_code_mode",
      storyData: gallery.storyData || null,
      photos: gallery.photos || [],
      created_at: getDbDate(),
      updated_at: getDbDate()
    };
    data.galleries.push(newGallery);
    saveToDisk();
    return newGallery;
  }
}

function deleteGallery(id) {
  data.galleries = data.galleries || [];
  const initialLength = data.galleries.length;
  data.galleries = data.galleries.filter(g => g.id !== id);
  if (data.galleries.length < initialLength) {
    saveToDisk();
    return true;
  }
  return false;
}

function recordGalleryViewer(id, user) {
  data.galleries = data.galleries || [];
  const gallery = getGallery(id);
  if (!gallery || !user || !user.name) return null;

  gallery.viewers = gallery.viewers || [];
  const existing = gallery.viewers.find(v => 
    (v.email && user.email && v.email.toLowerCase() === user.email.toLowerCase()) || 
    (v.name && user.name && v.name.toLowerCase() === user.name.toLowerCase())
  );
  if (existing) {
    existing.lastVisited = getDbDate();
    existing.role = user.role || existing.role || "Guest";
    if (user.email) existing.email = user.email;
  } else {
    gallery.viewers.push({
      name: user.name.trim(),
      email: (user.email || "").trim(),
      role: user.role || "Guest",
      firstVisited: getDbDate(),
      lastVisited: getDbDate()
    });
  }
  saveToDisk();
  upsertGalleryStateToSupabase(gallery).catch(() => null);
  return gallery;
}

async function saveGallerySelections(id, selectedPhotoIds, selectionsDetail) {
  data.galleries = data.galleries || [];
  const gallery = getGallery(id);
  if (!gallery) return null;
  
  if (Array.isArray(selectedPhotoIds)) {
    gallery.selectedPhotoIds = selectedPhotoIds;
  }
  if (Array.isArray(selectionsDetail)) {
    gallery.selectionsDetail = selectionsDetail;
  }
  gallery.updated_at = getDbDate();
  saveToDisk();
  const persistedToCloud = await upsertGalleryStateToSupabase(gallery);
  return { gallery, persistedToCloud };
}

const https = require('https');

function fetchDrivePage(url) {
  return new Promise((resolve, reject) => {
    https.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8'
      }
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(data));
    }).on('error', err => reject(err));
  });
}

function extractDriveIdsFromHtml(html) {
  const ids = new Set();
  if (!html) return ids;

  // Pattern 1: drive.google.com/file/d/FILE_ID
  const m1 = html.matchAll(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]{25,45})/g);
  for (const m of m1) if (m[1]) ids.add(m[1]);

  // Pattern 2: googleusercontent.com/d/FILE_ID
  const m2 = html.matchAll(/googleusercontent\.com\/d\/([a-zA-Z0-9_-]{25,45})/g);
  for (const m of m2) if (m[1]) ids.add(m[1]);

  // Pattern 3: id=FILE_ID or id\=FILE_ID
  const m3 = html.matchAll(/[?&]id[\\=]+([a-zA-Z0-9_-]{25,45})/g);
  for (const m of m3) if (m[1]) ids.add(m[1]);

  // Pattern 4: Generic quoted 33-char alphanumeric starting with 1
  const m4 = html.matchAll(/["'](1[a-zA-Z0-9_-]{32})["']/g);
  for (const m of m4) {
    const id = m[1];
    if (!id.includes("closure") && !id.includes("google") && !id.includes("Roboto") && !id.includes("googleapis")) {
      ids.add(id);
    }
  }

  return ids;
}

function extractSubfoldersFromHtml(html) {
  const folders = new Set();
  if (!html) return folders;
  const m = html.matchAll(/drive\.google\.com\/drive\/folders\/([a-zA-Z0-9_-]{25,45})/g);
  for (const match of m) if (match[1]) folders.add(match[1]);
  // Do NOT add id="entry-..." as folders because in Google Drive embeddedfolderview, every file has id="entry-FILE_ID"
  return folders;
}

async function scrapeDriveLinkIds(driveLink, idSet, visitedFolders = new Set(), depth = 0) {
  if (!driveLink || depth > 3) return;
  const folderMatch = driveLink.match(/folders\/([a-zA-Z0-9_-]+)/) || driveLink.match(/id=([a-zA-Z0-9_-]+)/);
  const folderId = folderMatch ? folderMatch[1] : null;

  if (folderId) {
    if (visitedFolders.has(folderId)) return;
    visitedFolders.add(folderId);

    const subfolderSet = new Set();

    // 1. Grid view
    try {
      const gridHtml = await fetchDrivePage(`https://drive.google.com/embeddedfolderview?id=${folderId}#grid`);
      extractDriveIdsFromHtml(gridHtml).forEach(fid => idSet.add(fid));
      extractSubfoldersFromHtml(gridHtml).forEach(subId => subfolderSet.add(subId));
    } catch (e) {
      console.warn(`[GDrive Grid Scrape] Warning: ${e.message}`);
    }

    // 2. List view
    try {
      const listHtml = await fetchDrivePage(`https://drive.google.com/embeddedfolderview?id=${folderId}#list`);
      extractDriveIdsFromHtml(listHtml).forEach(fid => idSet.add(fid));
      extractSubfoldersFromHtml(listHtml).forEach(subId => subfolderSet.add(subId));
    } catch (e) {
      console.warn(`[GDrive List Scrape] Warning: ${e.message}`);
    }

    // 3. Standard URL
    try {
      const html = await fetchDrivePage(`https://drive.google.com/drive/folders/${folderId}`);
      extractDriveIdsFromHtml(html).forEach(fid => idSet.add(fid));
      extractSubfoldersFromHtml(html).forEach(subId => subfolderSet.add(subId));
    } catch (e) {
      console.warn(`[GDrive Standard Scrape] Warning: ${e.message}`);
    }

    // Recursively crawl any subfolders found (e.g. CARD 1, 100MSDCF, DCIM, etc.)
    for (const subId of subfolderSet) {
      if (subId !== folderId && !visitedFolders.has(subId)) {
        await scrapeDriveLinkIds(`https://drive.google.com/drive/folders/${subId}`, idSet, visitedFolders, depth + 1);
      }
    }

    idSet.delete(folderId);
    subfolderSet.forEach(subId => idSet.delete(subId));
  } else {
    // Single link
    try {
      const html = await fetchDrivePage(driveLink);
      extractDriveIdsFromHtml(html).forEach(fid => idSet.add(fid));
    } catch (e) {}
  }
}

async function syncGalleryDrivePhotos(id) {
  const gallery = getGallery(id);
  if (!gallery || (!gallery.gdriveLink && !gallery.extraDriveLink)) return null;
  
  try {
    const idSet = new Set();

    // 1. Scrape Primary Google Drive Link
    if (gallery.gdriveLink) {
      await scrapeDriveLinkIds(gallery.gdriveLink, idSet);
    }

    // 2. Scrape Additional Google Drive Link (if provided)
    if (gallery.extraDriveLink) {
      await scrapeDriveLinkIds(gallery.extraDriveLink, idSet);
    }
    
    const fileIds = Array.from(idSet);
    if (fileIds.length > 0) {
      gallery.photos = fileIds.map((fileId, index) => ({
        id: `photo-${Date.now()}-${index}`,
        url: `https://drive.google.com/thumbnail?id=${fileId}&sz=w1000`
      }));
      if (gallery.photos.length > 0 && (!gallery.coverUrl || gallery.coverUrl.includes("unsplash"))) {
        gallery.coverUrl = gallery.photos[0].url;
      }
      gallery.updated_at = getDbDate();
      saveToDisk();
      return gallery;
    }
  } catch (err) {
    console.error(`[GDrive Sync Error] Failed to sync photos for gallery ${id}:`, err.message);
  }
  return null;
}

function getProposals() {
  data.vip_proposals = data.vip_proposals || [];
  return data.vip_proposals;
}

function getProposal(id) {
  if (!id) return null;
  data.vip_proposals = data.vip_proposals || [];
  const cleanId = String(id).trim().toLowerCase();
  const cleanSlug = cleanId.replace(/[^a-z0-9]+/g, '_');
  return data.vip_proposals.find(p => {
    const pId = String(p.id || '').trim().toLowerCase();
    const pClient = String(p.clientName || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_');
    return pId === cleanId || pId.replace(/[^a-z0-9]+/g, '_') === cleanSlug || (pClient && pClient === cleanSlug);
  }) || null;
}

async function saveProposal(proposal) {
  data.vip_proposals = data.vip_proposals || [];
  if (!proposal || typeof proposal !== 'object') return null;
  const id = String(proposal.id || `proposal_${Date.now()}`).trim();
  const clean = {
    ...proposal,
    id,
    updatedAt: new Date().toISOString()
  };
  const idx = data.vip_proposals.findIndex(p => String(p.id || '').trim().toLowerCase() === id.toLowerCase());
  if (idx > -1) {
    data.vip_proposals[idx] = clean;
  } else {
    data.vip_proposals.unshift(clean);
  }
  saveToDisk();
  const persistedToCloud = await upsertProposalToSupabase(clean);
  return { proposal: clean, persistedToCloud };
}

async function deleteProposal(id) {
  data.vip_proposals = data.vip_proposals || [];
  const cleanId = String(id || '').trim().toLowerCase();
  const before = data.vip_proposals.length;
  data.vip_proposals = data.vip_proposals.filter(p => String(p.id || '').trim().toLowerCase() !== cleanId);
  if (data.vip_proposals.length < before) {
    saveToDisk();
    await deleteProposalFromSupabase(id);
    return true;
  }
  await deleteProposalFromSupabase(id);
  return false;
}

module.exports = {
  initDB, getDB, saveMessage, getOrCreateCustomer,
  updateCustomer, getChatHistory, scheduleReminder,
  getPendingReminders, markReminderSent,
  getBookings, getBooking, saveBooking, updateBooking, confirmBooking, deleteBooking,
  getBookingByPhone,
  getProjects, getProject, updateProject, logActivity, getProjectLogs,
  saveProjectMessage, getProjectChats, getProjectAllChats, createProjectFromBooking, getProjectByPhone,
  getStaffUsers, getStaffUser, createStaffUser, updateStaffUser, deleteStaffUser, authenticateStaff,
  deleteProject, deleteAllBookings, deleteAllProjects,
  getOfficeBudgets, saveOfficeBudget, deleteOfficeBudget,
  getOfficeInvoices, saveOfficeInvoice, deleteOfficeInvoice,
  getOfficeSettings, saveOfficeSettings,
  getGalleries, getGallery, saveGallery, deleteGallery, syncGalleryDrivePhotos, saveGallerySelections, recordGalleryViewer, getSupabaseStatus,
  getProposals, getProposal, fetchProposalFromSupabase, saveProposal, deleteProposal
};

