/**
 * EagleTech Golf — Facebook Pixel Loader
 *
 * Loads the Facebook pixel from the configured pixel ID (via /api/config/public).
 * Exposes window.fbTrack(event, data) for conversion events.
 * Fail-open: if pixel ID is missing or FB script fails, nothing breaks.
 */
(function() {
  'use strict';

  // Fetch pixel ID from server config
  fetch('/api/config/public')
    .then(function(res) { return res.json(); })
    .then(function(config) {
      var pixelId = config && config.fb_pixel_id;
      if (!pixelId) {
        console.debug('[fb-pixel] No FB_PIXEL_ID configured — pixel not loaded');
        // Still expose a no-op fbTrack so call sites don't error
        window.fbTrack = function() {};
        return;
      }
      initPixel(pixelId);
    })
    .catch(function() {
      window.fbTrack = function() {};
    });

  function initPixel(pixelId) {
    // Standard Facebook Pixel base code
    !function(f,b,e,v,n,t,s)
    {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
    n.callMethod.apply(n,arguments):n.queue.push(arguments)};
    if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
    n.queue=[];t=b.createElement(e);t.async=!0;
    t.src=v;s=b.getElementsByTagName(e)[0];
    s.parentNode.insertBefore(t,s)}(window, document,'script',
    'https://connect.facebook.net/en_US/fbevents.js');

    fbq('init', pixelId);
    fbq('track', 'PageView');

    // Noscript fallback img
    var noscript = document.createElement('noscript');
    var img = document.createElement('img');
    img.height = 1;
    img.width = 1;
    img.style.display = 'none';
    img.src = 'https://www.facebook.com/tr?id=' + pixelId + '&ev=PageView&noscript=1';
    noscript.appendChild(img);
    document.body.insertBefore(noscript, document.body.firstChild);

    // Expose fbTrack helper — wraps fbq with error protection
    window.fbTrack = function(event, data) {
      try {
        if (typeof fbq === 'function') {
          fbq('track', event, data || {});
        }
      } catch(e) {
        console.debug('[fb-pixel] fbTrack error:', e);
      }
    };

    console.debug('[fb-pixel] Initialized with pixel ID:', pixelId);
  }
})();
