import { useState } from 'react';
import { fillTemplate, formatNumber, UI } from '../../engine/copy';
import type { CustomerStats } from '../../engine/types';

function searchable(value: string) {
  return value.toLocaleLowerCase('nl-BE').normalize('NFD').replace(/\p{M}/gu, '');
}

export function CustomerList({ customers }: { customers: CustomerStats[] }) {
  const [query, setQuery] = useState('');
  const search = searchable(query.trim());
  const visible = customers.filter(({ name }) => searchable(name).includes(search));

  return (
    <section className="owner-screen owner-customers" aria-labelledby="customers-heading">
      <header className="owner-screen__header">
        <h1 id="customers-heading">{UI.customers} <span>{formatNumber(customers.length, 0)}</span></h1>
        <a className="pill" href="#/">{UI.backToUpload}</a>
      </header>

      <input
        aria-label={UI.searchPlaceholder}
        className="owner-field owner-customers__search"
        type="search"
        placeholder={UI.searchPlaceholder}
        value={query}
        onChange={(event) => setQuery(event.currentTarget.value)}
      />

      {visible.length === 0 ? (
        <p className="owner-panel" role="status">{UI.noCustomers}</p>
      ) : (
        <ul className="owner-panel owner-customers__list" role="list">
          {visible.map((customer) => (
            <li className="owner-customers__row" key={customer.customerKey}>
              <span className="owner-customers__rank">#{formatNumber(customer.rank, 0)}</span>
              <div className="owner-customers__details">
                <strong>{customer.name}</strong>
                <span>{UI.personaLabels[customer.persona]}</span>
              </div>
              <span className="owner-customers__count">{fillTemplate(UI.activityCount, { n: formatNumber(customer.count, 0) })}</span>
              <a className="pill" href={`#/wrap/${encodeURIComponent(customer.customerKey)}`}>
                {UI.viewWrapped}
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
