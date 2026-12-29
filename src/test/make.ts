import type { Item } from '../domain/item';

export const make = (more: Partial<Item> = {}): Item => ({
  id: 'a', name: 'Kettle', kind: 'kitchen', boughtOn: '2026-01-31', term: { type: 'months', months: 12 },
  shop: '', price: '', serial: '', claim: '', notes: '', photos: [], createdAt: 1, updatedAt: 1, ...more,
});
