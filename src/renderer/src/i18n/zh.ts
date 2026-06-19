const zh = {
  // Nav
  'nav.monitors': '关键词监听',
  'nav.aitasks': 'AI 定时任务',
  'nav.briefings': '简报库',
  'nav.rules': '规则引擎',
  'nav.feeds': '订阅源',
  'nav.tags': '标签',
  'nav.newFolder': '新建文件夹',
  'nav.addFeed': '添加订阅源',

  // Views
  'view.all': '全部',
  'view.unread': '未读',
  'view.starred': '星标',
  'view.saved': '稍后读',
  'view.today': '今日',

  // TopBar
  'topbar.search': '搜索文章…',
  'topbar.refresh': '刷新全部',
  'topbar.chat': 'AI 聊天',
  'topbar.settings': '设置',
  'topbar.command': '命令面板',

  // Reader
  'reader.empty': '选择一篇文章开始阅读',
  'reader.summary': 'AI 总结',
  'reader.translate': '翻译',
  'reader.fulltext': '全文抓取',
  'reader.star': '收藏',
  'reader.save': '稍后读',
  'reader.markUnread': '标为未读',

  // Settings
  'settings.title': '设置',
  'settings.ai': 'AI 服务',
  'settings.appearance': '外观',
  'settings.reading': '阅读偏好',
  'settings.fetch': '抓取设置',
  'settings.system': '系统',
  'settings.about': '关于',

  // General
  'general.save': '保存',
  'general.cancel': '取消',
  'general.close': '关闭',
  'general.confirm': '确认',
  'general.delete': '删除',
  'general.edit': '编辑',
  'general.loading': '加载中…',
  'general.noData': '暂无数据',
  'general.success': '操作成功',
  'general.error': '操作失败',

  // Feed
  'feed.edit': '编辑订阅源',
  'feed.refresh': '立即刷新',
  'feed.copyUrl': '复制 URL',
  'feed.delete': '删除',
  'feed.mute': '静音（暂停抓取）',
  'feed.autoSummarize': '自动总结',

  // Error
  'error.title': '应用出现异常',
  'error.reload': '重新加载',

  // About
  'about.version': '版本',
  'about.checkUpdate': '检查更新',
  'about.noUpdate': '已是最新版本'
} as const

export default zh
export type I18nKey = keyof typeof zh
