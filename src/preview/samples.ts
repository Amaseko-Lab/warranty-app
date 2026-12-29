import { addDays, addMonths, type Day } from '../domain/dates';
import type { Data } from '../domain/backup';
import type { Item } from '../domain/item';

const receipt = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800" viewBox="0 0 600 800"><rect width="600" height="800" fill="#e9e6de"/><g fill="#33363d" font-family="monospace" font-size="28"><text x="300" y="90" text-anchor="middle" font-size="38" font-weight="700">SAMPLE SHOP</text><text x="300" y="135" text-anchor="middle">Made-up receipt</text><text x="50" y="230">Headphones</text><text x="550" y="230" text-anchor="end">449.00</text><text x="50" y="280">Carry case</text><text x="550" y="280" text-anchor="end">0.00</text><path d="M50 320H550" stroke="#33363d" stroke-width="3" stroke-dasharray="10 8"/><text x="50" y="375" font-weight="700">TOTAL</text><text x="550" y="375" text-anchor="end" font-weight="700">449.00</text><text x="50" y="470">Keep this receipt for</text><text x="50" y="510">warranty claims.</text></g><g fill="#33363d">${[0, 14, 22, 40, 52, 60, 78, 92, 104, 118, 126, 146, 158, 170, 190, 200, 216, 230, 238, 256].map((x, i) => `<rect x="${170 + x}" y="600" width="${i % 3 ? 5 : 9}" height="110"/>`).join('')}</g></svg>`)}`;

const item = (id: string, now: Day, more: Partial<Item> & Pick<Item, 'name' | 'kind' | 'boughtOn' | 'term'>): Item => ({
  id,
  shop: '',
  price: '',
  serial: '',
  claim: '',
  notes: '',
  photos: [],
  createdAt: Date.parse(now),
  updatedAt: Date.parse(now),
  ...more,
});

/** Made-up things, dated around today so every state shows. */
export function samples(now: Day): Data {
  const yr = (n: number) => ({ type: 'months' as const, months: 12 * n });
  const endingIn = (days: number, years: number) => addMonths(addDays(now, days), -12 * years);
  return {
    items: [
      item('headphones', now, {
        name: 'Wireless headphones',
        kind: 'audio',
        boughtOn: endingIn(12, 1),
        term: yr(1),
        shop: 'Sample Shop, Orchard',
        price: 'S$449.00',
        serial: 'SAMPLE-12345',
        claim: 'Bring the headphones and this receipt to the service centre.',
        photos: ['receipt'],
      }),
      item('kettle', now, { name: 'Electric kettle', kind: 'kitchen', boughtOn: endingIn(27, 2), term: yr(2) }),
      item('monitor', now, { name: '27-inch monitor', kind: 'computer', boughtOn: endingIn(158, 3), term: yr(3), shop: 'Sample Shop' }),
      item('phone', now, { name: 'Phone', kind: 'phone', boughtOn: endingIn(310, 1), term: yr(1) }),
      item('aircon', now, { name: 'Air conditioner', kind: 'home', boughtOn: addMonths(now, -20), term: yr(5) }),
      item('backpack', now, { name: 'Travel backpack', kind: 'other', boughtOn: addMonths(now, -9), term: { type: 'lifetime' } }),
      item('controller', now, { name: 'Game controller', kind: 'game', boughtOn: endingIn(-45, 1), term: yr(1) }),
    ],
    photos: [{ id: 'receipt', data: receipt }],
  };
}
