import { useLinkService } from '#layers/links/server/container';

export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('auth:user:deleting', async (event, userId) => {
    const linkService = await useLinkService(event);

    await linkService.purgeOwnerRedirects(userId);
  });
});
