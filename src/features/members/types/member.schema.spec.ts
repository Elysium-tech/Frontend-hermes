import { describe, it, expect } from 'vitest'
import {
  ASSIGNABLE_ROLES,
  groupMembers,
  mapBackendMemberList,
  roleLabel,
  roleRank,
  type BackendMember,
} from './member.schema'

describe('member.schema — papéis RBAC', () => {
  it('traduz papéis do backend para labels em pt-BR', () => {
    expect(roleLabel('OWNER')).toBe('Dono')
    expect(roleLabel('ADMIN')).toBe('Administrador')
    expect(roleLabel('MODERATOR')).toBe('Moderador')
    expect(roleLabel('MEMBER')).toBe('Membro')
  })

  it('ordena hierarquia OWNER > ADMIN > MODERATOR > MEMBER', () => {
    expect(roleRank('OWNER')).toBeGreaterThan(roleRank('ADMIN'))
    expect(roleRank('ADMIN')).toBeGreaterThan(roleRank('MODERATOR'))
    expect(roleRank('MODERATOR')).toBeGreaterThan(roleRank('MEMBER'))
    expect(roleRank('desconhecido')).toBe(roleRank('MEMBER'))
    expect(ASSIGNABLE_ROLES).not.toContain('OWNER')
  })

  it('exibe o papel vindo do backend (GuildMember) em vez de valor fixo', () => {
    const backend: BackendMember[] = [
      { userId: 'u-1', role: 'ADMIN', displayName: 'Ada', status: null },
      { userId: 'u-2', role: 'MEMBER', displayName: 'Carla', status: null },
    ]
    const mapped = mapBackendMemberList(backend)

    expect(mapped.map((m) => [m.id, m.role, m.roleLabel])).toEqual([
      ['u-1', 'ADMIN', 'Administrador'],
      ['u-2', 'MEMBER', 'Membro'],
    ])

    const groups = groupMembers(mapped)
    expect(groups.map((g) => g.label)).toEqual(['Administrador', 'Membro'])
  })

  it('normaliza papel em minúsculas e faz fallback para MEMBER', () => {
    const mapped = mapBackendMemberList([
      { userId: 'u-1', role: 'moderator', displayName: 'Mod' },
      { userId: 'u-2', role: '', displayName: 'Sem papel' },
    ])
    expect(mapped.map((m) => m.role)).toEqual(['MODERATOR', 'MEMBER'])
  })
})
