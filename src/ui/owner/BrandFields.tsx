import { UI } from '../../engine/copy';
import type { BusinessType, Settings } from '../../engine/types';

const businessTypes: [BusinessType, string][] = [
  ['visits', UI.typeVisits],
  ['orders', UI.typeOrders],
  ['bookings', UI.typeBookings],
];

export function BrandFields({ settings, onSettingsChange }: {
  settings: Settings;
  onSettingsChange(settings: Settings): void;
}) {
  return (
    <>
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
    </>
  );
}
