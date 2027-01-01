import { describe, expect, it } from 'vitest'
import { tokenizeMessageLine } from './message-tokenizer'

describe('message-tokenizer', () => {
  it('detecta links http(s) e www transformando em href seguro', () => {
    const tokens = tokenizeMessageLine('Veja https://example.com/a?b=1 e www.hermes.dev')
    expect(tokens).toContainEqual({
      type: 'link',
      text: 'https://example.com/a?b=1',
      href: 'https://example.com/a?b=1',
    })
    expect(tokens).toContainEqual({
      type: 'link',
      text: 'www.hermes.dev',
      href: 'https://www.hermes.dev',
    })
  })

  it('remove pontuação final do link e preserva parênteses balanceados', () => {
    const tokens = tokenizeMessageLine('(https://example.com/foo). fim!')
    expect(tokens).toContainEqual({
      type: 'link',
      text: 'https://example.com/foo',
      href: 'https://example.com/foo',
    })
    expect(tokens.map((t) => t.text).join('')).toBe('(https://example.com/foo). fim!')
    const wiki = tokenizeMessageLine('https://en.wikipedia.org/wiki/Foo_(bar)')
    expect(wiki.find((t) => t.type === 'link')?.text).toBe(
      'https://en.wikipedia.org/wiki/Foo_(bar)',
    )
  })

  it('não transforma protocolos perigosos em link', () => {
    const tokens = tokenizeMessageLine('javascript:alert(1) e data:text/html,x')
    expect(tokens.every((t) => t.type === 'text')).toBe(true)
  })

  it('destaca @username somente com limite de palavra', () => {
    const tokens = tokenizeMessageLine('Oi @joao, fala com foo@bar.com')
    expect(tokens).toContainEqual({ type: 'mention', text: '@joao', username: 'joao' })
    expect(tokens.some((t) => t.type === 'mention' && t.username === 'bar')).toBe(false)
  })

  it('respeita usernames conhecidos quando a lista é fornecida', () => {
    const known = new Set(['joao'])
    const tokens = tokenizeMessageLine('Oi @joao e @desconhecido', { knownUsernames: known })
    expect(tokens.filter((t) => t.type === 'mention')).toEqual([
      { type: 'mention', text: '@joao', username: 'joao' },
    ])
    expect(tokens.map((t) => t.text).join('')).toBe('Oi @joao e @desconhecido')
  })

  it('mistura texto, menção e link sem perder caracteres', () => {
    const text = 'Fala @maria, olha https://example.com/x agora'
    const tokens = tokenizeMessageLine(text)
    expect(tokens.map((t) => t.text).join('')).toBe(text)
    expect(tokens.map((t) => t.type)).toEqual(['text', 'mention', 'text', 'link', 'text'])
  })
})
