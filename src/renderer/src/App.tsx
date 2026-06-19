import { useEffect } from 'react'
import { useStore } from './store'
import { setLang } from './i18n'
import Sidebar from './components/Sidebar'
import ArticleList from './components/ArticleList'
import Reader from './components/Reader'
import SettingsPanel from './components/SettingsPanel'
import CommandPalette from './components/CommandPalette'
import AddFeedModal from './components/AddFeedModal'
import AIChat from './components/AIChat'
import MonitorPanel from './components/MonitorPanel'
import AITaskPanel from './components/AITaskPanel'
import BriefingPanel from './components/BriefingPanel'
import RulePanel from './components/RulePanel'
import DailyPicksPanel from './components/DailyPicksPanel'
import ReadingStatsPanel from './components/ReadingStatsPanel'
import TopicTrackerPanel from './components/TopicTrackerPanel'
import DuplicatePanel from './components/DuplicatePanel'
import DiversityPanel from './components/DiversityPanel'
import WeeklyReportPanel from './components/WeeklyReportPanel'
import SmartNotesPanel from './components/SmartNotesPanel'
import RadarPanel from './components/RadarPanel'
import KnowledgeGraphPanel from './components/KnowledgeGraphPanel'
import TrendPanel from './components/TrendPanel'
import ROIPanel from './components/ROIPanel'
import TeamSpacePanel from './components/TeamSpacePanel'
import Toasts from './components/Toasts'
import TopBar from './components/TopBar'
import UpgradeModal from './components/UpgradeModal'

export default function App(): JSX.Element {
  const { init, settings, showCommandPalette, showAddFeed, panel, sidebarCollapsed } = useStore()

  useEffect(() => {
    init()
  }, [])

  // Apply language
  useEffect(() => {
    if (settings?.uiLanguage) setLang(settings.uiLanguage)
  }, [settings?.uiLanguage])

  // Apply theme class
  useEffect(() => {
    const root = document.documentElement
    root.classList.remove('theme-dark', 'theme-sepia')
    if (settings?.theme === 'dark') root.classList.add('theme-dark')
    else if (settings?.theme === 'sepia') root.classList.add('theme-sepia')
    else if (settings?.theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)')
      const apply = (): void => {
        root.classList.toggle('theme-dark', mq.matches)
      }
      apply()
      mq.addEventListener('change', apply)
      return () => mq.removeEventListener('change', apply)
    }
    return undefined
  }, [settings?.theme])

  // Global keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent): void => {
      if (e.key === 'k' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault()
        useStore.setState((s) => ({ showCommandPalette: !s.showCommandPalette }))
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  const rightPanel = (): JSX.Element => {
    switch (panel) {
      case 'settings':
        return <SettingsPanel />
      case 'monitors':
        return <MonitorPanel />
      case 'aitasks':
        return <AITaskPanel />
      case 'briefings':
        return <BriefingPanel />
      case 'rules':
        return <RulePanel />
      case 'chat':
        return <AIChat />
      case 'dailyPicks':
        return <DailyPicksPanel />
      case 'readingStats':
        return <ReadingStatsPanel />
      case 'topicTracker':
        return <TopicTrackerPanel />
      case 'duplicates':
        return <DuplicatePanel />
      case 'diversity':
        return <DiversityPanel />
      case 'weeklyReport':
        return <WeeklyReportPanel />
      case 'smartNotes':
        return <SmartNotesPanel />
      case 'radar':
        return <RadarPanel />
      case 'knowledgeGraph':
        return <KnowledgeGraphPanel />
      case 'trend':
        return <TrendPanel />
      case 'roi':
        return <ROIPanel />
      case 'teamSpace':
        return <TeamSpacePanel />
      default:
        return <Reader />
    }
  }

  return (
    <div
      className="flex flex-col h-screen"
      style={{ background: 'var(--color-bg)', color: 'var(--color-text)' }}
    >
      <TopBar />
      <div className="flex flex-1 overflow-hidden">
        {!sidebarCollapsed && (
          <div className="sidebar-transition animate-slide-in-right">
            <Sidebar />
          </div>
        )}
        {panel === 'reader' && <ArticleList />}
        <div className="flex-1 overflow-hidden" key={panel}>
          <div className="h-full panel-content">{rightPanel()}</div>
        </div>
      </div>
      {showCommandPalette && <CommandPalette />}
      {showAddFeed && <AddFeedModal />}
      <UpgradeModal />
      <Toasts />
    </div>
  )
}
