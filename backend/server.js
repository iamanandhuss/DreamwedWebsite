require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const nodeCrypto = require('crypto');
const { handleIncomingMessage } = require('./bot/handler');
const { 
  initDB,
  getBookings,
  getBooking,
  saveBooking,
  updateBooking,
  confirmBooking,
  deleteBooking,
  getBookingByPhone,
  getProjects,
  getProject,
  updateProject,
  logActivity,
  getProjectLogs,
  saveProjectMessage,
  getProjectChats,
  getProjectAllChats,
  createProjectFromBooking,
  getProjectByPhone,
  getStaffUsers,
  getStaffUser,
  createStaffUser,
  updateStaffUser,
  deleteStaffUser,
  authenticateStaff,
  deleteProject,
  deleteAllBookings,
  deleteAllProjects,
  getOfficeBudgets,
  saveOfficeBudget,
  deleteOfficeBudget,
  getOfficeInvoices,
  saveOfficeInvoice,
  deleteOfficeInvoice,
  getOfficeSettings,
  saveOfficeSettings,
  getGalleries,
  getGallery,
  saveGallery,
  deleteGallery,
  syncGalleryDrivePhotos,
  saveGallerySelections,
  recordGalleryViewer,
  getSupabaseStatus,
  getProposals,
  getProposal,
  fetchProposalFromSupabase,
  saveProposal,
  deleteProposal
} = require('./bot/database');
const { startReminderScheduler } = require('./bot/reminders');

const app = express();
app.use(cors());
app.use(bodyParser.urlencoded({ limit: '50mb', extended: true }));
app.use(bodyParser.json({ limit: '50mb' }));

// Serve monitoring dashboard
app.use('/dashboard', express.static(path.join(__dirname, 'dashboard')));

// Serve static client website from DreamwedWebsite dist folder
const websiteDist = path.join(__dirname, '../dist');

// Dynamic packages meta injection route
app.get('/packages.html', (req, res) => {
  const pkgId = req.query.pkg;
  
  // Try dist folder first, then public folder
  let filePath = path.join(__dirname, '../dist/packages.html');
  if (!fs.existsSync(filePath)) {
    filePath = path.join(__dirname, 'public/packages.html');
  }
  if (!fs.existsSync(filePath)) {
    filePath = path.join(__dirname, '../public/packages.html');
  }

  if (!fs.existsSync(filePath)) {
    return res.status(404).send('Packages page not found');
  }

  try {
    let html = fs.readFileSync(filePath, 'utf8');
    
    if (pkgId) {
      let title = "Dreamwed Stories | Premium Wedding Packages";
      let desc = "Curated Kerala wedding photography and cinematic filmmaking packages.";
      let image = "https://dreamwedstories.co.in/images/package2_cover.jpg";
      
      if (pkgId === 'pkgWeddingBasicCard') {
        title = "Wedding Photography Package - ₹44,999 | Dreamwed Stories";
        desc = "1 Photographer + 1 Videographer. Wedding & Reception Coverage + FREE Save the Date Photography Only (No Video). 70-Pages Premium Album, HD Highlights Film, 2 Wall Frames.";
        image = "https://dreamwedstories.co.in/images/DSC00315-min.jpg";
      } else if (pkgId === 'pkgWeddingPreCard') {
        title = "Wedding & Pre-Wedding Package - ₹54,999 | Dreamwed Stories";
        desc = "Wedding + Reception Coverage + Pre-Wedding Photo Session. Inclusions: 2 Photographers + 1 Videographer, 80-Page Album, HD Cinematic Video + Highlights.";
        image = "https://dreamwedstories.co.in/images/package2_cover.jpg";
      } else if (pkgId === 'pkgCandidCard') {
        title = "Candid Photography Package - ₹69,999 | Dreamwed Stories";
        desc = "Creative Candid & Traditional. Inclusions: 1 Lead Candid Photographer, 1 Assistant Photographer, 80-Page layflat album, 2 Wall Frames, Free Pre-wedding photos.";
        image = "https://dreamwedstories.co.in/images/DSC00470-min.jpg";
      } else if (pkgId === 'pkgCandidVideoCard' || pkgId === 'pkgPremiumCandidCard') {
        title = "Premium Candid Package - ₹79,999 | Dreamwed Stories";
        desc = "Complete single-side wedding & reception coverage including pre-wedding photo + video, drone, and 100-pages premium album.";
        image = "https://dreamwedstories.co.in/images/package3_cover.jpg";
      } else if (pkgId === 'pkgBrideGroomCard') {
        title = "Bride & Groom Package 1 - ₹1,10,000 | Dreamwed Stories";
        desc = "Dual-Side Wedding Coverage. Inclusions: 4-Camera Setup, 80-Page Album + Parent copy, Cinematic Highlights Film, 2 Luxury Frames, Album Bag. Free Pre-Wedding!";
        image = "https://dreamwedstories.co.in/images/package3_cover.jpg";
      }
      
      // Inject custom OG tags in the head of packages.html
      html = html.replace(/<meta property="og:title" content="[^"]*"\s*\/?>/g, `<meta property="og:title" content="${title}" />`);
      html = html.replace(/<meta property="og:description" content="[^"]*"\s*\/?>/g, `<meta property="og:description" content="${desc}" />`);
      html = html.replace(/<meta property="og:image" content="[^"]*"\s*\/?>/g, `<meta property="og:image" content="${image}" />`);
      html = html.replace(/<meta name="twitter:title" content="[^"]*"\s*\/?>/g, `<meta name="twitter:title" content="${title}" />`);
      html = html.replace(/<meta name="twitter:description" content="[^"]*"\s*\/?>/g, `<meta name="twitter:description" content="${desc}" />`);
      html = html.replace(/<meta name="twitter:image" content="[^"]*"\s*\/?>/g, `<meta name="twitter:image" content="${image}" />`);
    }
    
    res.set({
      'Content-Type': 'text/html',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0'
    });
    return res.send(html);
  } catch (err) {
    console.error('Error serving dynamic packages page:', err);
    return res.status(500).send('Internal Server Error');
  }
});

function formatTitleCase(str) {
  if (!str) return "";
  return String(str).replace(/\b\w+/g, (txt) => txt.charAt(0).toUpperCase() + txt.substring(1).toLowerCase());
}

