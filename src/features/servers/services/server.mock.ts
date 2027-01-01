import { mockDelay } from '@/services/api'
import type { Guild, Server } from '@/features/servers/types/server.schema'

export const mockGuilds: Guild[] = [
  { id: 'home', slug: 'home', name: 'Home', short: 'H', active: false },
  { id: 'g1', slug: 'pixelforge', name: 'PixelForge', short: 'P', active: false },
  { id: 'g2', slug: 'lorekeepers', name: 'LoreKeepers', short: 'L', active: false },
  { id: 'arcadium', slug: 'arcadium', name: 'Arcadium', short: 'A', active: true },
  { id: 'g3', slug: 'nerdcave', name: 'NerdCave', short: 'N', active: false },
  { id: 'g4', slug: 'studyhub', name: 'StudyHub', short: 'S', active: false },
  { id: 'getamove', slug: 'getamove', name: 'GetAMove', short: 'G', active: false },
]

export const mockServer: Server = {
  id: 'arcadium',
  slug: 'arcadium',
  name: 'Arcadium',
  groups: [
    {
      id: 'top',
      label: '',
      channels: [
        { id: 'bot-adm', name: 'bot-adm', icon: 'hash', unread: false },
        { id: 'chat-adm', name: 'chat-adm', icon: 'hash', unread: false },
        { id: 'priv', name: 'Discussões Privadas', icon: 'volume', unread: false },
      ],
    },
    {
      id: 'servidor',
      label: 'SERVIDOR',
      channels: [
        { id: 'regras', name: 'regras', icon: 'hash', unread: false },
        { id: 'avisos', name: 'avisos', icon: 'hash', unread: false },
        { id: 'boas-vindas', name: 'boas-vindas', icon: 'hash', unread: false },
        { id: 'niveis', name: 'níveis', icon: 'hash', unread: false },
        { id: 'cargos', name: 'cargos', icon: 'hash', unread: false },
        { id: 'lembretes', name: 'lembretes', icon: 'hash', unread: false },
      ],
    },
    {
      id: 'home',
      label: 'HOME',
      channels: [
        { id: 'chat', name: 'chat', icon: 'hash', unread: false },
        { id: 'bot', name: 'bot', icon: 'hash', unread: false },
        { id: 'nerd', name: 'nerd', icon: 'hash', unread: false },
        { id: 'estudo', name: 'estudo', icon: 'hash', unread: false },
        { id: 'links', name: 'links', icon: 'hash', unread: false },
        { id: 'midia', name: 'mídia', icon: 'hash', unread: false, topic: 'Corta pra mim Persival, corta pra mim... Olha essas ibagens!' },
      ],
    },
  ],
}

export const serverService = {
  listGuilds() {
    return mockDelay(mockGuilds)
  },
  getServer(_id: string) {
    return mockDelay(mockServer)
  },
}
