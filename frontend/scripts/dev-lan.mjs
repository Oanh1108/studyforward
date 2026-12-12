// Runs the site so a phone or an iPad on the same Wi-Fi can open it:   npm run dev:lan
// The browser talks only to this site; the site forwards /api/* to the backend on this computer (see lib/apiBase.ts),
// so nothing about the backend's address or CORS has to be set up for the other device.
// Browsers only allow the microphone on https or localhost, so over plain http the voice call with the tutor does not work
// on the phone; docs/run-on-phone.md says how to get https.
import { spawn } from 'node:child_process';
import { networkInterfaces } from 'node:os';

const port = process.env.PORT || '3000';

const addresses = Object.entries(networkInterfaces())
  .flatMap(([name, list]) => (list ?? []).filter((i) => i.family === 'IPv4' && !i.internal).map((i) => ({ name, address: i.address })));

console.log('\nOpen one of these on the phone or iPad (same Wi-Fi as this computer):');
for (const a of addresses) console.log(`  http://${a.address}:${port}   (${a.name})`);
console.log('Use the one on your Wi-Fi adapter. The backend must be running on this computer (port 3002).');
console.log('Over http the microphone does not work on the phone (see docs/run-on-phone.md).\n');

const child = spawn('npx', ['next', 'dev', '-H', '0.0.0.0', '-p', port], {
  stdio: 'inherit',
  shell: true,
  env: {
    ...process.env,
    NEXT_PUBLIC_API_PROXY: 'true',
    API_PROXY_TARGET: process.env.API_PROXY_TARGET || 'http://localhost:3002',
  },
});
child.on('exit', (code) => process.exit(code ?? 0));
