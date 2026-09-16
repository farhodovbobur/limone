import { useMutation, useQueryClient } from '@tanstack/react-query';
import { App, Alert, Button, Modal } from 'antd';
import { AxiosError } from 'axios';
import { useTranslation } from 'react-i18next';
import { canWrite } from '../../../shared/access';
import { Icons } from '../../../shared/icons';
import { useAuthStore } from '../../auth/store/authStore';
import {
  productsApi,
  type ProvisionResult,
} from '../../catalog/api/productsApi';
import {
  ProductDraftForm,
  lastStep,
} from '../../catalog/components/ProductDraftForm';
import { provisionBody } from '../../catalog/newProduct';
import { useProductDraft } from '../../catalog/useProductDraft';

export type CreatedProduct = ProvisionResult;

export function NewProductModal({
  scannedCode,
  initialName,
  date,
  onClose,
  onCreated,
}: {
  scannedCode: string | null;
  initialName: string;
  date: string;
  onClose: () => void;
  onCreated: (result: CreatedProduct) => void;
}) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const role = useAuthStore((s) => s.user?.role);
  const mayPrice = canWrite('prices', role);

  const { draft, patch, step, setStep, variants, ready, halfPriced } =
    useProductDraft({
      scannedCode,
      name: initialName,
    });

  const create = useMutation({
    mutationFn: (): Promise<CreatedProduct> =>
      productsApi.createWithVariants(
        provisionBody(draft, variants, date, mayPrice),
      ),
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: ['products'] });
      void queryClient.invalidateQueries({ queryKey: ['variants'] });
      void queryClient.invalidateQueries({ queryKey: ['prices'] });
      onCreated(result);
    },
    onError: (error) => {
      const taken =
        error instanceof AxiosError && error.response?.status === 409;
      message.error(t(taken ? 'products.taken' : 'data.errBody'));
    },
  });

  const onLast = step === lastStep(mayPrice);

  return (
    <Modal
      open
      width={920}
      onCancel={create.isPending ? undefined : onClose}
      mask={{ closable: !create.isPending }}
      title={t('newProduct.title')}
      footer={
        <div className="flex flex-wrap items-center justify-end gap-3">
          {step > 0 && (
            <Button
              onClick={() => setStep(step - 1)}
              disabled={create.isPending}
            >
              {t('newProduct.back')}
            </Button>
          )}
          {!onLast ? (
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
          )}
        </div>
      }
    >
      <ProductDraftForm
        draft={draft}
        onDraft={patch}
        step={step}
        onStep={setStep}
        mayPrice={mayPrice}
        ready={ready}
        variants={variants}
        halfPriced={halfPriced}
        banner={
          scannedCode && (
            <Alert
              type="warning"
              showIcon
              title={t('newProduct.fromScan', { code: scannedCode })}
            />
          )
        }
      />
    </Modal>
  );
}
