<script lang="ts" setup>
const { isAuthenticated } = useAuth();

const { isOpen } = useAuthSettings();
</script>

<template>
  <UiTooltipProvider v-if="isAuthenticated">
    <UiDialog v-model:open="isOpen">
      <AuthSettingsContent />
    </UiDialog>
  </UiTooltipProvider>
</template>
