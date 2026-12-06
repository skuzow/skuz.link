import { getAuthSession } from '#layers/auth/server/current-user';

const installLazySessionGetter = defineEventHandler((event) => {
  event.context.getAuthSession = () => getAuthSession(event);
});

export default installLazySessionGetter;
