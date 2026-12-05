// The only place that knows where the API lives.
const LIVE_API = 'https://ecommerce-api-1-z86a.onrender.com';
const LOCAL_API = 'http://localhost:3000';

// On your own computer the page talks to your own API...
const onMyComputer = ['localhost', '127.0.0.1'].includes(window.location.hostname);

// ...unless you add ?api=live to the address, for example:
//   http://localhost:5500/?api=live
const wantsLive = new URLSearchParams(window.location.search).get('api') === 'live';

// On the internet (GitHub Pages) it always talks to the live API.
export const API_URL = onMyComputer && !wantsLive ? LOCAL_API : LIVE_API;

// How prices are shown. The currency must match your Paystack account.
// (ZAR for a South African account.)
export const CURRENCY = 'ZAR';
export const LOCALE = 'en-ZA';