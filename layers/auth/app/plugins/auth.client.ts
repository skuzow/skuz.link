export default defineNuxtPlugin(async (nuxtApp) => {
  const isRenderedWithoutSession =
    Boolean(nuxtApp.payload.prerenderedAt) || Boolean(nuxtApp.payload.isCached);

  const fetchSessionAfterHydration = () =>
    nuxtApp.hook('app:mounted', async () => {
      await useAuth().fetchSession();
    });

  if (!nuxtApp.payload.serverRendered) {
    await useAuth().fetchSession();
  } else if (isRenderedWithoutSession) {
    fetchSessionAfterHydration();
  }
});
