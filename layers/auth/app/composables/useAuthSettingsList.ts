interface BetterAuthListResult<T> {
  data: T[] | null;
  error: { message?: string } | null;
}

export const useAuthSettingsList = <T>(
  key: string,
  load: () => Promise<BetterAuthListResult<T>>
) => {
  const {
    status,
    error,
    refresh,
    data: items
  } = useLazyAsyncData(key, async () => {
    const { data, error } = await load();
    if (error) throw new Error(error.message);

    return data ?? [];
  });

  const isLoading: ComputedRef<boolean> = computed(
    () => !items.value && !error.value
  );

  const isFailed: ComputedRef<boolean> = computed(() => !!error.value);

  const isRetrying: ComputedRef<boolean> = computed(
    () => isFailed.value && status.value === 'pending'
  );

  const count: ComputedRef<number | undefined> = computed(() =>
    isFailed.value ? undefined : items.value?.length
  );

  return { items, count, isLoading, isFailed, isRetrying, refresh };
};
