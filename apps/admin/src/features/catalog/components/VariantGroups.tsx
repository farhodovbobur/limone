import { Alert, Button, Skeleton } from 'antd';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { EmptyState } from '../../../shared/components/DataStates';
import { useNameCompare } from '../../../shared/i18n/useDisplayName';
import { Icons } from '../../../shared/icons';
import type { ProductVariant } from '../api/productsApi';
import type { Color, Size } from '../api/referenceApi';
import { blankGroup, halfFilledGroups, type VariantGroup } from '../newProduct';
import {
  ExistingVariantGroup,
  type ExistingGroup,
} from './ExistingVariantGroup';
import { VariantGroupEditor } from './VariantGroupEditor';

export function VariantGroups({
  existing,
  draft,
}: {
  existing?: {
    productId: number;
    variants: ProductVariant[];
    loading: boolean;
    mayWrite: boolean;
  };
  draft?: {
    groups: VariantGroup[];
    onChange: (next: VariantGroup[]) => void;
    sizes: Size[];
    colors: Color[];
  };
}) {
  const { t } = useTranslation();
  const compareNames = useNameCompare();

  const built = useMemo<ExistingGroup[]>(() => {
    const byColour = new Map<string, ProductVariant[]>();
    for (const variant of existing?.variants ?? []) {
      const key = `${variant.colorId}:${variant.color2Id ?? ''}`;
      byColour.set(key, [...(byColour.get(key) ?? []), variant]);
    }

    return (
      [...byColour.entries()]
        .map(([key, rows]) => ({
          key,
          color: rows[0].color,
          color2: rows[0].color2,
          rows: [...rows].sort(
            (a, b) => (a.size?.sortOrder ?? 0) - (b.size?.sortOrder ?? 0),
          ),
        }))
        .sort((a, b) =>
          a.color && b.color ? compareNames(a.color, b.color) : 0,
        )
    );
  }, [existing?.variants, compareNames]);

  if (existing?.loading) {
    return <Skeleton active paragraph={{ rows: 3 }} />;
  }

  if (built.length === 0 && !draft) {
    return (
      <EmptyState
        title={t('products.noVariantsTitle')}
        body={t('products.noVariantsBody')}
      />
    );
  }

  const groups = draft?.groups ?? [];
  const halfFilled = halfFilledGroups(groups);

  return (
    <div>
      <div className="flex flex-col gap-3">
        {built.map((group, i) => (
          <ExistingVariantGroup
            key={group.key}
            productId={existing!.productId}
            index={i}
            group={group}
            mayWrite={existing!.mayWrite}
          />
        ))}

        {draft &&
          groups.map((group, i) => (
            <VariantGroupEditor
              key={group.key}
              group={group}
              index={built.length + i}
              total={groups.length}
              sizes={draft.sizes}
              colors={draft.colors}
              onChange={(next) =>
                draft.onChange(
                  groups.map((g) => (g.key === group.key ? next : g)),
                )
              }
              onRemove={() =>
                draft.onChange(groups.filter((g) => g.key !== group.key))
              }
            />
          ))}
      </div>

      {draft && (
        <Button
          className="mt-3 border-dashed"
          data-action="add-group"
          icon={<Icons.plus size={15} />}
          onClick={() =>
            draft.onChange([
              ...groups,
              blankGroup(`g${groups.length + 1}-${Date.now()}`),
            ])
          }
        >
          {t('newProduct.addGroup')}
        </Button>
      )}

      {halfFilled.length > 0 && (
        <Alert
          className="mt-3"
          type="warning"
          showIcon
          title={t('newProduct.needsColor')}
        />
      )}
    </div>
  );
}
