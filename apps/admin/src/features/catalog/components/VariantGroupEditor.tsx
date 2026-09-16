import { Button, Select } from 'antd';
import { useTranslation } from 'react-i18next';
import { ColorDot } from '../../../shared/components/ColorDot';
import { useDisplayName } from '../../../shared/i18n/useDisplayName';
import type { Color, Size } from '../api/referenceApi';
import type { VariantGroup } from '../newProduct';
import { Labeled } from '../../../shared/components/Labeled';

const MAX_COLORS = 2;

export function VariantGroupEditor({
  group,
  index,
  total,
  sizes,
  colors,
  onChange,
  onRemove,
}: {
  group: VariantGroup;
  index: number;
  total: number;
  sizes: Size[];
  colors: Color[];
  onChange: (next: VariantGroup) => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  const label = useDisplayName();

  const picked = [group.colorId, group.color2Id].filter((id) => id !== null);

  const chosen = picked
    .map((id) => colors.find((c) => c.id === id))
    .filter((c) => c !== undefined);

  const summary = chosen.length
    ? t('newProduct.groupSummary', {
        colors: chosen.map((c) => label(c)).join(' + '),
        count: group.sizeIds.length,
      })
    : t('newProduct.groupEmpty');

  const needsColor = picked.length === 0 && group.sizeIds.length > 0;

  return (
    <div className="overflow-hidden rounded-xl border border-line">
      <div className="flex items-center gap-3 border-b border-cream-200 bg-cream-100 px-4 py-2.5">
        <span className="text-xs font-medium text-olive-800">
          {t('newProduct.group', { n: index + 1 })}
        </span>
        <span className="flex min-w-0 flex-1 items-center gap-2">
          <ColorDot hex={chosen[0]?.hex ?? null} hex2={chosen[1]?.hex} />
          <span className="truncate text-xs text-ink-secondary tabular-nums">
            {summary}
          </span>
        </span>
        <Button
          type="text"
          size="small"
          disabled={total === 1}
          onClick={onRemove}
          className="text-ink-secondary"
        >
          {t('newProduct.removeGroup')}
        </Button>
      </div>

      <div className="flex flex-wrap gap-4 p-4">
        <Labeled
          className="min-w-60 flex-1"
          label={t('newProduct.colors')}
          required
        >
          <Select
            mode="multiple"
            className="w-full"
            value={picked}
            onChange={(next: number[]) => {
              const [first = null, second = null] = next.slice(0, MAX_COLORS);
              onChange({ ...group, colorId: first, color2Id: second });
            }}
            status={needsColor ? 'error' : undefined}
            showSearch={{ optionFilterProp: 'label' }}
            placeholder={t('newProduct.pickColor')}
            tagRender={(tag) =>
              tag.value === picked[0] ? (
                <span className="flex items-center gap-2.5 px-1 text-ink">
                  <ColorDot
                    hex={chosen[0]?.hex ?? null}
                    hex2={chosen[1]?.hex}
                    size={20}
                  />
                  {chosen.map((c) => label(c)).join(' + ')}
                </span>
              ) : (
                <span />
              )
            }
            options={colors.map((c) => ({
              value: c.id,
              label: label(c),
              hex: c.hex,
              disabled: picked.length >= MAX_COLORS && !picked.includes(c.id),
            }))}
            optionRender={(o) => (
              <span className="flex items-center gap-2">
                <ColorDot hex={o.data.hex} />
                <span className="min-w-0 flex-1 truncate">{o.data.label}</span>
                <span className="flex-none font-mono text-xs text-ink-tertiary uppercase">
                  {o.data.hex}
                </span>
              </span>
            )}
          />
        </Labeled>

        <Labeled
          className="min-w-60 flex-1"
          label={t('newProduct.sizes')}
          required
        >
          <Select
            mode="multiple"
            className="w-full"
            value={group.sizeIds}
            onChange={(next: number[]) =>
              onChange({
                ...group,
                sizeIds: sizes
                  .filter((s) => next.includes(s.id))
                  .map((s) => s.id),
              })
            }
            showSearch={{ optionFilterProp: 'label' }}
            placeholder={t('newProduct.pickSizes')}
            options={sizes.map((s) => ({ value: s.id, label: label(s) }))}
          />
        </Labeled>
      </div>
    </div>
  );
}