if (fs.existsSync(websiteDist)) {
  console.log(`📦 Serving React website static assets from: ${websiteDist}`);
  app.use(express.static(websiteDist, {
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('.html')) {
        res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.set('Pragma', 'no-cache');
        res.set('Expires', '0');
      } else {
        res.set('Cache-Control', 'public, max-age=0, must-revalidate');
      }
    }
  }));
  
  // Dynamic Gallery OpenGraph Meta Tags for WhatsApp & Social Media Preview Cards
  app.get('/gallery/:id', (req, res, next) => {
    const galId = req.params.id;
    const gallery = getGallery(galId);
    const indexPath = path.join(websiteDist, 'index.html');

    if (!fs.existsSync(indexPath)) {
      return next();
    }

    try {
      let html = fs.readFileSync(indexPath, 'utf8');

      if (gallery) {
        const groom = formatTitleCase(gallery.groomName || "");
        const bride = formatTitleCase(gallery.brideName || "");
        const coupleTitle = (groom && bride) ? `${groom} & ${bride}` : formatTitleCase(gallery.name || "Wedding Gallery");
        const title = `${coupleTitle} | Dreamwed Stories`;
        const desc = `View the exclusive cinematic wedding photography journey of ${coupleTitle}.`;
        
        let imageUrl = gallery.coverUrl || (gallery.photos && gallery.photos[0]?.url) || "https://dreamwedstories.co.in/og-cover.jpg";
        if (imageUrl.startsWith("/")) {
          imageUrl = `https://dreamwedstories.co.in${imageUrl}`;
        }
        // Upgrade Google Drive thumbnail to high resolution for WhatsApp card preview
        if (imageUrl.includes("drive.google.com/thumbnail") || imageUrl.includes("googleusercontent.com")) {
          imageUrl = imageUrl.replace(/sz=w\d+/i, 'sz=w1200');
        }

        const canonicalUrl = `https://dreamwedstories.co.in/gallery/${galId}`;

        // Inject dynamic tags
        html = html.replace(/<title>[^<]*<\/title>/i, `<title>${title}</title>`);
        html = html.replace(/<link rel="canonical" href="[^"]*"\s*\/?>/i, `<link rel="canonical" href="${canonicalUrl}" />`);
        html = html.replace(/<meta property="og:title" content="[^"]*"\s*\/?>/gi, `<meta property="og:title" content="${title}" />`);
        html = html.replace(/<meta property="og:description" content="[^"]*"\s*\/?>/gi, `<meta property="og:description" content="${desc}" />`);
        html = html.replace(/<meta property="og:image" content="[^"]*"\s*\/?>/gi, `<meta property="og:image" content="${imageUrl}" /><meta property="og:image:secure_url" content="${imageUrl}" /><meta property="og:image:width" content="1200" /><meta property="og:image:height" content="630" />`);
        html = html.replace(/<meta property="og:url" content="[^"]*"\s*\/?>/gi, `<meta property="og:url" content="${canonicalUrl}" />`);
        html = html.replace(/<meta name="twitter:title" content="[^"]*"\s*\/?>/gi, `<meta name="twitter:title" content="${title}" />`);
        html = html.replace(/<meta name="twitter:description" content="[^"]*"\s*\/?>/gi, `<meta name="twitter:description" content="${desc}" />`);
        html = html.replace(/<meta name="twitter:image" content="[^"]*"\s*\/?>/gi, `<meta name="twitter:image" content="${imageUrl}" />`);
      }

      res.set({
        'Content-Type': 'text/html',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
      });
      return res.send(html);
    } catch (err) {
      console.error('Error serving dynamic gallery preview:', err);
      return next();
    }
  });

  // Support React Router client-side routing fallback (but exclude API / webhook / dashboard routes)
  app.get(/^\/(?!api|webhook|dashboard).*$/, (req, res) => {
    res.set({
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0'
    });
    res.sendFile(path.join(websiteDist, 'index.html'));
  });
} else {
  console.log(`⚠️ React website build not found at: ${websiteDist}. Run a local Vite build first.`);
}

// Health check / warm-up ping endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    supabase: getSupabaseStatus()
  });
});

