import { useMutation, useQueryClient } from '@tanstack/react-query';
import { App, Button } from 'antd';
import { AxiosError } from 'axios';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { Breadcrumbs } from '../../../layouts/Breadcrumbs';
import { canWrite } from '../../../shared/access';
import { DataCard, PageHeader } from '../../../shared/components/DataStates';
import { wireToday } from '../../../shared/dates';
import { useDisplayName } from '../../../shared/i18n/useDisplayName';
import { Icons } from '../../../shared/icons';
import { useAuthStore } from '../../auth/store/authStore';
import { productsApi, type ProvisionResult } from '../api/productsApi';
import { ProductDraftForm, lastStep } from '../components/ProductDraftForm';
import { provisionBody } from '../newProduct';
import { useProductDraft } from '../useProductDraft';

export function ProductCreatePage() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const label = useDisplayName();
  const role = useAuthStore((s) => s.user?.role);
  const mayWrite = canWrite('catalog', role);
  const mayPrice = canWrite('prices', role);

  const { draft, patch, step, setStep, variants, ready, halfPriced } = useProductDraft();

  const today = wireToday();

  const create = useMutation({
    mutationFn: (): Promise<ProvisionResult> =>
      productsApi.createWithVariants(
        provisionBody(draft, variants, today, mayPrice),
      ),
    onSuccess: ({ product }) => {
      void queryClient.invalidateQueries({ queryKey: ['products'] });
      void queryClient.invalidateQueries({ queryKey: ['variants'] });
      void queryClient.invalidateQueries({ queryKey: ['prices'] });
      message.success(t('products.created', { name: label(product) }));
      void navigate(`/products/${product.id}`, { replace: true });
    },
    onError: (error) => {
      const taken =
        error instanceof AxiosError && error.response?.status === 409;
      message.error(t(taken ? 'products.taken' : 'data.errBody'));
    },
  });

  const onLast = step === lastStep(mayPrice);

  return (
    <div>
      <Breadcrumbs className="mb-3" />
      <PageHeader title={t('products.newTitle')} />

      <DataCard>
        <div className="px-6 pt-4 pb-5">
          <ProductDraftForm
            draft={draft}
            onDraft={patch}
            step={step}
            onStep={setStep}
            mayPrice={mayPrice}
            ready={ready}
            variants={variants}
            halfPriced={halfPriced}
            showExtras
          />

          <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5">
            <Button
              disabled={create.isPending}
              onClick={() => void navigate('/products')}
            >
              {t('form.cancel')}
            </Button>
            {step > 0 && (
              <Button
                onClick={() => setStep(step - 1)}
                disabled={create.isPending}
              >
                {t('newProduct.back')}
              </Button>
            )}
            {mayWrite &&
              (!onLast ? (
                <Button
                  type="primary"
                  data-action="next"
                  disabled={!ready}
                  onClick={() => setStep(step + 1)}
                >
                  {t('newProduct.next')}
                </Button>
              ) : (
                <Button
                  type="primary"
                  data-action="create"
                  icon={<Icons.check size={16} />}
                  disabled={!ready || halfPriced.length > 0}
                  loading={create.isPending}
                  onClick={() => create.mutate()}
                >
                  {t('newProduct.create', { count: variants.length })}
                </Button>
              ))}
          </div>
        </div>
      </DataCard>
    </div>
  );
}