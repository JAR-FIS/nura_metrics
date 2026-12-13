import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { StickyBreadcrumbBar } from '@/components/layout/StickyBreadcrumbBar';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { EntryForm, type EntryFormSubmitPayload } from '@/features/entries/EntryForm';
import { mapEntryApiError } from '@/features/entries/entry-helpers';
import { apiClient } from '@/lib/api';

export function NewEntryPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);

  const metaQuery = useQuery({
    queryKey: ['meta'],
    queryFn: () => apiClient.getMeta(),
  });

  const createMutation = useMutation({
    mutationFn: (payload: EntryFormSubmitPayload) => apiClient.createEntry(payload),
    onSuccess: async (res) => {
      await queryClient.invalidateQueries({ queryKey: ['entries'] });
      queryClient.setQueryData(['entry', res.entry.id], {
        isDevelopmentPreview: res.isDevelopmentPreview,
        dataSource: res.dataSource,
        entry: res.entry,
        mon04Warning: res.mon04Warning,
      });
      navigate(`/app/entri/${res.entry.id}`, {
        replace: true,
        state: {
          successNotice: t('entries.createSuccess', { name: res.entry.nama }),
          mon04Warning: res.mon04Warning,
        },
      });
    },
    onError: (err) => {
      setServerError(mapEntryApiError(err, t));
    },
  });

  return (
    <div>
      <StickyBreadcrumbBar
        backTo="/app/entri"
        items={[
          { label: t('nav.dashboard'), to: '/app' },
          { label: t('nav.entries'), to: '/app/entri' },
          { label: t('pages.newEntryTitle') },
        ]}
      />

      <div className="space-y-6 lg:space-y-7">
        <div className="space-y-1.5">
          <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-[1.75rem]">
            {t('pages.newEntryTitle')}
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {t('pages.newEntrySubtitle')}
          </p>
        </div>

        {metaQuery.isLoading ? (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <div className="space-y-4 xl:col-span-7">
              <Skeleton className="h-64 w-full rounded-lg" />
              <Skeleton className="h-40 w-full rounded-lg" />
            </div>
            <div className="xl:col-span-5">
              <Skeleton className="h-96 w-full rounded-lg" />
            </div>
          </div>
        ) : metaQuery.isError ? (
          <Card className="rounded-lg border-error/30 bg-surface shadow-sm">
            <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-[10px] border border-error/25 bg-error-container text-error">
                <AlertCircle className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <p className="font-display text-sm font-semibold text-foreground">
                  {t('common.errorTitle')}
                </p>
                <p className="text-xs text-muted-foreground">{t('common.errorDescription')}</p>
              </div>
              <Button variant="outline" size="sm" onClick={() => metaQuery.refetch()}>
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{t('common.retry')}</span>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <EntryForm
            mode="create"
            activeBrands={metaQuery.data?.brands ?? []}
            activeCategories={metaQuery.data?.categories ?? []}
            activeOptions={metaQuery.data?.options ?? []}
            isSubmitting={createMutation.isPending}
            serverError={serverError}
            onSubmit={(payload) => {
              setServerError(null);
              createMutation.mutate(payload);
            }}
            onCancel={() => navigate('/app/entri')}
          />
        )}
      </div>
    </div>
  );
}
