<script setup lang="ts">
import { RouterView } from 'vue-router'
import UserProfileModal from '@/features/profile/components/UserProfileModal.vue'
</script>

<template>
  <RouterView />
  <UserProfileModal />
</template>
