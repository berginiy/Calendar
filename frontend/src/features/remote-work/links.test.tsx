import { render, screen } from '@testing-library/react'
import { isHttpUrl } from './url'
import { SafeLinks } from './links'

describe('isHttpUrl', () => {
  it('принимает только http и https', () => {
    expect(isHttpUrl('https://jira.example.com/browse/A-1')).toBe(true)
    expect(isHttpUrl('http://example.com')).toBe(true)
    for (const bad of ['javascript:alert(1)', 'ftp://example.com', 'data:text/html;base64,AAA', 'example.com', 'https://a b', '']) {
      expect(isHttpUrl(bad)).toBe(false)
    }
  })
})

describe('SafeLinks', () => {
  it('делает безопасные ссылки кликабельными и открывает их в новой вкладке', () => {
    render(<SafeLinks links={['https://jira.example.com/browse/A-1']} />)
    const a = screen.getByRole('link', { name: 'https://jira.example.com/browse/A-1' })
    expect(a).toHaveAttribute('target', '_blank')
    expect(a).toHaveAttribute('rel', expect.stringContaining('noopener'))
  })

  it('небезопасные значения показывает как текст без ссылки', () => {
    render(<SafeLinks links={['javascript:alert(1)']} />)
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(screen.getByText('javascript:alert(1)')).toBeInTheDocument()
  })
})
