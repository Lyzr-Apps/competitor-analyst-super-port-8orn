'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import {
  HiOutlineSearch,
  HiOutlineDocumentReport,
  HiOutlineTrendingUp,
  HiOutlineChartBar,
  HiOutlineLightBulb,
  HiOutlineUsers,
  HiOutlineBriefcase,
  HiOutlineDeviceMobile,
  HiOutlineChatAlt2,
  HiOutlineClipboardList,
  HiOutlineRefresh,
  HiOutlineTrash,
  HiOutlineClock,
  HiOutlineCheckCircle,
  HiOutlineExclamationCircle,
} from 'react-icons/hi'
import {
  FiPlus,
  FiDownload,
  FiChevronDown,
  FiChevronRight,
  FiChevronLeft,
  FiClock,
  FiTarget,
  FiMenu,
  FiX,
  FiArrowLeft,
  FiActivity,
  FiFileText,
  FiSettings,
  FiHome,
  FiLoader,
  FiCheck,
  FiAlertTriangle,
} from 'react-icons/fi'
import { BiAnalyse } from 'react-icons/bi'

// --- Constants ---

const MANAGER_AGENT_ID = '69968eafe5ba136adcb0cc64'
const REPORT_AGENT_ID = '69968ebe4b3096308a00c830'
const LS_KEY = 'competitor_intel_analyses'

// --- Types ---

interface CompetitorComparison {
  name: string
  features: string
  pricing: string
  positioning: string
  strengths: string
  weaknesses: string
}

interface FeatureGap {
  feature: string
  your_product: string
  competitors_status: string
  priority: string
}

interface CustomerSentiment {
  competitor: string
  sentiment: string
  key_feedback: string
}

interface StrategicOpportunity {
  opportunity: string
  rationale: string
  priority: string
}

interface AnalysisData {
  executive_summary?: string
  competitor_comparison?: CompetitorComparison[]
  feature_gaps?: FeatureGap[]
  market_trends?: string
  customer_sentiment?: CustomerSentiment[]
  strategic_opportunities?: StrategicOpportunity[]
  hiring_signals?: string
  app_store_insights?: string
}

interface SavedAnalysis {
  id: string
  competitors: string[]
  focusAreas: string[]
  context: string
  data: AnalysisData
  date: string
  reportUrl?: string
}

// --- Helpers ---

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 9)
}

function safeParseResult(result: any): AnalysisData | null {
  let data = result?.response?.result
  if (!data) {
    if (result?.raw_response) {
      try { return JSON.parse(result.raw_response) } catch (e) { /* ignore */ }
    }
    return null
  }
  if (typeof data === 'string') {
    try { data = JSON.parse(data) } catch (e) { return { executive_summary: data } }
  }
  return data as AnalysisData
}

function loadAnalyses(): SavedAnalysis[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function saveAnalyses(analyses: SavedAnalysis[]) {
  if (typeof window === 'undefined') return
  localStorage.setItem(LS_KEY, JSON.stringify(analyses))
}

function getPriorityColor(priority: string): string {
  const p = (priority ?? '').toLowerCase()
  if (p.includes('high') || p.includes('critical')) return 'bg-red-100 text-red-700 border-red-200'
  if (p.includes('medium') || p.includes('moderate')) return 'bg-amber-100 text-amber-700 border-amber-200'
  if (p.includes('low')) return 'bg-emerald-100 text-emerald-700 border-emerald-200'
  return 'bg-gray-100 text-gray-700 border-gray-200'
}

function getSentimentColor(sentiment: string): string {
  const s = (sentiment ?? '').toLowerCase()
  if (s.includes('positive') || s.includes('good') || s.includes('strong')) return 'bg-emerald-100 text-emerald-700 border-emerald-200'
  if (s.includes('negative') || s.includes('poor') || s.includes('weak')) return 'bg-red-100 text-red-700 border-red-200'
  if (s.includes('mixed') || s.includes('neutral')) return 'bg-amber-100 text-amber-700 border-amber-200'
  return 'bg-blue-100 text-blue-700 border-blue-200'
}

function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr)
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  } catch {
    return dateStr
  }
}

// --- Markdown Renderer ---

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">{part}</strong>
    ) : (
      <span key={i}>{part}</span>
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-semibold text-sm mt-3 mb-1 text-foreground">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-semibold text-base mt-3 mb-1 text-foreground">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-bold text-lg mt-4 mb-2 text-foreground">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm text-foreground/80">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm text-foreground/80">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm text-foreground/80 leading-relaxed">{formatInline(line)}</p>
      })}
    </div>
  )
}

// --- Sample Data ---

