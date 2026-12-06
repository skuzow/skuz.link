export const cronTaskConfig = (cron: string, task: string) => ({
  experimental: { tasks: true },
  scheduledTasks: { [cron]: [task] },
  // why: Nitro runs a task only when the firing Cron Trigger carries exactly its schedule, so the trigger and the task share this value
  cloudflare: { wrangler: { triggers: { crons: [cron] } } }
});
