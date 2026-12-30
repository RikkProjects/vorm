// Packaged foods from Open Food Facts, a free database that volunteers fill from the packs. Only asked when you tap, and only with what you typed.
import { language } from './i18n.js';

const FIELDS = 'code,product_name,product_name_et,product_name_en,product_name_ru,brands,nutriments,serving_quantity';
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

// One product in our own shape, or null when its numbers can't be right.
export function clean(p) {
  const n = p?.nutriments ?? {}, [kcal, prot, fat, carb, fibre] = ['energy-kcal_100g', 'proteins_100g', 'fat_100g', 'carbohydrates_100g', 'fiber_100g'].map(k => (n[k] == null || n[k] === '' ? NaN : Number(n[k])));
  const name = String(p?.[`product_name_${language()}`] || p?.product_name || p?.product_name_et || p?.product_name_en || '').replace(/\s+/g, ' ').trim();
  if (!name || !p.code || [kcal, prot, fat, carb].some(x => Number.isNaN(x) || x < 0) || kcal > 905 || prot + fat + carb > 102) return null;
  // Protein, carbs and fat have to add up to the calories. Alcohol and sweeteners explain some of the rest.
  const sum = 4 * prot + 4 * carb + 9 * fat + 2 * (fibre || 0);
  if (!n.alcohol_100g && Math.abs(sum - kcal) > Math.max(20, kcal * 0.25)) return null;
  const brand = cap([p.brands].flat().filter(Boolean).join(', ').split(',')[0].replace(/^\w\w:/, '').replace(/-/g, ' ').trim()), size = Number(p.serving_quantity);
  const r1 = x => Math.round(x * 10) / 10;
  return { id: `off-${p.code}`, name: (brand && !name.toLowerCase().includes(brand.toLowerCase()) ? `${cap(name)}, ${brand}` : cap(name)).slice(0, 80), group: 'own', kcal: Math.round(kcal), p: r1(prot), f: r1(fat), c: r1(carb), g: size >= 5 && size <= 1000 ? Math.round(size) : 100, typed: true, pack: true };
}

const get = async url => { const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 12000); try { const r = await fetch(url, { signal: stop.signal }); if (!r.ok && r.status !== 404) throw new Error(r.status); return await r.json(); } finally { clearTimeout(timer); } };

export async function searchPacks(text) {
  const q = encodeURIComponent(text.trim());
  let list;
  try { list = (await get(`https://search.openfoodfacts.org/search?q=${q}&langs=et,en,ru&page_size=50&fields=${FIELDS}`)).hits; }
  catch { list = (await get(`https://world.openfoodfacts.org/cgi/search.pl?search_terms=${q}&search_simple=1&action=process&json=1&page_size=50&fields=${FIELDS}`)).products; }
  const seen = new Set();
  return (list ?? []).map(clean).filter(f => { const key = f && `${f.name.toLowerCase()}${f.kcal}`; return f && !seen.has(key) && seen.add(key); }).slice(0, 30);
}
// { food } when it is there, { name } when the product is known but its numbers are missing or wrong, null when it isn't.
export async function packByCode(code) {
  const { product } = await get(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}?fields=${FIELDS}`);
  if (!product?.product_name && !product?.nutriments) return null;
  const food = clean(product);
  return food ? { food } : { name: product.product_name ?? '' };
}
