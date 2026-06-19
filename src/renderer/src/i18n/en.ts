import type { I18nKey } from './zh'

const en: Record<I18nKey, string> = {
  // Nav
  'nav.monitors': 'Keyword Monitors',
  'nav.aitasks': 'AI Scheduled Tasks',
  'nav.briefings': 'Briefings',
  'nav.rules': 'Rule Engine',
  'nav.feeds': 'Feeds',
  'nav.tags': 'Tags',
  'nav.newFolder': 'New Folder',
  'nav.addFeed': 'Add Feed',

  // Views
  'view.all': 'All',
  'view.unread': 'Unread',
  'view.starred': 'Starred',
  'view.saved': 'Read Later',
  'view.today': 'Today',

  // TopBar
  'topbar.search': 'Search articles…',
  'topbar.refresh': 'Refresh All',
  'topbar.chat': 'AI Chat',
  'topbar.settings': 'Settings',
  'topbar.command': 'Command Palette',

  // Reader
  'reader.empty': 'Select an article to start reading',
  'reader.summary': 'AI Summary',
  'reader.translate': 'Translate',
  'reader.fulltext': 'Fetch Full Text',
  'reader.star': 'Star',
  'reader.save': 'Read Later',
  'reader.markUnread': 'Mark Unread',

  // Settings
  'settings.title': 'Settings',
  'settings.ai': 'AI Service',
  'settings.appearance': 'Appearance',
  'settings.reading': 'Reading Preferences',
  'settings.fetch': 'Fetch Settings',
  'settings.system': 'System',
  'settings.about': 'About',

  // General
  'general.save': 'Save',
  'general.cancel': 'Cancel',
  'general.close': 'Close',
  'general.confirm': 'Confirm',
  'general.delete': 'Delete',
  'general.edit': 'Edit',
  'general.loading': 'Loading…',
  'general.noData': 'No data',
  'general.success': 'Success',
  'general.error': 'Error',

  // Feed
  'feed.edit': 'Edit Feed',
  'feed.refresh': 'Refresh Now',
  'feed.copyUrl': 'Copy URL',
  'feed.delete': 'Delete',
  'feed.mute': 'Mute (pause fetching)',
  'feed.autoSummarize': 'Auto Summarize',

  // Error
  'error.title': 'Application Error',
  'error.reload': 'Reload',

  // About
  'about.version': 'Version',
  'about.checkUpdate': 'Check for Updates',
  'about.noUpdate': 'Already up to date'
}

export default en
