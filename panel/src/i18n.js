// Język panelu: polski albo angielski. Wybór z ciasteczka pd_jezyk, a bez niego z ustawień przeglądarki
// (polska przeglądarka -> PL, każda inna -> EN). Język obowiązuje w obrębie jednego żądania (AsyncLocalStorage).
import { AsyncLocalStorage } from 'node:async_hooks';

const ALS = new AsyncLocalStorage();
export const JEZYKI = ['pl', 'en'];

export function wybierzJezyk(req) {
  const c = (req.headers.get('Cookie') || '').match(/(?:^|;\s*)pd_jezyk=(pl|en)\b/);
  if (c) return c[1];
  const al = (req.headers.get('Accept-Language') || '').trim().toLowerCase();
  return al.startsWith('pl') ? 'pl' : 'en';
}
export const wJezyku = (jezyk, sciezka, f) => ALS.run({ jezyk, sciezka }, f);
export const jezyk = () => ALS.getStore()?.jezyk || 'pl';
export const sciezka = () => ALS.getStore()?.sciezka || '/';
// L('tekst po polsku', 'text in English')
export const L = (pl, en) => (jezyk() === 'en' ? en : pl);
export const lokal = () => (jezyk() === 'en' ? 'en-GB' : 'pl-PL');
// liczba mnoga: n plik / pliki / plików  |  1 file / files
export function mn(n, jeden, kilka, wiele, en1, enN) {
  if (jezyk() === 'en') return n === 1 ? en1 : enN;
  if (n === 1) return jeden;
  const d = n % 10, s = n % 100;
  return d >= 2 && d <= 4 && (s < 12 || s > 14) ? kilka : wiele;
}
