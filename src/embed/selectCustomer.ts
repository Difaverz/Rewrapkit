import type { WrapPackageCustomer } from '../engine/types';

function searchable(value: string) {
  return value.trim().normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('en-IE');
}

export function selectCustomer(customers: WrapPackageCustomer[], query: string | null): WrapPackageCustomer | undefined {
  if (!query?.trim()) return customers[0];
  const normalized = searchable(query);
  return customers.find(({ key }) => key === query)
    ?? customers.find(({ key }) => searchable(key) === normalized)
    ?? customers.find(({ name }) => searchable(name) === normalized);
}
