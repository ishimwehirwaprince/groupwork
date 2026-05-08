import emailjs from '@emailjs/browser';

// ── EmailJS Configuration ─────────────────────────────────────────────────
// To set up EmailJS:
// 1. Go to https://www.emailjs.com and create a free account
// 2. Add an Email Service (Gmail recommended) → copy Service ID
// 3. Create an Email Template → copy Template ID
// 4. Go to Account → API Keys → copy Public Key
// Then replace the values below with your own.

const SERVICE_ID  = 'service_digitalhousing';   // replace with your EmailJS Service ID
const PUBLIC_KEY  = 'YOUR_EMAILJS_PUBLIC_KEY';  // replace with your EmailJS Public Key

// Template IDs — create these templates in your EmailJS dashboard
const TEMPLATES = {
  otp:     'template_otp',       // OTP verification email
  welcome: 'template_welcome',   // Welcome email after registration
  order:   'template_order',     // Order confirmation to customer
  seller:  'template_seller',    // New order notification to seller
};

// Initialize EmailJS once
emailjs.init(PUBLIC_KEY);

// ── Send OTP Email ────────────────────────────────────────────────────────
export async function sendOTPEmail({ toEmail, toName, otpCode }) {
  try {
    await emailjs.send(SERVICE_ID, TEMPLATES.otp, {
      to_email:  toEmail,
      to_name:   toName || toEmail.split('@')[0],
      otp_code:  otpCode,
      app_name:  'DigitalHousing',
      expire_in: '10 minutes',
    });
    return { success: true };
  } catch (err) {
    console.error('EmailJS OTP error:', err);
    return { success: false, error: err.text || err.message };
  }
}

// ── Send Welcome Email ────────────────────────────────────────────────────
export async function sendWelcomeEmail({ toEmail, toName, role }) {
  try {
    await emailjs.send(SERVICE_ID, TEMPLATES.welcome, {
      to_email: toEmail,
      to_name:  toName,
      role:     role,
      app_name: 'DigitalHousing',
      login_url: window.location.origin + '/login',
    });
    return { success: true };
  } catch (err) {
    console.error('EmailJS welcome error:', err);
    return { success: false, error: err.text || err.message };
  }
}

// ── Send Order Confirmation to Customer ──────────────────────────────────
export async function sendOrderConfirmationEmail({ toEmail, toName, houseTitle, sellerName, message }) {
  try {
    await emailjs.send(SERVICE_ID, TEMPLATES.order, {
      to_email:    toEmail,
      to_name:     toName,
      house_title: houseTitle,
      seller_name: sellerName,
      message:     message || 'No message provided',
      app_name:    'DigitalHousing',
      orders_url:  window.location.origin + '/customer/orders',
    });
    return { success: true };
  } catch (err) {
    console.error('EmailJS order error:', err);
    return { success: false, error: err.text || err.message };
  }
}

// ── Send New Order Notification to Seller ────────────────────────────────
export async function sendSellerOrderEmail({ toEmail, toName, houseTitle, customerName, message }) {
  try {
    await emailjs.send(SERVICE_ID, TEMPLATES.seller, {
      to_email:      toEmail,
      to_name:       toName,
      house_title:   houseTitle,
      customer_name: customerName,
      message:       message || 'No message provided',
      app_name:      'DigitalHousing',
      orders_url:    window.location.origin + '/seller/orders',
    });
    return { success: true };
  } catch (err) {
    console.error('EmailJS seller notification error:', err);
    return { success: false, error: err.text || err.message };
  }
}