const SAMPLE_ANALYSIS: AnalysisData = {
  executive_summary: "## Competitive Landscape Overview\n\nThe project management software market is experiencing significant transformation. **Asana** leads in enterprise adoption with robust workflow automation, while **Monday.com** dominates mid-market with superior UX. **ClickUp** is the fastest-growing challenger, leveraging aggressive pricing and rapid feature releases.\n\n### Key Takeaways\n- Feature parity is increasing across top competitors\n- AI-powered automation is the primary battleground for 2025\n- Customer sentiment favors platforms with better onboarding experiences\n- Pricing pressure is mounting from newer entrants",
  competitor_comparison: [
    { name: 'Asana', features: 'Workflow Builder, Goals, Portfolios, Timeline, Forms, Rules Engine', pricing: '$10.99-$30.49/user/month', positioning: 'Enterprise work management platform', strengths: 'Strong integrations ecosystem, excellent enterprise features, reliable uptime', weaknesses: 'Steep learning curve, limited free tier, complex pricing' },
    { name: 'Monday.com', features: 'Work OS, Dashboards, Automations, Integrations, Docs, Workforms', pricing: '$9-$19/user/month', positioning: 'Visual work operating system for teams of all sizes', strengths: 'Intuitive UI, strong visual tools, excellent onboarding', weaknesses: 'Gets expensive at scale, limited advanced project management, automation caps' },
    { name: 'ClickUp', features: 'Everything App, Docs, Whiteboards, Goals, Time Tracking, AI', pricing: '$7-$12/user/month', positioning: 'All-in-one productivity platform replacing multiple tools', strengths: 'Aggressive pricing, rapid feature development, comprehensive free tier', weaknesses: 'Performance issues, feature overload, inconsistent UX' },
  ],
  feature_gaps: [
    { feature: 'AI Task Prioritization', your_product: 'Basic implementation', competitors_status: 'Asana & ClickUp have advanced AI sorting', priority: 'High' },
    { feature: 'Native Time Tracking', your_product: 'Not available', competitors_status: 'ClickUp offers built-in, Monday has add-on', priority: 'Medium' },
    { feature: 'Whiteboard Collaboration', your_product: 'Third-party integration only', competitors_status: 'ClickUp and Monday have native whiteboards', priority: 'Medium' },
    { feature: 'Custom Workflow Automation', your_product: 'Limited templates', competitors_status: 'All competitors offer advanced custom rules', priority: 'High' },
    { feature: 'Resource Management', your_product: 'Basic capacity view', competitors_status: 'Asana has advanced portfolio-level resource planning', priority: 'Low' },
  ],
  market_trends: "## Market Intelligence\n\n### AI Integration Acceleration\nAll major competitors are investing heavily in AI capabilities. **Asana** launched AI Studio for custom workflows, **Monday.com** introduced AI assistants for data analysis, and **ClickUp** released ClickUp Brain as an integrated AI layer.\n\n### Consolidation Trend\nTeams are seeking to reduce tool sprawl. Platforms offering docs, chat, and project management in one place are gaining market share. The average team uses 4.7 project management tools -- down from 6.2 in 2023.\n\n### Pricing Pressure\nNew entrants and open-source alternatives are putting downward pressure on pricing. **Linear** and **Height** are capturing developer-focused segments with simpler pricing models.",
  customer_sentiment: [
    { competitor: 'Asana', sentiment: 'Positive', key_feedback: 'Users praise reliability and enterprise features but frequently cite complexity and cost as concerns. NPS: 42.' },
    { competitor: 'Monday.com', sentiment: 'Mixed', key_feedback: 'Strong praise for visual interface and ease of use. Complaints center on pricing at scale and limited advanced features. NPS: 38.' },
    { competitor: 'ClickUp', sentiment: 'Mixed', key_feedback: 'Users love the value proposition and feature breadth but report performance issues and steep learning curve. NPS: 31.' },
  ],
  strategic_opportunities: [
    { opportunity: 'AI-First Differentiation', rationale: 'Competitors are adding AI as features. Building AI as a core platform capability could create lasting differentiation.', priority: 'High' },
    { opportunity: 'SMB Pricing Strategy', rationale: 'Gap exists between free tiers and enterprise pricing. A competitive mid-tier plan could capture the 50-200 employee segment.', priority: 'High' },
    { opportunity: 'Developer Experience', rationale: 'Linear and Height are winning developers. A robust API and CLI tool could recapture this segment.', priority: 'Medium' },
    { opportunity: 'Vertical Solutions', rationale: 'No competitor offers strong vertical-specific templates for healthcare, legal, or construction. First-mover advantage available.', priority: 'Medium' },
  ],
  hiring_signals: "## Hiring Signals Analysis\n\n### Asana\n- **47 open engineering roles** with heavy emphasis on AI/ML positions\n- Hiring for VP of Enterprise Sales indicates upmarket push\n- 12 security engineering roles suggest compliance focus\n\n### Monday.com\n- **63 open roles** across all departments\n- Significant hiring in Developer Platform team (API expansion)\n- New CRM division hiring suggests product expansion beyond project management\n\n### ClickUp\n- **28 open roles** (reduced from 85 six months ago)\n- Focus on quality engineering and performance roles\n- Hiring in mobile development suggests mobile app improvements coming",
  app_store_insights: "## App Store Performance\n\n### iOS App Store Ratings\n- **Asana**: 4.6/5 (124K ratings) - Stable, praised for reliability\n- **Monday.com**: 4.7/5 (89K ratings) - Highest rated, praised for UX\n- **ClickUp**: 4.3/5 (45K ratings) - Lower due to performance complaints\n\n### Google Play Ratings\n- **Asana**: 4.4/5 - Consistent, mature mobile experience\n- **Monday.com**: 4.5/5 - Strong mobile-first approach\n- **ClickUp**: 3.9/5 - Frequent complaints about crashes and sync issues\n\n### Key Observations\n- Monday.com leads in mobile satisfaction\n- ClickUp mobile is a significant weakness\n- All competitors are investing in offline-first capabilities",
}

const SAMPLE_SAVED: SavedAnalysis = {
  id: 'sample-1',
  competitors: ['Asana', 'Monday.com', 'ClickUp'],
  focusAreas: ['Features & Pricing', 'Customer Sentiment', 'News & Strategy', 'Hiring Signals', 'App Store Presence'],
  context: 'Focus on project management market position and AI capabilities',
  data: SAMPLE_ANALYSIS,
  date: new Date(Date.now() - 86400000 * 2).toISOString(),
}

// --- Sub-components ---

const FOCUS_AREAS = [
  { key: 'features_pricing', label: 'Features & Pricing', icon: HiOutlineChartBar },
  { key: 'customer_sentiment', label: 'Customer Sentiment', icon: HiOutlineChatAlt2 },
  { key: 'news_strategy', label: 'News & Strategy', icon: HiOutlineTrendingUp },
  { key: 'hiring_signals', label: 'Hiring Signals', icon: HiOutlineBriefcase },
  { key: 'app_store', label: 'App Store Presence', icon: HiOutlineDeviceMobile },
]

const LOADING_STEPS = [
  'Researching competitor websites...',
  'Analyzing customer reviews...',
  'Scanning news and press...',
  'Reviewing job postings...',
  'Checking app store data...',
  'Synthesizing findings...',
]

