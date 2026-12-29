<script setup lang="ts">
import { computed } from 'vue'
import RemoteAudioTrackPlayer from '@/features/calls/components/RemoteAudioTrackPlayer.vue'
import { useCallStore } from '@/features/calls/state/useCallStore'

const call = useCallStore()

interface AudioChannel {
  key: string
  track: MediaStreamTrack
  volume: number
  muted: boolean
}

const channels = computed<AudioChannel[]>(() => {
  const result: AudioChannel[] = []
  for (const [userId, tracks] of Object.entries(call.remoteAudioTracks)) {
    const pref = call.audioPref(userId)
    if (tracks.mic) {
      result.push({
        key: `${userId}:mic`,
        track: tracks.mic,
        volume: pref.micVolume,
        muted: pref.micMuted,
      })
    }
    if (tracks.presentation) {
      result.push({
        key: `${userId}:presentation`,
        track: tracks.presentation,
        volume: pref.presentationVolume,
        muted: pref.presentationMuted,
      })
    }
  }
  return result
})
</script>

<template>
  <div class="hidden" aria-hidden="true">
    <RemoteAudioTrackPlayer
      v-for="channel in channels"
      :key="channel.key"
      :track="channel.track"
      :volume="channel.volume"
      :muted="channel.muted"
    />
  </div>
</template>
