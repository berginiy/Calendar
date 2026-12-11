import type { ThemeConfig } from 'antd'

/** Палитра OfficeFlow. Статусы везде одинаковы: офис — фиолетовый, удалёнка — синий, «не выбрано» — серый. */
export const palette = {
  ink: '#17212B',
  paper: '#F4F6F5',
  pine: '#1F6F5C',
  office: '#5B3FD1',
  remote: '#1F7AE0',
  muted: '#8A94A0',
  warn: '#B96A00',
  full: '#C93C3C',
}

export const appTheme: ThemeConfig = {
  token: {
    colorPrimary: palette.pine,
    colorInfo: palette.remote,
    colorSuccess: '#2E8B57',
    colorWarning: palette.warn,
    colorError: palette.full,
    colorLink: palette.pine,
    colorTextBase: palette.ink,
    colorBgLayout: palette.paper,
    borderRadius: 10,
    fontFamily: '"Segoe UI Variable Text", "Segoe UI", system-ui, -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif',
    fontSize: 14,
  },
  components: {
    Layout: { siderBg: palette.ink, headerBg: '#FFFFFF', bodyBg: palette.paper, headerPadding: '0 20px' },
    Menu: {
      darkItemBg: 'transparent',
      darkSubMenuItemBg: 'transparent',
      darkItemColor: '#B8C2CC',
      darkItemHoverBg: 'rgba(255,255,255,0.07)',
      darkItemHoverColor: '#FFFFFF',
      darkItemSelectedBg: palette.pine,
      darkItemSelectedColor: '#FFFFFF',
      darkGroupTitleColor: '#7D8895',
      itemBorderRadius: 8,
      itemHeight: 42,
    },
    Card: { borderRadiusLG: 14 },
    Button: { fontWeight: 500, controlHeight: 36 },
    Tabs: { titleFontSize: 15 },
  },
}