function AccordionSection({ title, icon, children, defaultOpen = false }: { title: string; icon: React.ReactNode; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="rounded-xl border border-border bg-card shadow-sm overflow-hidden transition-all duration-200">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-3 px-6 py-4 text-left hover:bg-secondary/50 transition-colors duration-150"
      >
        <span className="text-primary">{icon}</span>
        <span className="flex-1 font-semibold text-sm text-card-foreground">{title}</span>
        {open ? <FiChevronDown className="w-4 h-4 text-muted-foreground" /> : <FiChevronRight className="w-4 h-4 text-muted-foreground" />}
      </button>
      {open && (
        <div className="px-6 pb-5 border-t border-border/50">
          <div className="pt-4">{children}</div>
        </div>
      )}
    </div>
  )
}

function PriorityBadge({ priority }: { priority: string }) {
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${getPriorityColor(priority)}`}>
      {priority}
    </span>
  )
}

function SentimentBadge({ sentiment }: { sentiment: string }) {
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${getSentimentColor(sentiment)}`}>
      {sentiment}
    </span>
  )
}

function LoadingProgress({ step }: { step: number }) {
  const progressPct = Math.round(((step + 1) / LOADING_STEPS.length) * 100)
  return (
    <div className="flex flex-col items-center justify-center py-20 px-8">
      <div className="w-full max-w-md space-y-8">
        <div className="flex items-center justify-center">
          <div className="relative">
            <div className="w-16 h-16 rounded-full border-4 border-primary/20 flex items-center justify-center">
              <BiAnalyse className="w-8 h-8 text-primary animate-spin" />
            </div>
          </div>
        </div>
        <div className="text-center space-y-2">
          <h3 className="text-lg font-semibold text-foreground">Analyzing Competitors</h3>
          <p className="text-sm text-muted-foreground">{LOADING_STEPS[step]}</p>
        </div>
        <div className="space-y-2">
          <div className="w-full h-2.5 bg-secondary rounded-full overflow-hidden">
            <div
              className="h-full bg-primary rounded-full transition-all duration-500 ease-out"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <p className="text-xs text-muted-foreground text-center">{progressPct}% complete</p>
        </div>
        <div className="space-y-2">
          {LOADING_STEPS.map((s, i) => (
            <div key={i} className={`flex items-center gap-2 text-xs transition-opacity duration-300 ${i <= step ? 'opacity-100' : 'opacity-30'}`}>
              {i < step ? (
                <HiOutlineCheckCircle className="w-4 h-4 text-primary flex-shrink-0" />
              ) : i === step ? (
                <FiLoader className="w-4 h-4 text-primary animate-spin flex-shrink-0" />
              ) : (
                <div className="w-4 h-4 rounded-full border border-muted-foreground/30 flex-shrink-0" />
              )}
              <span className={i <= step ? 'text-foreground' : 'text-muted-foreground'}>{s}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function AnalysisResultsView({
  data,
  competitors,
  onGenerateReport,
  reportLoading,
  reportUrl,
  reportError,
  reportStatus,
}: {
  data: AnalysisData
  competitors: string[]
  onGenerateReport: () => void
  reportLoading: boolean
  reportUrl: string | null
  reportError: string | null
  reportStatus: string
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
        <div>
          <h2 className="text-xl font-bold text-foreground">Analysis Results</h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            Competitors: {competitors.join(', ')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {reportUrl ? (
            <a
              href={reportUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground font-medium text-sm hover:opacity-90 transition-opacity"
            >
              <FiDownload className="w-4 h-4" />
              Download PDF Report
            </a>
          ) : (
            <button
              onClick={onGenerateReport}
              disabled={reportLoading}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground font-medium text-sm hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {reportLoading ? (
                <FiLoader className="w-4 h-4 animate-spin" />
              ) : (
                <HiOutlineDocumentReport className="w-4 h-4" />
              )}
              {reportLoading ? 'Generating...' : 'Generate PDF Report'}
            </button>
          )}
        </div>
      </div>
      {reportError && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          <FiAlertTriangle className="w-4 h-4 flex-shrink-0" />
          {reportError}
        </div>
      )}
      {reportStatus && !reportError && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-700">
          <FiCheck className="w-4 h-4 flex-shrink-0" />
          {reportStatus}
        </div>
      )}

      <AccordionSection title="Executive Summary" icon={<HiOutlineClipboardList className="w-5 h-5" />} defaultOpen={true}>
        {renderMarkdown(data?.executive_summary ?? 'No executive summary available.')}
      </AccordionSection>

      <AccordionSection title="Competitor Comparison" icon={<HiOutlineUsers className="w-5 h-5" />}>
        {Array.isArray(data?.competitor_comparison) && data.competitor_comparison.length > 0 ? (
          <div className="overflow-x-auto -mx-2">
            <table className="w-full text-sm border-collapse min-w-[700px]">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-2.5 px-3 font-semibold text-foreground">Name</th>
                  <th className="text-left py-2.5 px-3 font-semibold text-foreground">Features</th>
                  <th className="text-left py-2.5 px-3 font-semibold text-foreground">Pricing</th>
                  <th className="text-left py-2.5 px-3 font-semibold text-foreground">Positioning</th>
                  <th className="text-left py-2.5 px-3 font-semibold text-foreground">Strengths</th>
                  <th className="text-left py-2.5 px-3 font-semibold text-foreground">Weaknesses</th>
                </tr>
              </thead>
              <tbody>
                {data.competitor_comparison.map((c, i) => (
                  <tr key={i} className="border-b border-border/50 hover:bg-secondary/30 transition-colors">
                    <td className="py-2.5 px-3 font-medium text-foreground whitespace-nowrap">{c?.name ?? ''}</td>
                    <td className="py-2.5 px-3 text-foreground/80">{c?.features ?? ''}</td>
                    <td className="py-2.5 px-3 text-foreground/80 whitespace-nowrap">{c?.pricing ?? ''}</td>
                    <td className="py-2.5 px-3 text-foreground/80">{c?.positioning ?? ''}</td>
                    <td className="py-2.5 px-3 text-foreground/80">{c?.strengths ?? ''}</td>
                    <td className="py-2.5 px-3 text-foreground/80">{c?.weaknesses ?? ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No competitor comparison data available.</p>
        )}
      </AccordionSection>

      <AccordionSection title="Feature Gap Matrix" icon={<FiTarget className="w-5 h-5" />}>
        {Array.isArray(data?.feature_gaps) && data.feature_gaps.length > 0 ? (
          <div className="overflow-x-auto -mx-2">
            <table className="w-full text-sm border-collapse min-w-[600px]">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-2.5 px-3 font-semibold text-foreground">Feature</th>
                  <th className="text-left py-2.5 px-3 font-semibold text-foreground">Your Product</th>
                  <th className="text-left py-2.5 px-3 font-semibold text-foreground">Competitors</th>
                  <th className="text-left py-2.5 px-3 font-semibold text-foreground">Priority</th>
                </tr>
              </thead>
              <tbody>
                {data.feature_gaps.map((fg, i) => (
                  <tr key={i} className="border-b border-border/50 hover:bg-secondary/30 transition-colors">
                    <td className="py-2.5 px-3 font-medium text-foreground">{fg?.feature ?? ''}</td>
                    <td className="py-2.5 px-3 text-foreground/80">{fg?.your_product ?? ''}</td>
                    <td className="py-2.5 px-3 text-foreground/80">{fg?.competitors_status ?? ''}</td>
                    <td className="py-2.5 px-3"><PriorityBadge priority={fg?.priority ?? 'Unknown'} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No feature gap data available.</p>
        )}
      </AccordionSection>

      <AccordionSection title="Market Trends" icon={<HiOutlineTrendingUp className="w-5 h-5" />}>
        {renderMarkdown(data?.market_trends ?? 'No market trends data available.')}
      </AccordionSection>

      <AccordionSection title="Customer Sentiment" icon={<HiOutlineChatAlt2 className="w-5 h-5" />}>
        {Array.isArray(data?.customer_sentiment) && data.customer_sentiment.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.customer_sentiment.map((cs, i) => (
              <div key={i} className="rounded-xl border border-border bg-background p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm text-foreground">{cs?.competitor ?? 'Unknown'}</span>
                  <SentimentBadge sentiment={cs?.sentiment ?? 'N/A'} />
                </div>
                <p className="text-sm text-foreground/75 leading-relaxed">{cs?.key_feedback ?? ''}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No customer sentiment data available.</p>
        )}
      </AccordionSection>

      <AccordionSection title="Strategic Opportunities" icon={<HiOutlineLightBulb className="w-5 h-5" />}>
        {Array.isArray(data?.strategic_opportunities) && data.strategic_opportunities.length > 0 ? (
          <div className="space-y-3">
            {data.strategic_opportunities.map((so, i) => (
              <div key={i} className="flex gap-4 p-4 rounded-xl border border-border bg-background">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-sm">
                  {i + 1}
                </div>
                <div className="flex-1 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-sm text-foreground">{so?.opportunity ?? ''}</span>
                    <PriorityBadge priority={so?.priority ?? 'Unknown'} />
                  </div>
                  <p className="text-sm text-foreground/75 leading-relaxed">{so?.rationale ?? ''}</p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No strategic opportunities data available.</p>
        )}
      </AccordionSection>

      <AccordionSection title="Hiring Signals" icon={<HiOutlineBriefcase className="w-5 h-5" />}>
        {renderMarkdown(data?.hiring_signals ?? 'No hiring signals data available.')}
      </AccordionSection>

      <AccordionSection title="App Store Insights" icon={<HiOutlineDeviceMobile className="w-5 h-5" />}>
        {renderMarkdown(data?.app_store_insights ?? 'No app store insights available.')}
      </AccordionSection>
    </div>
  )
}

// --- Main Page ---

export default function Page() {
  const [screen, setScreen] = useState<'dashboard' | 'new-analysis' | 'analysis-results' | 'history-detail'>('dashboard')
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [sampleDataOn, setSampleDataOn] = useState(false)

  // Analysis form state
  const [competitorInput, setCompetitorInput] = useState('')
  const [competitors, setCompetitors] = useState<string[]>([])
  const [focusAreas, setFocusAreas] = useState<string[]>(FOCUS_AREAS.map(f => f.label))
  const [contextText, setContextText] = useState('')

  // Analysis state
  const [analysisLoading, setAnalysisLoading] = useState(false)
  const [analysisError, setAnalysisError] = useState<string | null>(null)
  const [analysisData, setAnalysisData] = useState<AnalysisData | null>(null)
  const [currentCompetitors, setCurrentCompetitors] = useState<string[]>([])
  const [loadingStep, setLoadingStep] = useState(0)
  const loadingIntervalRef = useRef<NodeJS.Timeout | null>(null)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  // Report state
  const [reportLoading, setReportLoading] = useState(false)
  const [reportUrl, setReportUrl] = useState<string | null>(null)
  const [reportError, setReportError] = useState<string | null>(null)
  const [reportStatus, setReportStatus] = useState('')

  // History state
  const [savedAnalyses, setSavedAnalyses] = useState<SavedAnalysis[]>([])
  const [selectedAnalysis, setSelectedAnalysis] = useState<SavedAnalysis | null>(null)
  const [searchQuery, setSearchQuery] = useState('')

  // Load analyses from localStorage on mount
  useEffect(() => {
    setSavedAnalyses(loadAnalyses())
  }, [])

  // Cleanup loading interval
  useEffect(() => {
    return () => {
      if (loadingIntervalRef.current) clearInterval(loadingIntervalRef.current)
    }
  }, [])

  const addCompetitor = useCallback(() => {
    const trimmed = competitorInput.trim()
    if (!trimmed) return
    const names = trimmed.split(',').map(n => n.trim()).filter(n => n.length > 0)
    setCompetitors(prev => {
      const existing = new Set(prev.map(p => p.toLowerCase()))
      const newNames = names.filter(n => !existing.has(n.toLowerCase()))
      return [...prev, ...newNames]
    })
    setCompetitorInput('')
  }, [competitorInput])

  const removeCompetitor = useCallback((name: string) => {
    setCompetitors(prev => prev.filter(c => c !== name))
  }, [])

  const toggleFocus = useCallback((label: string) => {
    setFocusAreas(prev =>
      prev.includes(label) ? prev.filter(f => f !== label) : [...prev, label]
    )
  }, [])

  const startLoadingAnimation = useCallback(() => {
    setLoadingStep(0)
    if (loadingIntervalRef.current) clearInterval(loadingIntervalRef.current)
    loadingIntervalRef.current = setInterval(() => {
      setLoadingStep(prev => {
        if (prev >= LOADING_STEPS.length - 1) return LOADING_STEPS.length - 1
        return prev + 1
      })
    }, 3000)
  }, [])

  const stopLoadingAnimation = useCallback(() => {
    if (loadingIntervalRef.current) {
      clearInterval(loadingIntervalRef.current)
      loadingIntervalRef.current = null
    }
  }, [])

  const runAnalysis = useCallback(async () => {
    if (competitors.length === 0) return

    setAnalysisLoading(true)
    setAnalysisError(null)
    setAnalysisData(null)
    setReportUrl(null)
    setReportError(null)
    setReportStatus('')
    setCurrentCompetitors([...competitors])
    setScreen('analysis-results')
    startLoadingAnimation()
    setActiveAgentId(MANAGER_AGENT_ID)

    try {
      const message = `Analyze the following competitors: ${competitors.join(', ')}. Focus areas: ${focusAreas.join(', ')}.${contextText ? ` Additional context: ${contextText}` : ''} Provide comprehensive competitive intelligence.`

      const result = await callAIAgent(message, MANAGER_AGENT_ID)

      stopLoadingAnimation()
      setActiveAgentId(null)

      if (result?.success) {
        const parsed = safeParseResult(result)
        if (parsed) {
          setAnalysisData(parsed)
          // Save to localStorage
          const newAnalysis: SavedAnalysis = {
            id: generateId(),
            competitors: [...competitors],
            focusAreas: [...focusAreas],
            context: contextText,
            data: parsed,
            date: new Date().toISOString(),
          }
          const updated = [newAnalysis, ...loadAnalyses()]
          saveAnalyses(updated)
          setSavedAnalyses(updated)
        } else {
          setAnalysisError('Failed to parse analysis results. Please try again.')
        }
      } else {
        setAnalysisError(result?.error ?? result?.response?.message ?? 'Analysis failed. Please try again.')
      }
    } catch (err) {
      stopLoadingAnimation()
      setActiveAgentId(null)
      setAnalysisError(err instanceof Error ? err.message : 'An unexpected error occurred.')
    } finally {
      setAnalysisLoading(false)
    }
  }, [competitors, focusAreas, contextText, startLoadingAnimation, stopLoadingAnimation])

  const generateReport = useCallback(async () => {
    const dataToUse = analysisData ?? selectedAnalysis?.data
    if (!dataToUse) return

    setReportLoading(true)
    setReportError(null)
    setReportUrl(null)
    setReportStatus('Generating PDF report...')
    setActiveAgentId(REPORT_AGENT_ID)

    try {
      const message = `Generate a comprehensive competitive analysis PDF report based on this analysis data: ${JSON.stringify(dataToUse)}. Include executive summary, comparison tables, feature gap matrix, and strategic recommendations.`

      const result = await callAIAgent(message, REPORT_AGENT_ID)

      setActiveAgentId(null)

      if (result?.success) {
        const files = Array.isArray(result?.module_outputs?.artifact_files)
          ? result.module_outputs.artifact_files
          : []
        const fileUrl = files?.[0]?.file_url ?? ''

        if (fileUrl) {
          setReportUrl(fileUrl)
          setReportStatus('Report generated successfully!')

          // Update localStorage with report URL
          if (selectedAnalysis) {
            const analyses = loadAnalyses()
            const idx = analyses.findIndex(a => a.id === selectedAnalysis.id)
            if (idx >= 0) {
              analyses[idx].reportUrl = fileUrl
              saveAnalyses(analyses)
              setSavedAnalyses(analyses)
              setSelectedAnalysis({ ...selectedAnalysis, reportUrl: fileUrl })
            }
          }
        } else {
          setReportStatus('Report generated. Check response for details.')
          // Even without file, parse the text data
          const parsed = safeParseResult(result)
          if (parsed?.report_title) {
            setReportStatus(`Report "${parsed.report_title}" generated successfully.`)
          }
        }
      } else {
        setReportError(result?.error ?? 'Report generation failed. Please try again.')
      }
    } catch (err) {
      setActiveAgentId(null)
      setReportError(err instanceof Error ? err.message : 'An unexpected error occurred.')
    } finally {
      setReportLoading(false)
    }
  }, [analysisData, selectedAnalysis])

  const viewHistoryDetail = useCallback((analysis: SavedAnalysis) => {
    setSelectedAnalysis(analysis)
    setAnalysisData(analysis.data)
    setCurrentCompetitors(analysis.competitors)
    setReportUrl(analysis.reportUrl ?? null)
    setReportError(null)
    setReportStatus('')
    setScreen('history-detail')
  }, [])

  const rerunAnalysis = useCallback((analysis: SavedAnalysis) => {
    setCompetitors(analysis.competitors)
    setFocusAreas(analysis.focusAreas)
    setContextText(analysis.context)
    setScreen('new-analysis')
  }, [])

  const deleteAnalysis = useCallback((id: string) => {
    const updated = loadAnalyses().filter(a => a.id !== id)
    saveAnalyses(updated)
    setSavedAnalyses(updated)
    if (selectedAnalysis?.id === id) {
      setScreen('dashboard')
      setSelectedAnalysis(null)
    }
  }, [selectedAnalysis])

  const goToDashboard = useCallback(() => {
    setScreen('dashboard')
    setAnalysisData(null)
    setSelectedAnalysis(null)
    setAnalysisLoading(false)
    setAnalysisError(null)
    setReportUrl(null)
    setReportError(null)
    setReportStatus('')
    stopLoadingAnimation()
  }, [stopLoadingAnimation])

  const goToNewAnalysis = useCallback(() => {
    setCompetitors([])
    setCompetitorInput('')
    setFocusAreas(FOCUS_AREAS.map(f => f.label))
    setContextText('')
    setAnalysisError(null)
    setScreen('new-analysis')
  }, [])

  // Derive displayed analyses
  const displayedAnalyses = sampleDataOn
    ? [SAMPLE_SAVED, ...savedAnalyses]
    : savedAnalyses

  const filteredAnalyses = searchQuery.trim()
    ? displayedAnalyses.filter(a =>
        a.competitors.some(c => c.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (a.context ?? '').toLowerCase().includes(searchQuery.toLowerCase())
      )
    : displayedAnalyses

  // Stats
  const totalAnalyses = displayedAnalyses.length
  const allCompetitorNames = displayedAnalyses.flatMap(a => a.competitors)
  const competitorFreq: Record<string, number> = {}
  allCompetitorNames.forEach(n => { competitorFreq[n] = (competitorFreq[n] ?? 0) + 1 })
  const mostAnalyzed = Object.entries(competitorFreq).sort((a, b) => b[1] - a[1])?.[0]?.[0] ?? 'N/A'
  const lastAnalysisDate = displayedAnalyses.length > 0 ? formatDate(displayedAnalyses[0].date) : 'N/A'

  // Nav items
  const navItems = [
    { key: 'dashboard' as const, label: 'Dashboard', icon: FiHome, disabled: false },
    { key: 'history' as const, label: 'Analysis History', icon: HiOutlineClock, disabled: false },
    { key: 'settings' as const, label: 'Settings', icon: FiSettings, disabled: true },
  ]

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: 'linear-gradient(135deg, hsl(120 25% 96%) 0%, hsl(140 30% 94%) 35%, hsl(160 25% 95%) 70%, hsl(100 20% 96%) 100%)' }}>
      {/* Sidebar */}
      <aside
        className={`flex-shrink-0 h-full border-r border-border bg-card/80 backdrop-blur-md flex flex-col transition-all duration-300 ${sidebarOpen ? 'w-60' : 'w-16'}`}
      >
        {/* Sidebar Header */}
        <div className="flex items-center gap-2 px-4 py-4 border-b border-border/50">
          {sidebarOpen && (
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center flex-shrink-0">
                <BiAnalyse className="w-5 h-5 text-primary-foreground" />
              </div>
              <span className="font-bold text-sm text-foreground truncate">Intel Hub</span>
            </div>
          )}
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-1.5 rounded-lg hover:bg-secondary transition-colors flex-shrink-0"
            title={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
          >
            {sidebarOpen ? <FiChevronLeft className="w-4 h-4 text-muted-foreground" /> : <FiMenu className="w-4 h-4 text-muted-foreground" />}
          </button>
        </div>

        {/* Nav items */}
        <nav className="flex-1 py-3 px-2 space-y-1">
          {navItems.map(item => {
            const isActive = item.key === 'dashboard'
              ? (screen === 'dashboard' || screen === 'new-analysis' || screen === 'analysis-results')
              : item.key === 'history'
                ? screen === 'history-detail'
                : false
            const Icon = item.icon
            return (
              <button
                key={item.key}
                disabled={item.disabled}
                onClick={() => {
                  if (item.key === 'dashboard') goToDashboard()
                  if (item.key === 'history') goToDashboard()
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-colors ${isActive ? 'bg-primary/10 text-primary font-medium' : item.disabled ? 'text-muted-foreground/40 cursor-not-allowed' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'}`}
                title={!sidebarOpen ? item.label : undefined}
              >
                <Icon className="w-5 h-5 flex-shrink-0" />
                {sidebarOpen && <span className="truncate">{item.label}</span>}
              </button>
            )
          })}
        </nav>

        {/* Agent Status */}
        <div className={`border-t border-border/50 px-3 py-3 ${sidebarOpen ? '' : 'px-2'}`}>
          {sidebarOpen ? (
            <div className="space-y-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Agents</p>
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full flex-shrink-0 ${activeAgentId === MANAGER_AGENT_ID ? 'bg-emerald-500 animate-pulse' : 'bg-muted-foreground/30'}`} />
                  <span className="text-[11px] text-muted-foreground truncate">Intelligence Coordinator</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full flex-shrink-0 ${activeAgentId === REPORT_AGENT_ID ? 'bg-emerald-500 animate-pulse' : 'bg-muted-foreground/30'}`} />
                  <span className="text-[11px] text-muted-foreground truncate">Report Generator</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1.5">
              <div className={`w-2 h-2 rounded-full ${activeAgentId === MANAGER_AGENT_ID ? 'bg-emerald-500 animate-pulse' : 'bg-muted-foreground/30'}`} title="Intelligence Coordinator" />
              <div className={`w-2 h-2 rounded-full ${activeAgentId === REPORT_AGENT_ID ? 'bg-emerald-500 animate-pulse' : 'bg-muted-foreground/30'}`} title="Report Generator" />
            </div>
          )}
        </div>
      </aside>

      {/* Main Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Top Header */}
        <header className="flex items-center justify-between px-6 py-3 border-b border-border/50 bg-card/60 backdrop-blur-md flex-shrink-0">
          <div className="flex items-center gap-3">
            {(screen === 'analysis-results' || screen === 'history-detail' || screen === 'new-analysis') && (
              <button onClick={goToDashboard} className="p-1.5 rounded-lg hover:bg-secondary transition-colors">
                <FiArrowLeft className="w-4 h-4 text-muted-foreground" />
              </button>
            )}
            <h1 className="text-lg font-bold text-foreground">Competitor Intelligence Hub</h1>
          </div>
          <div className="flex items-center gap-4">
            {/* Sample Data Toggle */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Sample Data</span>
              <button
                onClick={() => setSampleDataOn(!sampleDataOn)}
                className={`relative w-10 h-5 rounded-full transition-colors duration-200 ${sampleDataOn ? 'bg-primary' : 'bg-muted'}`}
              >
                <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${sampleDataOn ? 'translate-x-5' : 'translate-x-0'}`} />
              </button>
            </div>
            {/* User Avatar */}
            <div className="w-8 h-8 rounded-full bg-primary/15 flex items-center justify-center">
              <HiOutlineUsers className="w-4 h-4 text-primary" />
            </div>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 overflow-y-auto">
          <div className="max-w-6xl mx-auto px-6 py-6">

            {/* ==================== DASHBOARD ==================== */}
            {screen === 'dashboard' && (
              <div className="space-y-6">
                {/* New Analysis CTA */}
                <div className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/5 via-primary/10 to-accent/5 p-8">
                  <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                    <div className="space-y-2">
                      <h2 className="text-2xl font-bold text-foreground">Start a New Analysis</h2>
                      <p className="text-sm text-muted-foreground max-w-lg">
                        Enter your competitors and get comprehensive intelligence on features, pricing, customer sentiment, hiring trends, and strategic opportunities.
                      </p>
                    </div>
                    <button
                      onClick={goToNewAnalysis}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:opacity-90 transition-opacity shadow-md flex-shrink-0"
                    >
                      <FiPlus className="w-4 h-4" />
                      New Analysis
                    </button>
                  </div>
                  {/* Decorative circles */}
                  <div className="absolute top-0 right-0 w-48 h-48 rounded-full bg-primary/5 -translate-y-1/2 translate-x-1/4" />
                  <div className="absolute bottom-0 left-0 w-32 h-32 rounded-full bg-accent/5 translate-y-1/2 -translate-x-1/4" />
                </div>

                {/* Quick Stats */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="rounded-xl border border-border bg-card p-5 space-y-1">
                    <div className="flex items-center gap-2">
                      <HiOutlineChartBar className="w-4 h-4 text-primary" />
                      <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Total Analyses</span>
                    </div>
                    <p className="text-2xl font-bold text-foreground">{totalAnalyses}</p>
                  </div>
                  <div className="rounded-xl border border-border bg-card p-5 space-y-1">
                    <div className="flex items-center gap-2">
                      <FiTarget className="w-4 h-4 text-primary" />
                      <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Most Analyzed</span>
                    </div>
                    <p className="text-2xl font-bold text-foreground truncate">{mostAnalyzed}</p>
                  </div>
                  <div className="rounded-xl border border-border bg-card p-5 space-y-1">
                    <div className="flex items-center gap-2">
                      <FiClock className="w-4 h-4 text-primary" />
                      <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Last Analysis</span>
                    </div>
                    <p className="text-2xl font-bold text-foreground">{lastAnalysisDate}</p>
                  </div>
                </div>

                {/* Analysis History */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-base font-semibold text-foreground">Analysis History</h3>
                    <div className="relative max-w-xs flex-1">
                      <HiOutlineSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <input
                        type="text"
                        placeholder="Search analyses..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 rounded-xl border border-border bg-card text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 transition-all"
                      />
                    </div>
                  </div>

                  {filteredAnalyses.length === 0 ? (
                    <div className="rounded-2xl border border-border bg-card p-12 text-center space-y-4">
                      <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto">
                        <BiAnalyse className="w-8 h-8 text-primary" />
                      </div>
                      <div className="space-y-1">
                        <h4 className="font-semibold text-foreground">No analyses yet</h4>
                        <p className="text-sm text-muted-foreground">Start your first competitor analysis to see results here.</p>
                      </div>
                      <button
                        onClick={goToNewAnalysis}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-medium text-sm hover:opacity-90 transition-opacity"
                      >
                        <FiPlus className="w-4 h-4" />
                        Start Analysis
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {filteredAnalyses.map((analysis) => (
                        <div
                          key={analysis.id}
                          className="rounded-xl border border-border bg-card p-5 space-y-3 hover:shadow-md hover:border-primary/20 transition-all duration-200 cursor-pointer group"
                          onClick={() => viewHistoryDetail(analysis)}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex flex-wrap gap-1.5">
                              {analysis.competitors.map((c, ci) => (
                                <span key={ci} className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary border border-primary/15">
                                  {c}
                                </span>
                              ))}
                            </div>
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-100 text-emerald-700 border border-emerald-200 flex-shrink-0">
                              <HiOutlineCheckCircle className="w-3 h-3 mr-0.5" />
                              Complete
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground line-clamp-2">
                            {analysis.data?.executive_summary
                              ? (analysis.data.executive_summary.length > 160
                                  ? analysis.data.executive_summary.replace(/[#*]/g, '').substring(0, 160) + '...'
                                  : analysis.data.executive_summary.replace(/[#*]/g, ''))
                              : 'No summary available'}
                          </p>
                          <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <FiClock className="w-3 h-3" />
                              {formatDate(analysis.date)}
                            </span>
                            <div className="flex items-center gap-1">
                              {analysis.reportUrl && (
                                <span className="flex items-center gap-0.5 text-primary">
                                  <FiFileText className="w-3 h-3" />
                                  PDF
                                </span>
                              )}
                              <button
                                onClick={(e) => {
                                  e.stopPropagation()
                                  deleteAnalysis(analysis.id)
                                }}
                                className="p-1 rounded-lg hover:bg-red-50 text-muted-foreground/50 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"
                                title="Delete analysis"
                              >
                                <HiOutlineTrash className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ==================== NEW ANALYSIS ==================== */}
            {screen === 'new-analysis' && (
              <div className="max-w-2xl mx-auto space-y-6">
                <div className="text-center space-y-1">
                  <h2 className="text-xl font-bold text-foreground">New Competitor Analysis</h2>
                  <p className="text-sm text-muted-foreground">Enter competitor names and choose your focus areas</p>
                </div>

                <div className="rounded-2xl border border-border bg-card/80 backdrop-blur-md p-8 space-y-6 shadow-sm">
                  {/* Competitor Input */}
                  <div className="space-y-3">
                    <label className="block text-sm font-semibold text-foreground">
                      Competitors <span className="text-destructive">*</span>
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Enter competitor names, separated by commas..."
                        value={competitorInput}
                        onChange={(e) => setCompetitorInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault()
                            addCompetitor()
                          }
                        }}
                        className="flex-1 px-4 py-2.5 rounded-xl border border-border bg-background text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 transition-all"
                      />
                      <button
                        onClick={addCompetitor}
                        className="px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity flex-shrink-0"
                      >
                        <FiPlus className="w-4 h-4" />
                      </button>
                    </div>
                    {competitors.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {competitors.map((c) => (
                          <span
                            key={c}
                            className="inline-flex items-center gap-1.5 pl-3 pr-2 py-1 rounded-full text-sm font-medium bg-primary/10 text-primary border border-primary/15"
                          >
                            {c}
                            <button
                              onClick={() => removeCompetitor(c)}
                              className="p-0.5 rounded-full hover:bg-primary/20 transition-colors"
                            >
                              <FiX className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                    {sampleDataOn && competitors.length === 0 && (
                      <button
                        onClick={() => setCompetitors(['Asana', 'Monday.com', 'ClickUp'])}
                        className="text-xs text-primary hover:underline"
                      >
                        Load sample competitors (Asana, Monday.com, ClickUp)
                      </button>
                    )}
                  </div>

                  {/* Focus Areas */}
                  <div className="space-y-3">
                    <label className="block text-sm font-semibold text-foreground">Focus Areas</label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {FOCUS_AREAS.map((area) => {
                        const Icon = area.icon
                        const isChecked = focusAreas.includes(area.label)
                        return (
                          <button
                            key={area.key}
                            onClick={() => toggleFocus(area.label)}
                            className={`flex items-center gap-3 px-4 py-3 rounded-xl border text-sm text-left transition-all duration-150 ${isChecked ? 'border-primary/30 bg-primary/5 text-foreground' : 'border-border bg-background text-muted-foreground hover:border-primary/20'}`}
                          >
                            <div className={`w-4 h-4 rounded border-2 flex items-center justify-center flex-shrink-0 transition-colors ${isChecked ? 'border-primary bg-primary' : 'border-muted-foreground/30'}`}>
                              {isChecked && <FiCheck className="w-2.5 h-2.5 text-white" />}
                            </div>
                            <Icon className={`w-4 h-4 flex-shrink-0 ${isChecked ? 'text-primary' : 'text-muted-foreground'}`} />
                            <span className="font-medium">{area.label}</span>
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  {/* Context */}
                  <div className="space-y-2">
                    <label className="block text-sm font-semibold text-foreground">
                      Additional Context <span className="text-muted-foreground font-normal">(optional)</span>
                    </label>
                    <textarea
                      placeholder="Any specific questions or areas you want to focus on..."
                      value={contextText}
                      onChange={(e) => setContextText(e.target.value)}
                      rows={3}
                      className="w-full px-4 py-3 rounded-xl border border-border bg-background text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 transition-all resize-none"
                    />
                  </div>

                  {/* Submit */}
                  <button
                    onClick={runAnalysis}
                    disabled={competitors.length === 0}
                    className="w-full flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:opacity-90 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed shadow-md"
                  >
                    <BiAnalyse className="w-5 h-5" />
                    Run Analysis
                  </button>

                  {competitors.length === 0 && (
                    <p className="text-xs text-muted-foreground text-center">
                      Add at least one competitor name to begin
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* ==================== ANALYSIS RESULTS ==================== */}
            {screen === 'analysis-results' && (
              <>
                {analysisLoading ? (
                  <LoadingProgress step={loadingStep} />
                ) : analysisError ? (
                  <div className="max-w-lg mx-auto py-16 text-center space-y-4">
                    <div className="w-16 h-16 rounded-2xl bg-destructive/10 flex items-center justify-center mx-auto">
                      <HiOutlineExclamationCircle className="w-8 h-8 text-destructive" />
                    </div>
                    <h3 className="font-semibold text-foreground">Analysis Failed</h3>
                    <p className="text-sm text-muted-foreground">{analysisError}</p>
                    <div className="flex items-center justify-center gap-3">
                      <button
                        onClick={goToDashboard}
                        className="px-4 py-2 rounded-xl border border-border text-sm font-medium text-foreground hover:bg-secondary transition-colors"
                      >
                        Back to Dashboard
                      </button>
                      <button
                        onClick={runAnalysis}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity"
                      >
                        <HiOutlineRefresh className="w-4 h-4" />
                        Retry
                      </button>
                    </div>
                  </div>
                ) : analysisData ? (
                  <AnalysisResultsView
                    data={analysisData}
                    competitors={currentCompetitors}
                    onGenerateReport={generateReport}
                    reportLoading={reportLoading}
                    reportUrl={reportUrl}
                    reportError={reportError}
                    reportStatus={reportStatus}
                  />
                ) : null}
              </>
            )}

            {/* ==================== HISTORY DETAIL ==================== */}
            {screen === 'history-detail' && selectedAnalysis && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <FiClock className="w-3.5 h-3.5" />
                    <span>Analyzed on {formatDate(selectedAnalysis.date)}</span>
                  </div>
                  <button
                    onClick={() => rerunAnalysis(selectedAnalysis)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-border text-sm font-medium text-foreground hover:bg-secondary transition-colors"
                  >
                    <HiOutlineRefresh className="w-4 h-4" />
                    Re-run Analysis
                  </button>
                </div>
                <AnalysisResultsView
                  data={selectedAnalysis.data}
                  competitors={selectedAnalysis.competitors}
                  onGenerateReport={generateReport}
                  reportLoading={reportLoading}
                  reportUrl={reportUrl ?? selectedAnalysis.reportUrl ?? null}
                  reportError={reportError}
                  reportStatus={reportStatus}
                />
              </div>
            )}

            {/* Sample Data Results (when toggle on and on dashboard) */}
            {screen === 'dashboard' && sampleDataOn && (
              <div className="mt-6 p-4 rounded-xl border border-primary/20 bg-primary/5">
                <div className="flex items-center gap-2 mb-2">
                  <FiActivity className="w-4 h-4 text-primary" />
                  <span className="text-sm font-medium text-foreground">Sample Data Mode Active</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  A sample analysis is shown in the history. Click on it to see a full example of analysis results. Turn off the toggle to view only your real analyses.
                </p>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  )
}
