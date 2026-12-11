import { useTranslation } from 'react-i18next';
import { SegmentedControl } from '../preferences/segmented-control.tsx';
import { HOST_RANGES, isHostRange, type HostRange } from './host-range.ts';

/** Period picker for the Servidor page: 1 h, 24 h, 7 d, 30 d, 1 year. */
export function RangeControl({
  value,
  onChange,
}: {
  value: HostRange;
  onChange: (range: HostRange) => void;
}) {
  const { t } = useTranslation();
  return (
    <SegmentedControl
      label={t('server.range.label')}
      options={HOST_RANGES.map((range) => ({
        value: range,
        label: t(`server.range.options.${range}`),
      }))}
      value={value}
      onChange={(next) => {
        if (isHostRange(next)) onChange(next);
      }}
    />
  );
}