// Debug endpoint to inspect database on live server
app.get('/api/debug-db', (req, res) => {
  try {
    const dbPath = path.join(__dirname, 'dreamwed_bot_db.json');
    const fileExists = fs.existsSync(dbPath);
    let fileContent = "";
    if (fileExists) {
      fileContent = fs.readFileSync(dbPath, 'utf8');
    }
    
    res.json({
      success: true,
      fileExists,
      fileLength: fileContent.length,
      filePreview: fileContent.substring(0, 500),
      bookingsCount: getBookings().length,
      projectsCount: getProjects().length,
      staffCount: getStaffUsers().length,
      env: {
        PORT: process.env.PORT,
        NODE_ENV: process.env.NODE_ENV
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// WhatsApp Webhook (Twilio sends messages here)
app.post('/webhook', async (req, res) => {
  try {
    await handleIncomingMessage(req.body);
    res.status(200).send('OK');
  } catch (err) {
    console.error('Webhook error:', err);
    res.status(500).send('Error');
  }
});

// Dashboard API — get all chats
app.get('/api/chats', (req, res) => {
  const db = require('./bot/database').getDB();
  const chats = db.prepare(`
    SELECT c.*, 
      (SELECT message FROM messages WHERE customer_number = c.customer_number ORDER BY created_at DESC LIMIT 1) as last_message,
      (SELECT COUNT(*) FROM messages WHERE customer_number = c.customer_number) as message_count
    FROM customers c 
    ORDER BY c.updated_at DESC
  `).all();
  res.json(chats);
});

// Dashboard API — get full chat history for one customer
app.get('/api/chats/:number', (req, res) => {
  const db = require('./bot/database').getDB();
  const fullNumber = req.params.number.includes('whatsapp') ? req.params.number : `whatsapp:+${req.params.number}`;
  const messages = db.prepare(
    'SELECT * FROM messages WHERE customer_number = ? ORDER BY created_at ASC'
  ).all(fullNumber);
  const customer = db.prepare(
    'SELECT * FROM customers WHERE customer_number = ?'
  ).get(fullNumber);
  res.json({ customer, messages });
});

// Dashboard API — update customer status
app.post('/api/chats/:number/status', (req, res) => {
  const db = require('./bot/database').getDB();
  const fullNumber = req.params.number.includes('whatsapp') ? req.params.number : `whatsapp:+${req.params.number}`;
  db.prepare('UPDATE customers SET status = ? WHERE customer_number = ?')
    .run(req.body.status, fullNumber);
  res.json({ success: true });
});

// OTP Storage (In-memory map for phone -> { otp, expiresAt })
const otpStore = new Map();

// Real Twilio OTP SMS & WhatsApp Sender Routes
app.post('/api/otp/send', async (req, res) => {
  try {
    const { phone, email, digits } = req.body;
    if (!phone) return res.status(400).json({ error: 'Phone number is required' });

    const length = parseInt(digits) === 4 ? 4 : 6;
    const otp = length === 4 
      ? String(Math.floor(Math.random() * 9000) + 1000)
      : String(Math.floor(Math.random() * 900000) + 100000);

    // Save OTP (Expires in 10 minutes)
    otpStore.set(phone.trim(), { otp, expiresAt: Date.now() + 10 * 60 * 1000 });

    let formattedPhone = phone.trim();
    if (formattedPhone.length === 10 && !formattedPhone.startsWith('+')) {
      formattedPhone = `+91${formattedPhone}`;
    } else if (!formattedPhone.startsWith('+')) {
      formattedPhone = `+${formattedPhone}`;
    }

    const messageText = `Your Dreamwed Stories OTP is ${otp}. Valid for 10 minutes.`;
    let smsSuccess = false;
    let whatsappSuccess = false;
    let emailSuccess = false;

    let smsErrorMsg = null;
    let whatsappErrorMsg = null;
    let emailErrorMsg = null;

    // 1. Try Email OTP via Nodemailer
    if (email) {
      try {
        const nodemailer = require('nodemailer');
        
        // Use Gmail SMTP if environment variables exist
        if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
          const transporter = nodemailer.createTransport({
            service: 'gmail',
            auth: {
              user: process.env.EMAIL_USER,
              pass: process.env.EMAIL_PASS
            }
          });

          await transporter.sendMail({
            from: `"Dreamwed Stories" <${process.env.EMAIL_USER}>`,
            to: email.trim(),
            subject: `🔐 Dreamwed Stories Verification Code: ${otp}`,
            text: `Hello,\n\nYour verification code for Dreamwed Stories booking is: ${otp}\n\nThis code is valid for 10 minutes.\n\nThank you,\nDreamwed Stories Team`,
            html: `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eaeaea; border-radius: 5px;">
                <h2 style="color: #d1a153; text-align: center; margin-bottom: 5px;">Dreamwed Stories</h2>
                <p style="text-align: center; color: #888; font-size: 14px; margin-top: 0;">Wedding Photography Booking Portal</p>
                <hr style="border: 0; border-top: 1px solid #eaeaea; margin: 20px 0;" />
                <p>Hello,</p>
                <p>Your verification code for completing your wedding package booking request is:</p>
                <div style="background-color: #f9f9f9; border: 1px dashed #d1a153; padding: 15px; text-align: center; font-size: 26px; font-weight: bold; letter-spacing: 5px; color: #333; border-radius: 6px; margin: 25px 0;">
                  ${otp}
                </div>
                <p style="color: #666; font-size: 12px; text-align: center; margin-top: 30px;">This code is valid for 10 minutes. Please enter this code on the booking page to finalize your reservation.</p>
              </div>
            `
          });

          console.log(`[Email OTP] Successfully sent code ${otp} to ${email}`);
          emailSuccess = true;
        } else {
          emailErrorMsg = "Gmail SMTP credentials (EMAIL_USER/EMAIL_PASS) not configured in environment variables";
        }
      } catch (err) {
        console.error(`[Email OTP] Failed to send email to ${email}:`, err.message);
        emailErrorMsg = err.message;
      }
    } else {
      emailErrorMsg = "No email address provided in request body";
    }

    // 2. Try Twilio SMS & WhatsApp
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    
    if (accountSid && authToken && accountSid.startsWith('AC') && authToken.length === 32) {
      const twilio = require('twilio');
      const client = twilio(accountSid, authToken);

      // Try Twilio SMS
      try {
        const fromSms = process.env.TWILIO_SMS_NUMBER || (process.env.TWILIO_WHATSAPP_NUMBER ? process.env.TWILIO_WHATSAPP_NUMBER.replace('whatsapp:', '') : null);
        if (fromSms) {
          await client.messages.create({
            body: messageText,
            from: fromSms,
            to: formattedPhone
          });
          console.log(`[Twilio SMS] OTP ${otp} successfully sent to ${formattedPhone}`);
          smsSuccess = true;
        } else {
          smsErrorMsg = "No TWILIO_SMS_NUMBER or valid TWILIO_WHATSAPP_NUMBER configured";
        }
      } catch (err) {
        console.error(`[Twilio SMS] Failed to send SMS to ${formattedPhone}:`, err.message);
        smsErrorMsg = err.message;
      }

      // Try Twilio WhatsApp
      try {
        let fromWhatsapp = process.env.TWILIO_WHATSAPP_NUMBER || 'whatsapp:+14155238886';
        if (!fromWhatsapp.startsWith('whatsapp:')) {
          fromWhatsapp = `whatsapp:${fromWhatsapp}`;
        }
        let toWhatsapp = formattedPhone;
        if (!toWhatsapp.startsWith('whatsapp:')) {
          toWhatsapp = `whatsapp:${toWhatsapp}`;
        }

        await client.messages.create({
          body: `Your Dreamwed Stories OTP code is: *${otp}* 🔑\n\nValid for 10 minutes. Please enter this code in the verification screen.`,
          from: fromWhatsapp,
          to: toWhatsapp
        });
        console.log(`[Twilio WhatsApp] OTP ${otp} successfully sent to ${formattedPhone}`);
        whatsappSuccess = true;
      } catch (err) {
        console.error(`[Twilio WhatsApp] Failed to send WhatsApp to ${formattedPhone}:`, err.message);
        whatsappErrorMsg = err.message;
      }
    } else {
      smsErrorMsg = "Twilio credentials missing or invalid in backend env";
      whatsappErrorMsg = "Twilio credentials missing or invalid in backend env";
    }

    // Fallback: If Twilio is not set up and Email is not set up / fails, use simulated mode
    if (!emailSuccess && !smsSuccess && !whatsappSuccess) {
      console.log(`\n⚠️ [SIMULATED SMS/EMAIL GATEWAY] Both Twilio and Email services unavailable. OTP: [ ${otp} ]\n`);
      return res.json({ 
        success: true, 
        simulated: true, 
        otp,
        errors: {
          email: emailErrorMsg,
          sms: smsErrorMsg,
          whatsapp: whatsappErrorMsg
        }
      });
    }

    res.json({ success: true, simulated: false });
  } catch (err) {
    console.error('OTP Send error:', err);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/otp/verify', (req, res) => {
  try {
    const { phone, otp } = req.body;
    if (!phone || !otp) return res.status(400).json({ error: 'Phone and OTP are required' });

    const record = otpStore.get(phone.trim());
    if (!record) {
      return res.status(400).json({ error: 'No OTP requested for this phone number' });
    }

    if (Date.now() > record.expiresAt) {
      otpStore.delete(phone.trim());
      return res.status(400).json({ error: 'OTP has expired' });
    }

    if (record.otp !== otp.trim()) {
      return res.status(400).json({ error: 'Incorrect OTP code' });
    }

    otpStore.delete(phone.trim()); // Success! Remove from store
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Booking APIs
app.get('/api/bookings', (req, res) => {
  try {
    res.json(getBookings());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/bookings/:id', (req, res) => {
  try {
    const booking = getBooking(req.params.id);
    if (!booking) return res.status(404).json({ error: 'Booking not found' });
    res.json(booking);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/bookings', (req, res) => {
  try {
    const booking = saveBooking(req.body);
    res.status(201).json(booking);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/bookings/:id', (req, res) => {
  try {
    const booking = updateBooking(req.params.id, req.body);
    if (!booking) return res.status(404).json({ error: 'Booking not found' });
    res.json(booking);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/bookings/:id/confirm', (req, res) => {
  try {
    const booking = confirmBooking(req.params.id);
    if (!booking) return res.status(404).json({ error: 'Booking not found' });
    res.json(booking);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/bookings/:id', (req, res) => {
  try {
    const deleted = deleteBooking(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Booking not found' });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Client booking query API
app.get('/api/client/booking', (req, res) => {
  try {
    const phone = req.query.phone;
    if (!phone) return res.status(400).json({ error: 'Phone parameter is required' });
    
    const booking = getBookingByPhone(phone);
    if (!booking) return res.status(404).json({ error: 'No booking request found for this phone number' });
    
    res.json(booking);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Project & Workflow APIs
app.get('/api/projects', (req, res) => {
  try {
    res.json(getProjects());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/projects/:id', (req, res) => {
  try {
    const project = getProject(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json(project);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/projects/:id', (req, res) => {
  try {
    const project = updateProject(req.params.id, req.body);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    
    // Log updates automatically
    if (req.body.current_step !== undefined) {
      const stepName = project.timeline_steps[project.current_step - 1]?.name || `Step ${project.current_step}`;
      logActivity(project.id, "Admin", `Moved timeline to stage: ${stepName}`);
      
      // WhatsApp Automation Mock
      console.log(`[WHATSAPP AUTOMATION] Nudge client for step: ${stepName}`);
    }
    if (req.body.deliveries !== undefined) {
      logActivity(project.id, "Admin", `Uploaded project draft deliverables / links`);
    }
    
    res.json(project);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete a single project
app.delete('/api/projects/:id', (req, res) => {
  try {
    const deleted = deleteProject(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Project not found' });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Bulk delete ALL projects (admin reset)
app.delete('/api/projects', (req, res) => {
  try {
    deleteAllProjects();
    res.json({ success: true, message: 'All projects deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Bulk delete ALL bookings (admin reset)
app.delete('/api/bookings', (req, res) => {
  try {
    deleteAllBookings();
    res.json({ success: true, message: 'All bookings deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/projects/:id/logs', (req, res) => {
  try {
    res.json(getProjectLogs(req.params.id));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/projects/:id/logs', (req, res) => {
  try {
    const { user, action } = req.body;
    logActivity(req.params.id, user || "Team", action);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/projects/:id/chats/:channel', (req, res) => {
  try {
    res.json(getProjectChats(req.params.id, req.params.channel));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/projects/:id/chats/:channel', (req, res) => {
  try {
    const { sender, text } = req.body;
    const messages = saveProjectMessage(req.params.id, req.params.channel, sender, text);
    res.json(messages);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/client/project', (req, res) => {
  try {
    const phone = req.query.phone;
    if (!phone) return res.status(400).json({ error: 'Phone parameter is required' });
    
    const result = getProjectByPhone(phone);
    if (!result) return res.status(404).json({ error: 'No booking request found for this phone number' });
    
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/projects/:id/whatsapp-reminder', (req, res) => {
  try {
    const { type } = req.body;
    const project = getProject(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    
    let reminderText = "";
    if (type === "photo_selection") {
      reminderText = `Hello ${project.couple_name}! 💍 Just a friendly reminder to heart and select your wedding album photos inside your Client Workspace so our album designer can begin layout work. 📸`;
    } else if (type === "album_approval") {
      reminderText = `Hello ${project.couple_name}! ✨ Your custom layflat album layout design is awaiting your approval. Please view the PDF preview inside your Client Workspace and let us know! 📖`;
    } else {
      reminderText = `Hello ${project.couple_name}! 💛 Just checking in regarding your wedding project progress inside your Client Workspace.`;
    }
    
    logActivity(project.id, "System", `Sent automatic WhatsApp reminder: "${type.replace('_', ' ')}"`);
    
    console.log(`[WHATSAPP BOT AUTOMATED NUDGE to ${project.couple_name}]: ${reminderText}`);
    
    res.json({ success: true, reminder: reminderText });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ========================= STAFF USER MANAGEMENT APIs =========================

// Get all staff users (admin only)
app.get('/api/staff', (req, res) => {
  try {
    const users = getStaffUsers().map(u => ({ ...u, password: undefined })); // strip password from response
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create a new staff user
app.post('/api/staff', (req, res) => {
  try {
    const { username, password, role, display_name } = req.body;
    if (!username || !password || !role) {
      return res.status(400).json({ error: 'username, password, and role are required' });
    }
    // Check duplicate username
    if (getStaffUser(username)) {
      return res.status(409).json({ error: 'Username already exists' });
    }
    const user = createStaffUser({ username, password, role, display_name });
    res.status(201).json({ ...user, password: undefined });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update staff user (name, password, role, assigned_projects)
app.put('/api/staff/:id', (req, res) => {
  try {
    const user = updateStaffUser(req.params.id, req.body);
    if (!user) return res.status(404).json({ error: 'Staff user not found' });
    res.json({ ...user, password: undefined });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete staff user
app.delete('/api/staff/:id', (req, res) => {
  try {
    const deleted = deleteStaffUser(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Staff user not found' });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Authenticate staff login (for Editor and Designer portals)
app.post('/api/staff/auth', (req, res) => {
  try {
    const { username, password } = req.body;
    const user = authenticateStaff(username, password);
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });
    res.json({ ...user, password: undefined });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin: get all chats across all channels for a project
app.get('/api/projects/:id/all-chats', (req, res) => {
  try {
    const chats = getProjectAllChats(req.params.id);
    res.json(chats);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Upload PDF file from Designer Portal (Saves to static public folder)
app.post('/api/upload-pdf', (req, res) => {
  try {
    const { projectId, fileName, fileData } = req.body;
    if (!projectId || !fileName || !fileData) {
      return res.status(400).json({ error: 'projectId, fileName, and fileData are required' });
    }

    // Strip base64 metadata header if present
    const base64Data = fileData.replace(/^data:application\/pdf;base64,/, "");
    const buffer = Buffer.from(base64Data, 'base64');

    // Create target directory if it doesn't exist
    const albumsDir = path.join(__dirname, '../DreamwedWebsite/public/albums');
    if (!fs.existsSync(albumsDir)) {
      fs.mkdirSync(albumsDir, { recursive: true });
    }

    // Save PDF file to public static folder
    const safeFileName = `${Date.now()}_${fileName.replace(/[^a-zA-Z0-9.]/g, '_')}`;
    const filePath = path.join(albumsDir, safeFileName);
    fs.writeFileSync(filePath, buffer);

    // Save relative URL path to database
    const relativeUrl = `/albums/${safeFileName}`;
    const project = getProject(projectId);
    if (!project) return res.status(404).json({ error: 'Project not found' });

    project.deliveries = project.deliveries || {};
    project.deliveries.album_pdf_url = relativeUrl;
    project.deliveries.album_status = "pending"; // reset status for client review
    
    // Log designer action
    logActivity(project.id, "Designer", `Uploaded new album layout draft: ${fileName}`);
    
    // Save project changes
    const updatedProject = updateProject(project.id, { deliveries: project.deliveries });
    
    // Automatically post a message in the client-designer chat channel
    saveProjectMessage(
      project.id, 
      "client-designer", 
      "designer", 
      `🔔 I have uploaded a new layflat album layout draft (${fileName})! Please check your "Album Design selections" tab to review the blueprint pages. Let me know if you would like any changes!`
    );
    
    res.json({ success: true, project: updatedProject, url: relativeUrl });
  } catch (err) {
    console.error("PDF upload error:", err);
    res.status(500).json({ error: err.message });
  }
});

// Generic file uploader (Saves to static public uploads folder)
app.post('/api/upload-file', (req, res) => {
  try {
    const { fileName, fileData } = req.body;
    if (!fileName || !fileData) {
      return res.status(400).json({ error: 'fileName and fileData are required' });
    }

    // Strip base64 metadata header if present
    const match = fileData.match(/^data:(.+);base64,(.+)$/);
    let base64Data = fileData;
    if (match) {
      base64Data = match[2];
    }
    const buffer = Buffer.from(base64Data, 'base64');

    // Create target directory if it doesn't exist
    const uploadsDir = path.join(__dirname, '../DreamwedWebsite/public/uploads');
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    // Save file to public static folder
    const safeFileName = `${Date.now()}_${fileName.replace(/[^a-zA-Z0-9.]/g, '_')}`;
    const filePath = path.join(uploadsDir, safeFileName);
    fs.writeFileSync(filePath, buffer);

    const relativeUrl = `/uploads/${safeFileName}`;
    res.json({ success: true, url: relativeUrl });
  } catch (err) {
    console.error("File upload error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ========================= CUSTOM PACKAGE BUILDER APIs =========================

// GET Package Configuration (Events, Coverage pricing, Deliverables pricing, Tiers)
app.get('/api/public/package-config', (req, res) => {
  try {
    const configPath = path.join(__dirname, 'package-config.json');
    if (fs.existsSync(configPath)) {
      const configData = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      return res.json(configData);
    }
    return res.status(404).json({ error: 'Package configuration file not found' });
  } catch (err) {
    console.error('Error reading package configuration:', err);
    res.status(500).json({ error: err.message });
  }
});

// GET Check Phone number for existing custom package enquiries
app.get('/api/public/check-phone', (req, res) => {
  try {
    const phone = req.query.phone;
    if (!phone) return res.status(400).json({ error: 'Phone parameter is required' });
    
    // Look up using existing database helper
    const booking = getBookingByPhone(phone);
    const exists = !!booking;
    
    res.json({ data: { exists, status: exists ? 'PENDING' : 'AVAILABLE' } });
  } catch (err) {
    console.error('Error checking phone:', err);
    res.status(500).json({ error: err.message });
  }
});

// POST Custom Package Enquiry Submission
app.post('/api/public/package-enquiry', (req, res) => {
  try {
    const { name, phone, email, message, events, guestCount, selectedCoverage, selectedDeliverables, totalPrice } = req.body;
    
    if (!name || !phone || !email) {
      return res.status(400).json({ success: false, message: 'Name, phone number and email are required' });
    }

    // Prepare itemized details in the add_ons array
    const addOnsList = [];
    
    if (guestCount) {
      addOnsList.push(`Guest Count: ${guestCount}`);
    }
    
    if (message && message.trim()) {
      addOnsList.push(`User Note: ${message.trim()}`);
    }

    if (events && events.length > 0) {
      const eventDetails = events.map(ev => `${ev.name} (Date: ${ev.date || 'TBD'}, Venue: ${ev.venue || 'TBD'})`).join(' | ');
      addOnsList.push(`Events: ${eventDetails}`);
    }

    if (selectedCoverage && selectedCoverage.length > 0) {
      selectedCoverage.forEach(cov => {
        addOnsList.push(`Crew Option: ${cov.name} (Unit: ₹${cov.unitPrice.toLocaleString('en-IN')}, Events covered: ${cov.eventCount}, Count: x${cov.count || 1}, Line Total: ₹${cov.lineTotal.toLocaleString('en-IN')})`);
      });
    }

    if (selectedDeliverables && selectedDeliverables.length > 0) {
      selectedDeliverables.forEach(del => {
        addOnsList.push(`Deliverable: ${del.name} (Price: ₹${del.price.toLocaleString('en-IN')})`);
      });
    }

    // Save as a pending booking in SQLite using existing database helper
    const bookingData = {
      customer_name: name,
      customer_phone: phone,
      customer_email: email,
      event_date: events && events[0] ? events[0].date : '',
      event_venue: events && events[0] ? events[0].venue : '',
      package_name: 'Custom Bespoke Package (Wizard)',
      package_price: totalPrice || 0,
      total_price: totalPrice || 0,
      advance_paid: 0, // 0 paid initially for a custom quote request
      add_ons: addOnsList,
      status: 'pending'
    };

    const newBooking = saveBooking(bookingData);

    console.log(`[STUDIO LOG] Saved Custom Package enquiry as Booking ID ${newBooking.id} / Invoice ${newBooking.invoice_number} from ${name}`);
    res.json({ success: true, bookingId: newBooking.id, invoice: newBooking.invoice_number });
  } catch (err) {
    console.error('Error saving package enquiry:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ==========================================================
// SECURE ADMIN LOGIN ENDPOINT (RATE-LIMITED + TIMING-SAFE)
// ==========================================================
const ADMIN_AUTH_SALT = 'dw_stories_v2_salt_96';
const DEFAULT_ADMIN_PASS_HASH = '38782c3725f7a1579ad7397203aa46d985b50d24f1a3e74815f06cbe2849d5d4';
const adminLoginAttempts = new Map();

app.post('/api/admin/login', (req, res) => {
  const clientIp = req.ip || req.connection?.remoteAddress || 'unknown';
  const now = Date.now();
  const record = adminLoginAttempts.get(clientIp) || { count: 0, lockedUntil: 0 };

  if (record.lockedUntil && now < record.lockedUntil) {
    const waitSec = Math.ceil((record.lockedUntil - now) / 1000);
    return res.status(429).json({
      success: false,
      error: `Too many failed attempts. Try again in ${waitSec}s.`
    });
  }

  const submittedUser = String(req.body?.username || '').trim().toLowerCase();
  const submittedPass = String(req.body?.password || '');

  const expectedDigestHex = process.env.ADMIN_PASS
    ? nodeCrypto.createHash('sha256').update(`${ADMIN_AUTH_SALT}:${process.env.ADMIN_PASS}`).digest('hex')
    : (process.env.ADMIN_PASS_HASH || DEFAULT_ADMIN_PASS_HASH);

  const submittedDigestHex = nodeCrypto
    .createHash('sha256')
    .update(`${ADMIN_AUTH_SALT}:${submittedPass}`)
    .digest('hex');

  const userMatch = submittedUser === 'admin';
  const passBuf = Buffer.from(submittedDigestHex, 'utf8');
  const expBuf = Buffer.from(expectedDigestHex, 'utf8');
  const passMatch = passBuf.length === expBuf.length && nodeCrypto.timingSafeEqual(passBuf, expBuf);

  if (userMatch && passMatch) {
    adminLoginAttempts.delete(clientIp);
    return res.json({ success: true });
  }

  const nextCount = (record.lockedUntil && now >= record.lockedUntil ? 0 : record.count) + 1;
  const lockedUntil = nextCount >= 5 ? now + 60 * 1000 : 0;
  adminLoginAttempts.set(clientIp, { count: nextCount, lockedUntil });

  if (lockedUntil) {
    return res.status(429).json({
      success: false,
      error: 'Too many failed attempts. Try again in 60s.'
    });
  }

  return res.status(401).json({
    success: false,
    error: `Invalid username or password (${5 - nextCount} attempts remaining).`
  });
});

// ==========================================================
// DREAMWED OFFICE APIs (BUDGETS, INVOICES & SETTINGS)
// ==========================================================

// 1. Budgets CRUD
app.get('/api/office/budgets', (req, res) => {
  try {
    const budgets = getOfficeBudgets();
    res.json(budgets);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/office/budgets', (req, res) => {
  try {
    const budget = req.body;
    if (!budget.id) {
      budget.id = '_' + Math.random().toString(36).substr(2, 9);
    }
    const saved = saveOfficeBudget(budget);
    res.json(saved);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/office/budgets/:id', (req, res) => {
  try {
    deleteOfficeBudget(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. Invoices CRUD
app.get('/api/office/invoices', (req, res) => {
  try {
    const invoices = getOfficeInvoices();
    res.json(invoices);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/office/invoices', (req, res) => {
  try {
    const invoice = req.body;
    const saved = saveOfficeInvoice(invoice);
    res.json(saved);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/office/invoices/:id', (req, res) => {
  try {
    deleteOfficeInvoice(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 3. Settings CRUD
app.get('/api/office/settings', (req, res) => {
  try {
    const settings = getOfficeSettings();
    res.json(settings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/office/settings', (req, res) => {
  try {
    const settings = req.body;
    const saved = saveOfficeSettings(settings);
    res.json(saved);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================================
// VIP DIGITAL PROPOSALS APIs (Permanent Supabase Persistence)
// ==========================================================

app.get('/api/proposals', (req, res) => {
  try {
    res.set({
      'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0'
    });
    res.json(getProposals());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/public/proposals/:id', async (req, res) => {
  try {
    res.set({
      'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0'
    });
    const id = req.params.id;
    let proposal = getProposal(id);
    if (!proposal) {
      proposal = await fetchProposalFromSupabase(id);
    }
    if (!proposal) {
      return res.status(404).json({ error: 'Proposal not found' });
    }
    res.json(proposal);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/proposals', async (req, res) => {
  try {
    const result = await saveProposal(req.body);
    if (!result || !result.proposal) {
      return res.status(400).json({ error: 'Invalid proposal payload' });
    }
    res.json({
      success: true,
      persistedToCloud: Boolean(result.persistedToCloud),
      proposal: result.proposal
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/proposals/:id', async (req, res) => {
  try {
    const deleted = await deleteProposal(req.params.id);
    res.json({ success: true, deleted });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================================
// CLIENT GALLERIES APIs
// ==========================================================

// Get all galleries (Admin only)
app.get('/api/galleries', (req, res) => {
  try {
    const galleries = getGalleries().map(g => ({
      ...g,
      photosCount: g.photos ? g.photos.length : 0,
      selectedPhotoIds: g.selectedPhotoIds || [],
      selectedCount: g.selectedPhotoIds ? g.selectedPhotoIds.length : 0,
      photos: undefined // Save payload size
    }));
    res.json(galleries);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create/Update a gallery (Admin only)
app.post('/api/galleries', async (req, res) => {
  try {
    const galleryData = req.body;
    const saved = saveGallery(galleryData);
    
    // Automatically trigger Drive photo sync in the background
    if (saved.gdriveLink || saved.extraDriveLink) {
      syncGalleryDrivePhotos(saved.id).catch(err => {
        console.error(`Background Drive sync failed for ${saved.id}:`, err);
      });
    }
    
    res.json(saved);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Sync Drive photos for a gallery (Admin only)
app.post('/api/galleries/:id/sync', async (req, res) => {
  try {
    const updated = await syncGalleryDrivePhotos(req.params.id);
    if (!updated) {
      return res.status(404).json({ error: 'Gallery not found or sync failed (no photos found)' });
    }
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete a gallery (Admin only)
app.delete('/api/galleries/:id', (req, res) => {
  try {
    const deleted = deleteGallery(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Gallery not found' });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Image Proxy endpoint to avoid any cross-origin restrictions when downloading or zipping images
app.get('/api/proxy-image', async (req, res) => {
  try {
    const { url } = req.query;
    if (!url) return res.status(400).send('Missing url parameter');
    const response = await axios.get(url, { 
      responseType: 'arraybuffer',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      }
    });
    const contentType = response.headers['content-type'] || 'image/jpeg';
    res.setHeader('Content-Type', contentType);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.send(Buffer.from(response.data));
  } catch (err) {
    console.error('Proxy image error:', err.message);
    res.status(500).send('Failed to proxy image');
  }
});

// GET Public Selected Photos for Client/Designer Shareable Download Page
app.get('/api/public/galleries/:id/selected-photos', (req, res) => {
  try {
    const gallery = getGallery(req.params.id);
    if (!gallery) return res.status(404).json({ error: 'Gallery not found' });
    
    let selectedIds = new Set(gallery.selectedPhotoIds || []);
    const selectionsDetail = gallery.selectionsDetail || [];

    if (selectedIds.size === 0 && selectionsDetail.length > 0) {
      selectedIds = new Set(selectionsDetail.map(s => s.photoId));
    }
    
    let selectedPhotos = (gallery.photos || []).filter(p => selectedIds.has(p.id)).map(photo => {
      const matchingUsers = selectionsDetail.filter(s => s.photoId === photo.id).map(s => s.user).filter(Boolean);
      return {
        ...photo,
        selectedBy: matchingUsers.length > 0 ? matchingUsers : [{ name: "Client", role: "Couple" }]
      };
    });

    if (selectedPhotos.length === 0 && gallery.photos && gallery.photos.length > 0) {
      selectedPhotos = gallery.photos.map(photo => ({
        ...photo,
        selectedBy: [{ name: "Client", role: "Couple" }]
      }));
      selectedIds = new Set(selectedPhotos.map(p => p.id));
    }
    
    res.json({
      id: gallery.id,
      galleryId: gallery.id,
      name: gallery.name,
      galleryName: gallery.name,
      groomName: gallery.groomName || "",
      brideName: gallery.brideName || "",
      coverUrl: gallery.coverUrl,
      coverAlign: gallery.coverAlign || "center",
      coverTextAlign: gallery.coverTextAlign || "center",
      coverFont: gallery.coverFont || "cormorant",
      coverColor: gallery.coverColor || "#b4975a",
      count: selectedPhotos.length,
      photos: selectedPhotos,
      selectedPhotoIds: Array.from(selectedIds),
      selectionsDetail: gallery.selectionsDetail || [],
      viewers: gallery.viewers || []
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET Selected Photos for Admin 1-Click Download & Role Attribution
app.get('/api/galleries/:id/selected-photos', (req, res) => {
  try {
    const gallery = getGallery(req.params.id);
    if (!gallery) return res.status(404).json({ error: 'Gallery not found' });
    
    let selectedIds = new Set(gallery.selectedPhotoIds || []);
    const selectionsDetail = gallery.selectionsDetail || [];

    if (selectedIds.size === 0 && selectionsDetail.length > 0) {
      selectedIds = new Set(selectionsDetail.map(s => s.photoId));
    }
    
    let selectedPhotos = (gallery.photos || []).filter(p => selectedIds.has(p.id)).map(photo => {
      const matchingUsers = selectionsDetail.filter(s => s.photoId === photo.id).map(s => s.user).filter(Boolean);
      return {
        ...photo,
        selectedBy: matchingUsers.length > 0 ? matchingUsers : [{ name: "Client", role: "Couple" }]
      };
    });

    if (selectedPhotos.length === 0 && gallery.photos && gallery.photos.length > 0) {
      selectedPhotos = gallery.photos.map(photo => ({
        ...photo,
        selectedBy: [{ name: "Client", role: "Couple" }]
      }));
      selectedIds = new Set(selectedPhotos.map(p => p.id));
    }
    
    res.json({
      id: gallery.id,
      galleryId: gallery.id,
      name: gallery.name,
      galleryName: gallery.name,
      groomName: gallery.groomName || "",
      brideName: gallery.brideName || "",
      coverUrl: gallery.coverUrl,
      coverAlign: gallery.coverAlign || "center",
      coverTextAlign: gallery.coverTextAlign || "center",
      coverFont: gallery.coverFont || "cormorant",
      coverColor: gallery.coverColor || "#b4975a",
      count: selectedPhotos.length,
      photos: selectedPhotos,
      selectedPhotoIds: Array.from(selectedIds),
      selectionsDetail: gallery.selectionsDetail || [],
      viewers: gallery.viewers || []
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET Public gallery info (Access code lock screen)
app.get('/api/public/galleries/:id', (req, res) => {
  try {
    const gallery = getGallery(req.params.id);
    if (!gallery) return res.status(404).json({ error: 'Gallery not found' });
    
    res.json({
      id: gallery.id,
      name: gallery.name,
      groomName: gallery.groomName || "",
      brideName: gallery.brideName || "",
      coverUrl: gallery.coverUrl,
      coverAlign: gallery.coverAlign || "center",
      coverTextAlign: gallery.coverTextAlign || "center",
      coverFont: gallery.coverFont || "cormorant",
      coverColor: gallery.coverColor || "#b4975a",
      selectionCode: gallery.selectionCode || "",
      guestCode: gallery.guestCode || gallery.accessCode || "",
      accessCode: gallery.accessCode || "",
      brideCode: gallery.brideCode || "",
      groomCode: gallery.groomCode || "",
      loginMode: gallery.loginMode || "two_code_mode",
      created_at: gallery.created_at
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST Save Client Heart Selections with User Attribution
app.post('/api/public/galleries/:id/selections', async (req, res) => {
  try {
    const { selectedPhotoIds, selectionsDetail } = req.body;
    const result = await saveGallerySelections(req.params.id, selectedPhotoIds, selectionsDetail);
    if (!result || !result.gallery) return res.status(404).json({ error: 'Gallery not found' });
    const { gallery: updated, persistedToCloud } = result;
    res.json({ 
      success: true,
      persistedToCloud: Boolean(persistedToCloud),
      count: (updated.selectedPhotoIds || []).length, 
      selectedPhotoIds: updated.selectedPhotoIds,
      selectionsDetail: updated.selectionsDetail || []
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST Unlock public gallery using 2 Passcodes (Guest AI Story Code vs Couple Selection Code)
app.post(['/api/public/galleries/:id/unlock', '/api/public/galleries/unlock', '/api/public/unlock'], (req, res) => {
  try {
    const { accessCode, user } = req.body;
    let gallery = req.params.id ? getGallery(req.params.id) : null;
    if (!gallery && accessCode) {
      gallery = getGallery(accessCode);
    }
    if (!gallery) return res.status(404).json({ error: 'Gallery not found. Please check your access passcode.' });
    
    const cleanCode = String(accessCode || "").trim().toLowerCase();
    const cleanDigits = cleanCode.replace(/\D/g, "");

    const gAccess = String(gallery.accessCode || "").trim().toLowerCase();
    const gAccessDigits = gAccess.replace(/\D/g, "");

    const gSelect = String(gallery.selectionCode || "").trim().toLowerCase();
    const gSelectDigits = gSelect.replace(/\D/g, "");

    const gGuest = String(gallery.guestCode || "").trim().toLowerCase();
    const gGuestDigits = gGuest.replace(/\D/g, "");

    const gBride = String(gallery.brideCode || "").trim().toLowerCase();
    const gGroom = String(gallery.groomCode || "").trim().toLowerCase();

    const gId = String(gallery.id || "").trim().toLowerCase();
    const gIdDigits = gId.replace(/\D/g, "");

    let resolvedRole = user?.role || "Guest";
    let isAuthorized = false;
    let accessType = "guest"; // 'guest' | 'selection'

    // 1. Explicit Selection Code Match
    const isSelectionMatch = 
      cleanCode === gSelect || 
      cleanCode === `select-${gAccess}` || 
      cleanCode === `selection-${gAccess}` || 
      cleanCode === "select" ||
      (cleanDigits.length >= 2 && cleanDigits === gSelectDigits) ||
      (cleanCode.includes("select") && (cleanDigits === gAccessDigits || cleanDigits === gIdDigits));

    // 2. Bride / Groom Specific Match
    const isBrideMatch = cleanCode === gBride || cleanCode === `bride-${gAccess}` || cleanCode === "bride";
    const isGroomMatch = cleanCode === gGroom || cleanCode === `groom-${gAccess}` || cleanCode === "groom";

    // 3. General Access / Guest Code / Numeric PIN Match
    const isGuestOrGeneralMatch = 
      cleanCode === gGuest || 
      cleanCode === `guest-${gAccess}` || 
      cleanCode === gAccess || 
      cleanCode === gId ||
      (cleanCode && gAccess.endsWith(cleanCode)) ||
      (cleanCode && gId.endsWith(cleanCode)) ||
      (cleanDigits.length >= 2 && (cleanDigits === gAccessDigits || cleanDigits === gIdDigits || cleanDigits === gGuestDigits));

    if (isSelectionMatch || isBrideMatch || isGroomMatch) {
      accessType = "selection";
      if (isBrideMatch) resolvedRole = "Bride";
      else if (isGroomMatch) resolvedRole = "Groom";
      else resolvedRole = (user?.role === "Groom" || user?.role === "groom") ? "Groom" : "Bride";
      isAuthorized = true;
    } else if (isGuestOrGeneralMatch) {
      // Guest passcode strictly forces Guest mode and role
      accessType = "guest";
      resolvedRole = "Guest";
      isAuthorized = true;
    }

    if (!isAuthorized) {
      return res.status(401).json({ error: 'Invalid access passcode. Please check your guest code or selection code.' });
    }
    
    const activeUserProfile = {
      name: user?.name || resolvedRole,
      email: user?.email || "",
      role: resolvedRole
    };

    recordGalleryViewer(req.params.id, activeUserProfile);
    
    res.json({
      ...gallery,
      viewerRole: resolvedRole,
      accessType
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Initialize DB and start server
(async () => {
  try {
    await initDB();
  } catch (err) {
    console.error("Failed to initialize database:", err);
  }
  startReminderScheduler();

  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`\n🚀 Dreamwed Bot Server running on port ${PORT}`);
    console.log(`📊 Dashboard: http://localhost:${PORT}/dashboard`);
    console.log(`📱 Webhook URL: http://localhost:${PORT}/webhook\n`);
  });
})();
