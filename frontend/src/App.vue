<template>
  <RouterView v-slot="{ Component }">
    <component :is="Component" />
  </RouterView>
  <ToastContainer />
  <SelectionShare />
</template>

<script setup lang="ts">
import ToastContainer from '@/components/common/ToastContainer.vue'
import SelectionShare from '@/components/blog/SelectionShare.vue'
</script>
