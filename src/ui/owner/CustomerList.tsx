import type { CSSProperties } from 'react';
import { useState } from 'react';
import { EDITOR, fillTemplate, formatNumber, UI } from '../../engine/copy';
import type { BusinessType, CustomerStats } from '../../engine/types';
import { wrapHref } from './workspace';

const countLabels: Record<BusinessType, string> = {
  visits: UI.typeVisits,
  orders: UI.typeOrders,
  bookings: UI.typeBookings,
};

function searchable(value: string) {
  return value.toLocaleLowerCase('en-IE').normalize('NFD').replace(/\p{M}/gu, '');
}

export function CustomerList({ customers, businessType, wrapId }: { customers: CustomerStats[]; businessType: BusinessType; wrapId: string }) {
  const [query, setQuery] = useState('');
  const search = searchable(query.trim());
  const most = Math.max(1, ...customers.map((customer) => customer.count));
  const visible = customers.filter(({ name }) => searchable(name).includes(search));
  const countLabel = countLabels[businessType];

  return (
    <section className="owner-screen owner-customers" aria-labelledby="customers-heading">
      <header className="owner-screen__header">
        <h1 id="customers-heading">{UI.customers}</h1>
        <div className="owner-editor__actions">
          <a className="pill" href={wrapHref(wrapId, 'design')}>{EDITOR.title}</a>
        </div>
      </header>

      <div className="owner-customers__toolbar">
        <input
          aria-label={UI.searchPlaceholder}
          className="owner-field owner-customers__search"
          type="search"
          placeholder={UI.searchPlaceholder}
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
        />
        <p role="status">{fillTemplate(UI.customerResults, {
          n: formatNumber(visible.length, 0),
          total: formatNumber(customers.length, 0),
        })}</p>
      </div>

      {visible.length === 0 ? (
        <p className="owner-panel owner-customers__empty">
          {search ? fillTemplate(UI.noCustomersMatch, { q: query.trim() }) : UI.noCustomers}
        </p>
      ) : (
        <table className="owner-table owner-customers__table" role="table" aria-labelledby="customers-heading">
          <thead role="rowgroup">
            <tr role="row">
              <th role="columnheader" scope="col">{UI.rankColumn}</th>
              <th role="columnheader" scope="col">{UI.customerColumn}</th>
              <th role="columnheader" scope="col" className="owner-table__number">{countLabel}</th>
              <th role="columnheader" scope="col">{UI.personaColumn}</th>
              <th role="columnheader" scope="col">{UI.favouriteColumn}</th>
              <th role="columnheader" scope="col"><span className="sr-only">{UI.actionsColumn}</span></th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {visible.map((customer) => (
              <tr role="row" key={customer.customerKey}>
                <td role="cell" className="owner-customers__rank">{formatNumber(customer.rank, 0)}</td>
                <th scope="row" role="rowheader" className="owner-customers__name">{customer.name}</th>
                <td role="cell" className="owner-table__number owner-customers__count">
                  <span className="owner-customers__cell-label" aria-hidden="true">{countLabel}</span>
                  {fillTemplate(UI.activityCount, { n: formatNumber(customer.count, 0) })}
                  <span className="owner-customers__bar" style={{ '--share': customer.count / most } as CSSProperties} aria-hidden="true" />
                </td>
                <td role="cell" className="owner-customers__persona">
                  <span className="owner-customers__cell-label" aria-hidden="true">{UI.personaColumn}</span>
                  {UI.personaLabels[customer.persona]}
                </td>
                <td role="cell" className="owner-customers__favourite">
                  <span className="owner-customers__cell-label" aria-hidden="true">{UI.favouriteColumn}</span>
                  {customer.topItem ?? UI.noFavourite}
                </td>
                <td role="cell" className="owner-customers__action">
                  <a className="pill" href={wrapHref(wrapId, `wrap/${encodeURIComponent(customer.customerKey)}`)}>
                    {UI.viewWrapped}
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
