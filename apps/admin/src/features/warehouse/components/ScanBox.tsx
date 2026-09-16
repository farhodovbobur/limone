import { useMutation } from '@tanstack/react-query';
import { Input, type InputRef } from 'antd';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { apiError } from '../../../shared/api/apiError';
import { Icons } from '../../../shared/icons';
import {
  variantsApi,
  type ProductVariant,
} from '../../catalog/api/productsApi';
import { scanProblem } from '../scanProblem';

export function ScanBox({
  onResolved,
  disabled,
}: {
  onResolved: (variant: ProductVariant) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const box = useRef<InputRef>(null);
  const [code, setCode] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [failed, setFailed] = useState('');

  const lookup = useMutation({
    mutationFn: (value: string) => variantsApi.byCode(value),
    onSuccess: (variant) => {
      onResolved(variant);
      setCode('');
      setProblem(null);
      box.current?.focus();
    },
    onError: (error, value) => {
      setFailed(value);
      setProblem(scanProblem(apiError(error).status));
      box.current?.select();
    },
  });

  return (
    <div>
      <Input
        ref={box}
        size="large"
        className="font-mono"
        allowClear
        disabled={disabled}
        status={problem ? 'error' : undefined}
        prefix={<Icons.search size={17} className="text-ink-tertiary" />}
        placeholder={t('warehouse.scanPlaceholder')}
        value={code}
        onChange={(e) => {
          setCode(e.target.value);
          if (problem) setProblem(null);
        }}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return;
          e.preventDefault();
          const value = e.currentTarget.value.trim();
          if (value) lookup.mutate(value);
        }}
      />
      {problem && (
        <p className="mt-1.5 mb-0 text-[13px] text-danger">
          {t(problem, { code: failed })}
        </p>
      )}
    </div>
  );
}
