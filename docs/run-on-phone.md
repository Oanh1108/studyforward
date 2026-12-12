# Running the site on a phone or an iPad

## Same Wi-Fi (pages, lessons, chat by typing)

1. Start the backend on the computer as usual (`npm run dev` in `backend/`, port 3002).
2. In `frontend/` run `npm run dev:lan` instead of `npm run dev` (stop the normal dev server first; both use port 3000).
3. The script prints the addresses of this computer. Open the one on the Wi-Fi adapter, for example `http://192.168.1.20:3000`, on the phone.

How it works: the phone only talks to the site on port 3000, and the site forwards `/api/*` to the backend on the computer
(`NEXT_PUBLIC_API_PROXY=true`, `API_PROXY_TARGET`, see `lib/apiBase.ts`). So the backend needs no address or CORS setting for the phone.

If the phone cannot connect, Windows Firewall is usually the cause: allow Node.js on private networks (the first time, Windows asks), and
check that the phone is on the same Wi-Fi and not a guest network.

Sign-in uses the classic mode (token). The cookie mode (`NEXT_PUBLIC_AUTH_MODE=cookie`) refuses requests from an address that is not in the
backend's `ALLOWED_ORIGINS`; add `http://<address>:3000` there if you use it.

## The microphone (voice call, speaking practice)

Browsers only give a page the microphone on `https://` or `localhost`. Over `http://192.168...` the microphone buttons do not work on the
phone. Two ways around it:

- **A tunnel with https (works on iPhone and Android).** Install Cloudflare's `cloudflared`, then in another terminal run
  `cloudflared tunnel --url http://localhost:3000`. It prints an `https://something.trycloudflare.com` address; open that on the phone.
  (`*.trycloudflare.com` and `*.ngrok-free.app` are already allowed by `allowedDevOrigins` in `next.config.ts`; other names go in
  `DEV_ORIGINS`, comma separated.) Anyone with the address can open your dev site while the tunnel runs: close it when done.
- **Android Chrome only:** open `chrome://flags/#unsafely-treat-insecure-origin-as-secure`, add `http://<address>:3000`, enable it and restart Chrome.

`next dev --experimental-https` does not help here: it makes a certificate for `localhost`, and the phone would not trust it anyway.
