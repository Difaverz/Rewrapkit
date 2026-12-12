import { useMemo, useState } from 'react';
import { fillTemplate, formatNumber, normalize, UI } from '../../engine';
import type { BusinessType, Dataset, Mapping as ColumnMapping, Role, Settings } from '../../engine';

const roles: [Role, string][] = [
  ['customerKey', UI.roleCustomerKey],
  ['customerName', UI.roleCustomerName],
  ['date', UI.roleDate],
  ['time', UI.roleTime],
  ['item', UI.roleItem],
  ['amount', UI.roleAmount],
];

const businessTypes: [BusinessType, string][] = [
  ['visits', UI.typeVisits],
  ['orders', UI.typeOrders],
  ['bookings', UI.typeBookings],
];

interface MappingProps {
  dataset: Dataset;
  settings: Settings;
  onSettingsChange(settings: Settings): void;
  onConfirm(mapping: ColumnMapping): void;
}

export function Mapping({ dataset, settings, onSettingsChange, onConfirm }: MappingProps) {
  const [mapping, setMapping] = useState(dataset.mapping);
  const { table } = dataset;
  const canConfirm = mapping.customerKey !== null && mapping.date !== null;
  const skipped = useMemo(() => canConfirm ? normalize(table, mapping).skipped : 0, [canConfirm, table, mapping]);

  return (
    <form
      className="owner-screen owner-mapping"
      aria-labelledby="mapping-heading"
      onSubmit={(event) => {
        event.preventDefault();
        if (canConfirm) onConfirm(mapping);
      }}
    >
      <header className="owner-screen__header">
        <h1 id="mapping-heading">{UI.mappingTitle}</h1>
        <a className="pill" href="#/">{UI.backToUpload}</a>
      </header>

      <div className="owner-mapping__grid">
        <table className="owner-table owner-mapping__roles">
          <thead>
            <tr>
              <th scope="col">{UI.mappingRole}</th>
              <th scope="col">{UI.mappingColumn}</th>
              <th scope="col">{UI.mappingSample}</th>
            </tr>
          </thead>
          <tbody>{roles.map(([role, label]) => {
            const selected = mapping[role];
            const column = selected === null ? -1 : table.headers.indexOf(selected);
            const samples: string[] = [];
            if (column !== -1) {
              for (const row of table.rows) {
                const value = row[column]?.trim();
                if (value) samples.push(value);
                if (samples.length === 3) break;
              }
            }

            return (
              <tr key={role}>
                <th scope="row"><label htmlFor={`column-${role}`}>{label}</label></th>
                <td>
                  <select
                    className="owner-field"
                    id={`column-${role}`}
                    value={mapping[role] ?? ''}
                    onChange={(event) => setMapping({ ...mapping, [role]: event.currentTarget.value || null })}
                  >
                    <option value="">{UI.none}</option>
                    {table.headers.map((header, index) => header && <option key={index} value={header}>{header}</option>)}
                  </select>
                </td>
                <td>
                  {samples.length > 0 && (
                    <ul className="owner-mapping__samples">
                      {samples.map((value, index) => <li key={index}>{value}</li>)}
                    </ul>
                  )}
                </td>
              </tr>
            );
          })}</tbody>
        </table>

        <section className="owner-panel owner-mapping__settings" aria-labelledby="owner-settings-title">
          <h2 id="owner-settings-title">{UI.settings}</h2>
          <label>
            {UI.businessName}
            <input
              className="owner-field"
              value={settings.businessName}
              onChange={(event) => onSettingsChange({ ...settings, businessName: event.currentTarget.value })}
            />
          </label>
          <fieldset className="owner-segments">
            <legend>{UI.businessType}</legend>
            <div className="owner-segments__options">
              {businessTypes.map(([type, label]) => (
                <label key={type}>
                  <input
                    type="radio"
                    name="businessType"
                    value={type}
                    checked={settings.businessType === type}
                    onChange={() => onSettingsChange({ ...settings, businessType: type })}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <label>
            {UI.reward}
            <textarea
              className="owner-field"
              rows={2}
              value={settings.reward}
              onChange={(event) => onSettingsChange({ ...settings, reward: event.currentTarget.value })}
            />
          </label>
          <label className="owner-mapping__color">
            {UI.brandColor}
            <input
              type="color"
              value={settings.brandColor}
              onChange={(event) => onSettingsChange({ ...settings, brandColor: event.currentTarget.value })}
            />
          </label>
        </section>
      </div>

      <footer className="owner-mapping__footer">
        {skipped > 0 && <p role="status">{fillTemplate(UI.skippedRows, { n: formatNumber(skipped, 0) })}</p>}
        {!canConfirm && <p id="mapping-required">{UI.mappingRequired}</p>}
        <button className="pill pill--primary" type="submit" disabled={!canConfirm} aria-describedby={canConfirm ? undefined : 'mapping-required'}>{UI.confirmMapping}</button>
      </footer>
    </form>
  );
}
