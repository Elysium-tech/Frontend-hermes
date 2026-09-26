<script setup lang="ts">
import LandingNavbar from '@/features/landing/components/LandingNavbar.vue'
import HeroSection from '@/features/landing/components/HeroSection.vue'
import FeatureGrid from '@/features/landing/components/FeatureGrid.vue'
import CTASection from '@/features/landing/components/CTASection.vue'
</script>

<template>
  <div class="bg-background text-foreground min-h-screen">
    <LandingNavbar />
    <main>
      <HeroSection />
      <FeatureGrid />
      <CTASection />
    </main>
  </div>
</template>
