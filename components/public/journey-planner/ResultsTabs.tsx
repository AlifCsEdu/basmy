"use client"

import { motion, AnimatePresence } from "framer-motion"
import { DirectRouteCard } from "./DirectRouteCard"
import { TransferRouteCard } from "./TransferRouteCard"
import type { JourneyDirectPlan, JourneyTransferPlan } from "./types"

type RouteSelectionPayload =
  | { kind: 'direct'; plan: JourneyDirectPlan }
  | { kind: 'transfer'; plan: JourneyTransferPlan }

interface ResultsTabsProps {
  directPlans: JourneyDirectPlan[]
  transferPlans: JourneyTransferPlan[]
  activeTab: 'direct' | 'transfer'
  onTabChange: (tab: 'direct' | 'transfer') => void
  formatMinutes: (minutes: number) => string
  onSelectRoute?: (selection: RouteSelectionPayload) => void
  onSaveFavorite?: (type: 'direct' | 'transfer', plan: JourneyDirectPlan | JourneyTransferPlan) => void
  isFavorite?: (type: 'direct' | 'transfer', plan: JourneyDirectPlan | JourneyTransferPlan) => boolean
}

export function ResultsTabs({
  directPlans,
  transferPlans,
  activeTab,
  onTabChange,
  formatMinutes,
  onSelectRoute,
  onSaveFavorite,
  isFavorite,
}: ResultsTabsProps) {
  const hasDirectRoutes = directPlans.length > 0
  const hasTransferRoutes = transferPlans.length > 0
  
  return (
    <div className="space-y-4">
      {/* Tab Navigation */}
      <div role="tablist" aria-label="Results tabs" className="flex gap-2 border-b border-white/10">
        <button
          id="tab-direct"
          role="tab"
          aria-selected={activeTab === 'direct'}
          aria-controls="panel-direct"
          tabIndex={activeTab === 'direct' ? 0 : -1}
          onClick={() => onTabChange('direct')}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') {
              e.preventDefault()
              onTabChange('transfer')
            }
            if (e.key === 'ArrowLeft') {
              e.preventDefault()
              onTabChange('direct')
            }
          }}
          className={`relative px-6 py-3 text-sm font-semibold transition ${
            activeTab === 'direct'
              ? 'text-pink-400'
              : 'text-white/60 hover:text-white/80'
          }`}
        >
          <span className="relative z-10">
            Direct Routes {hasDirectRoutes && `(${directPlans.length})`}
          </span>
          {activeTab === 'direct' && (
            <motion.div
              layoutId="activeTab"
              className="absolute bottom-0 left-0 right-0 h-0.5 bg-pink-500"
              transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
            />
          )}
        </button>
        
        <button
          id="tab-transfer"
          role="tab"
          aria-selected={activeTab === 'transfer'}
          aria-controls="panel-transfer"
          tabIndex={activeTab === 'transfer' ? 0 : -1}
          onClick={() => onTabChange('transfer')}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') {
              e.preventDefault()
              onTabChange('direct')
            }
            if (e.key === 'ArrowRight') {
              e.preventDefault()
              onTabChange('direct')
            }
          }}
          className={`relative px-6 py-3 text-sm font-semibold transition ${
            activeTab === 'transfer'
              ? 'text-pink-400'
              : 'text-white/60 hover:text-white/80'
          }`}
        >
          <span className="relative z-10">
            Transfers {hasTransferRoutes && `(${transferPlans.length})`}
          </span>
          {activeTab === 'transfer' && (
            <motion.div
              layoutId="activeTab"
              className="absolute bottom-0 left-0 right-0 h-0.5 bg-pink-500"
              transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
            />
          )}
        </button>
      </div>
      
      {/* Tab Content */}
      <AnimatePresence mode="wait">
        {activeTab === 'direct' && (
          <motion.div
            key="direct"
            id="panel-direct"
            role="tabpanel"
            aria-labelledby="tab-direct"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3 }}
            className="space-y-4"
            data-testid="planner-direct-panel"
          >
            {hasDirectRoutes ? (
              <div className="space-y-3" data-testid="planner-direct-results">
                <p className="text-sm text-white/60">
                  Showing {directPlans.length} direct {directPlans.length === 1 ? 'route' : 'routes'}
                </p>
                {directPlans.map((plan, i) => (
                  <DirectRouteCard
                    key={plan.id ?? `direct-${i}-${plan.route?.code ?? ''}-${plan.minutes}`}
                    plan={plan}
                    index={i}
                    formatMinutes={formatMinutes}
                    onSelectRoute={() => onSelectRoute?.({ kind: 'direct', plan })}
                    isFavorite={isFavorite?.('direct', plan) ?? false}
                    onToggleFavorite={() => onSaveFavorite?.('direct', plan)}
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-white/10 bg-slate-900/50 p-8 text-center">
                <svg className="mx-auto h-12 w-12 text-white/20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <p className="mt-4 text-sm text-white/60">
                  No direct routes found
                </p>
                {hasTransferRoutes && (
                  <button
                    onClick={() => onTabChange('transfer')}
                    className="mt-4 text-sm text-pink-400 hover:text-pink-300"
                  >
                    View transfer options →
                  </button>
                )}
              </div>
            )}
          </motion.div>
        )}
        
        {activeTab === 'transfer' && (
          <motion.div
            key="transfer"
            id="panel-transfer"
            role="tabpanel"
            aria-labelledby="tab-transfer"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3 }}
            className="space-y-4"
            data-testid="planner-transfer-panel"
          >
            {hasTransferRoutes ? (
              <div className="space-y-3" data-testid="planner-transfer-results">
                <p className="text-sm text-white/60">
                  Showing {transferPlans.length} transfer {transferPlans.length === 1 ? 'option' : 'options'}
                </p>
                {transferPlans.map((plan, i) => (
                  <TransferRouteCard
                    key={plan.id ?? `transfer-${i}-${plan.transferStop?.id ?? ''}-${plan.totalMinutes}`}
                    plan={plan}
                    index={i}
                    formatMinutes={formatMinutes}
                    onSelectRoute={() => onSelectRoute?.({ kind: 'transfer', plan })}
                    isFavorite={isFavorite?.('transfer', plan) ?? false}
                    onToggleFavorite={() => onSaveFavorite?.('transfer', plan)}
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-white/10 bg-slate-900/50 p-8 text-center">
                <svg className="mx-auto h-12 w-12 text-white/20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                </svg>
                <p className="mt-4 text-sm text-white/60">
                  No transfer routes available
                </p>
                {hasDirectRoutes && (
                  <button
                    onClick={() => onTabChange('direct')}
                    className="mt-4 text-sm text-pink-400 hover:text-pink-300"
                  >
                    View direct routes →
                  </button>
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
