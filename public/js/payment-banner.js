/**
 * Global Payment Confirmation Banner
 *
 * This script runs on EVERY page to catch customers returning from Stripe payment.
 * On Polsia, Stripe webhooks don't fire and payment links don't redirect back.
 * The ONLY way to confirm payment is customer self-confirmation.
 *
 * This banner detects pending purchases in localStorage and shows a fixed-position
 * confirmation prompt on any page the customer lands on.
 */
(function() {
  var stored = localStorage.getItem('pending_purchase');
  if (!stored) return;

  var pending;
  try {
    pending = JSON.parse(stored);
  } catch (e) {
    localStorage.removeItem('pending_purchase');
    return;
  }

  // Expire after 24 hours
  if (Date.now() - pending.timestamp > 86400000) {
    localStorage.removeItem('pending_purchase');
    return;
  }

  // Don't show on checkout success page (order already handled)
  if (window.location.pathname.indexOf('/checkout/success') === 0) return;

  // Don't show if catalog.html overlay is already active (avoid duplicate UI)
  if (document.getElementById('paymentOverlay') && document.getElementById('paymentOverlay').classList.contains('active')) return;

  // Create banner element
  var banner = document.createElement('div');
  banner.id = 'globalPaymentBanner';
  banner.innerHTML =
    '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;max-width:900px;margin:0 auto;">' +
      '<div style="flex:1;min-width:200px;">' +
        '<strong style="font-size:1.1rem;">💳 Complete Your Order</strong>' +
        '<p style="margin:4px 0 0;opacity:0.9;font-size:0.9rem;">Order #' + pending.order_id + ' — $' + pending.total_usd + '. Did you finish paying on Stripe?</p>' +
      '</div>' +
      '<div style="display:flex;gap:10px;flex-shrink:0;">' +
        '<button id="globalBannerConfirm" style="background:#28a745;color:#fff;border:none;padding:10px 24px;border-radius:6px;font-weight:600;cursor:pointer;font-size:0.95rem;">Yes, I Paid ✓</button>' +
        '<button id="globalBannerReopen" style="background:#d4af37;color:#1a1a2e;border:none;padding:10px 18px;border-radius:6px;font-weight:600;cursor:pointer;font-size:0.95rem;">Open Payment Page</button>' +
        '<button id="globalBannerDismiss" style="background:transparent;color:#999;border:1px solid #555;padding:10px 18px;border-radius:6px;cursor:pointer;font-size:0.95rem;">Cancel</button>' +
      '</div>' +
    '</div>';

  banner.style.cssText = 'position:fixed;bottom:0;left:0;right:0;background:#1a1a2e;color:#fff;padding:16px 24px;z-index:10000;box-shadow:0 -4px 20px rgba(0,0,0,0.5);border-top:2px solid #d4af37;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;';

  document.body.appendChild(banner);

  // Confirm payment
  document.getElementById('globalBannerConfirm').addEventListener('click', function() {
    var btn = this;
    btn.disabled = true;
    btn.textContent = 'Confirming...';

    fetch('/api/orders/' + pending.order_id + '/confirm-payment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    })
    .then(function(res) { return res.json(); })
    .then(function(data) {
      if (data.success) {
        localStorage.removeItem('pending_purchase');
        sessionStorage.setItem('orderEmail', pending.email);
        window.location.href = '/checkout/success?order_id=' + pending.order_id;
      } else {
        btn.textContent = 'Failed — Try Again';
        btn.disabled = false;
      }
    })
    .catch(function() {
      btn.textContent = 'Error — Try Again';
      btn.disabled = false;
    });
  });

  // Re-open Stripe payment page
  document.getElementById('globalBannerReopen').addEventListener('click', function() {
    if (pending.checkout_url) {
      window.open(pending.checkout_url, '_blank');
    } else {
      alert('Payment link expired. Please start a new checkout from the catalog.');
      localStorage.removeItem('pending_purchase');
      window.location.href = '/catalog';
    }
  });

  // Dismiss / cancel
  document.getElementById('globalBannerDismiss').addEventListener('click', function() {
    if (confirm('Are you sure you want to cancel this order?')) {
      localStorage.removeItem('pending_purchase');
      banner.remove();
    }
  });
})();
