// Otwiera koperty czasowe (drand quicknet) z panelu. Użycie: node tlock_otworz.mjs wejscie.json wyjscie.json
// wejscie: [{druzyna, koperta}], wyjscie: {druzyna: {ok, tekst|blad}}. Wymaga: npm install tlock-js@0.9.0
import fs from 'node:fs';
const tl = await import('tlock-js');
const timelockDecrypt = tl.timelockDecrypt ?? tl.default?.timelockDecrypt;
const CHAIN = '52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971';
const INFO = { public_key: '83cf0f2896adee7eb8b5f01fcad3912212c437e0073e911fb90022d3e760183c8c4b450b6a0a6c3ac6a5776a2d1064510d1fec758c921cc22b0e17e63aaf4bcb5ed66304de9cf809bd274ca73bab4af5a6e9c76a4bc09e76eae8991ef5ece45a',
  period: 3, genesis_time: 1692803367, hash: CHAIN, groupHash: 'f477d5c89f21a17c863a7f937c6a6d15859414d2be09cd448d4279af331c5d3e',
  schemeID: 'bls-unchained-g1-rfc9380', metadata: { beaconID: 'quicknet' } };
const pamiec = {};
async function beacon(r) {
  if (!pamiec[r]) {
    const odp = await fetch(`https://api.drand.sh/${CHAIN}/public/${r}`);
    if (!odp.ok) throw new Error(`drand ${odp.status} dla rundy ${r}`);
    const j = await odp.json();
    pamiec[r] = { round: j.round, randomness: j.randomness, signature: j.signature };
  }
  return pamiec[r];
}
const klient = { options: { disableBeaconVerification: true, noCache: true }, chain: () => ({ baseUrl: 'offline', info: async () => INFO }),
  info: async () => INFO, latest: async () => { throw new Error('offline'); }, get: beacon };
const wejscie = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const wynik = {};
for (const k of wejscie) {
  try { wynik[k.druzyna] = { ok: true, tekst: Buffer.from(await timelockDecrypt(k.koperta, klient)).toString('utf8') }; }
  catch (e) { wynik[k.druzyna] = { ok: false, blad: String(e?.message || e) }; }
}
fs.writeFileSync(process.argv[3], JSON.stringify(wynik));
console.log(`Otwarto ${Object.values(wynik).filter((x) => x.ok).length}/${wejscie.length} kopert.`);
