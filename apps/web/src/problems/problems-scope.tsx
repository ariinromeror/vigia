import { useTranslation } from 'react-i18next';
import { PROBLEM_SCOPES, type ProblemScope } from '@vigia/shared';
import { SegmentedControl } from '../preferences/segmented-control.tsx';

/** "Mostrar": which group of problems the list shows. Real ones first; the quiet groups are one click away. */
export function ProblemsScope({
  value,
  onChange,
}: {
  value: ProblemScope;
  onChange: (scope: ProblemScope) => void;
}) {
  const { t } = useTranslation();
  const options = PROBLEM_SCOPES.map((scope) => ({
    value: scope,
    label: t(`problems.scope.${scope}`),
  }));
  return (
    <SegmentedControl
      label={t('problems.scope.label')}
      options={options}
      value={value}
      onChange={(next) => {
        const known = PROBLEM_SCOPES.find((scope) => scope === next);
        if (known) onChange(known);
      }}
    />
  );
}
