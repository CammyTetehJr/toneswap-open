import { useState, useEffect, useRef } from 'react'
import { Helmet } from 'react-helmet-async'
import { useNavigate } from 'react-router-dom'
import { Trash, X } from '@phosphor-icons/react'
import toast from 'react-hot-toast'
import { historyApi, RewriteItem } from '../lib/api'
import { readSnapshot, writeSnapshot } from '../lib/pageSnapshot'
import { useAuth } from '../context/AuthContext'
import { analytics } from '../lib/analytics'
import { session } from '../lib/storage'
import { TONE_LABELS, toneLabel } from '../lib/tones'
import AppShell from '../components/app/AppShell'

const TONES = Object.entries(TONE_LABELS).map(([id, label]) => ({ id, label }))

function formatRelativeDate(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

export default function History() {
  const { user, isLoading } = useAuth()
  const navigate = useNavigate()
  // The default view paints from its snapshot on reload while it refetches.
  const [snap] = useState(() => readSnapshot<{ items: RewriteItem[]; hasMore: boolean }>('history', user?.id))
  const [items, setItems] = useState<RewriteItem[]>(snap?.items ?? [])
  const [fetching, setFetching] = useState(() => items.length === 0)
  const [toneFilter, setToneFilter] = useState('')
  const [voiceOnly, setVoiceOnly] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [savingStyleId, setSavingStyleId] = useState<number | null>(null)
  const [hasMore, setHasMore] = useState(snap?.hasMore ?? true)
  const [loadingMore, setLoadingMore] = useState(false)
  const PAGE_SIZE = 50

  useEffect(() => {
    if (!isLoading && !user) navigate('/auth', { replace: true })
  }, [user, isLoading, navigate])

  const firstFetch = useRef(true)
  useEffect(() => {
    if (!user) return
    // Skeleton rows only when there is nothing to show: a filter change, or no snapshot.
    if (!(firstFetch.current && items.length > 0)) setFetching(true)
    firstFetch.current = false
    historyApi.list(voiceOnly ? undefined : (toneFilter || undefined), 0, PAGE_SIZE)
      .then(data => {
        setItems(data)
        setHasMore(data.length >= PAGE_SIZE)
      })
      .catch(() => toast.error('Failed to load history'))
      .finally(() => setFetching(false))
  // The user's id, not the object: revalidating the cached user replaces the object.
  }, [user?.id, toneFilter, voiceOnly])

  // Keep the snapshot in step with the default view, including deletes and edits.
  useEffect(() => {
    if (user && !fetching && !toneFilter && !voiceOnly) writeSnapshot('history', user.id, { items: items.slice(0, 20), hasMore: hasMore || items.length > 20 })
  }, [user, items, fetching, hasMore, toneFilter, voiceOnly])

  const loadMore = async () => {
    if (loadingMore || !hasMore) return
    setLoadingMore(true)
    try {
      const data = await historyApi.list(
        voiceOnly ? undefined : (toneFilter || undefined),
        items.length,
        PAGE_SIZE,
      )
      setItems(prev => [...prev, ...data])
      setHasMore(data.length >= PAGE_SIZE)
    } catch {
      toast.error('Failed to load more')
    } finally {
      setLoadingMore(false)
    }
  }

  const baseItems = voiceOnly ? items.filter(i => i.saved_as_style) : items
  const displayedItems = searchQuery.trim()
    ? baseItems.filter(item => {
        const q = searchQuery.toLowerCase()
        return item.original_text.toLowerCase().includes(q) || item.rewritten_text.toLowerCase().includes(q)
      })
    : baseItems

  const handleDelete = async (id: number) => {
    setDeletingId(id)
    try {
      await historyApi.delete(id)
      setItems(prev => prev.filter(i => i.id !== id))
      toast.success('Deleted')
    } catch {
      toast.error('Failed to delete')
    } finally {
      setDeletingId(null)
    }
  }

  const handleSaveStyle = async (item: RewriteItem) => {
    setSavingStyleId(item.id)
    try {
      const updated = await historyApi.saveStyle(item.id)
      setItems(prev => prev.map(i => i.id === item.id ? { ...i, saved_as_style: updated.saved_as_style } : i))
      analytics.saveStyleToggled(updated.saved_as_style ? 'saved' : 'unsaved', 'history')
      if (updated.sample_added) analytics.voiceSampleAdded('save_style')
      toast.success(updated.saved_as_style ? 'Saved. Future rewrites in this style will sound more like it.' : 'Removed from your saved rewrites')
    } catch {
      toast.error('Failed to update')
    } finally {
      setSavingStyleId(null)
    }
  }

  const handleShare = async (item: RewriteItem) => {
    let updated: RewriteItem
    try {
      updated = await historyApi.toggleShare(item.id)
    } catch {
      toast.error('Failed to update sharing')
      return
    }
    setItems(prev => prev.map(i => i.id === item.id ? { ...i, share_token: updated.share_token } : i))
    if (!updated.share_token) {
      toast.success('Share link removed')
      return
    }
    const link = `${window.location.origin}/share/${updated.share_token}`
    try {
      await navigator.clipboard.writeText(link)
      toast.success('Share link copied!')
    } catch {
      toast(`Shared. Copy the link: ${link}`)
    }
  }

  const handleCopy = async (item: RewriteItem) => {
    try {
      await navigator.clipboard.writeText(item.rewritten_text)
      toast.success('Rewrite copied')
    } catch {
      toast.error('Failed to copy')
    }
  }

  const handleLoad = (item: RewriteItem) => {
    session.set('ts_load_item', JSON.stringify({
      input: item.original_text,
      tone: item.tone,
      output: item.rewritten_text,
    }))
    navigate('/dashboard')
  }

  if (isLoading || !user) return null

  return (
    <AppShell>
    <div className="pt-10 px-6 sm:px-8 pb-16">
      <Helmet>
        <title>Rewrite History | ToneSwap</title>
        <meta name="robots" content="noindex,nofollow" />
      </Helmet>
      <div className="max-w-4xl mx-auto space-y-6">

        {/* Header */}
        <div>
          <h1 className="font-semibold text-xl sm:text-heading text-txt">History</h1>
          <p className="font-sans text-caption text-muted mt-1">
            {searchQuery.trim() && !fetching
              ? `${displayedItems.length} result${displayedItems.length !== 1 ? 's' : ''} for "${searchQuery}"`
              : 'Your last 100 rewrites. Click Load to pre-fill the editor.'}
          </p>
        </div>

        {/* Search */}
        <div className="relative">
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search rewrites..."
            className="w-full sm:w-72 bg-white dark:bg-surface border border-bdr-strong dark:border-bdr border-t-2 border-t-txt dark:border-t-txt/60 px-4 py-2.5 font-sans text-sm text-txt placeholder-muted/50 focus:outline-none focus:border-txt dark:focus:border-txt transition"
          />
          {searchQuery && (
            <button onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-txt transition-colors">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Filter chips */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            onClick={() => { setToneFilter(''); setVoiceOnly(false) }}
            className={`px-2.5 py-1 rounded-sm font-sans text-xs transition-colors border ${
              !toneFilter && !voiceOnly
                ? 'bg-txt text-bg border-txt'
                : 'text-muted border-bdr-strong dark:border-bdr hover:text-txt'
            }`}
          >
            All
          </button>
          {TONES.map(t => (
            <button
              key={t.id}
              onClick={() => { setVoiceOnly(false); setToneFilter(toneFilter === t.id ? '' : t.id) }}
              className={`px-2.5 py-1 rounded-sm font-sans text-xs transition-colors border ${
                toneFilter === t.id
                  ? 'bg-txt text-bg border-txt'
                  : 'text-muted border-bdr-strong dark:border-bdr hover:text-txt'
              }`}
            >
              {t.label}
            </button>
          ))}
          <button
            onClick={() => { setToneFilter(''); setVoiceOnly(v => !v) }}
            className={`px-2.5 py-1 rounded-sm font-sans text-xs transition-colors border ${
              voiceOnly
                ? 'bg-txt text-bg border-txt'
                : 'text-muted border-bdr-strong dark:border-bdr hover:text-txt'
            }`}
          >
            My Voice
          </button>
        </div>

        {/* Voice explanation */}
        {voiceOnly && (
          <div className="border-l-[3px] border-l-txt pl-4 py-2">
            <p className="font-sans text-caption text-muted leading-[1.8]">
              These rewrites train ToneSwap to write more like you. Up to 3 saved examples per tone are used in future rewrites.
            </p>
          </div>
        )}

        {/* Content */}
        <div>
          {fetching ? (
            <div className="space-y-0">
              {[0, 1, 2].map(i => (
                <div key={i} className="py-6 border-b border-bdr">
                  <div className="h-3 w-40 bg-overlay/[0.04] mb-4" />
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="h-16 bg-overlay/[0.03]" />
                    <div className="h-16 bg-overlay/[0.03]" />
                  </div>
                </div>
              ))}
            </div>
          ) : displayedItems.length === 0 ? (
            <div className="py-16 text-center">
              <h2 className="font-semibold text-lg text-txt mb-2">No rewrites yet</h2>
              <p className="font-sans text-caption text-muted mb-6 max-w-sm mx-auto">
                {searchQuery.trim()
                  ? `No rewrites match "${searchQuery}".`
                  : voiceOnly
                    ? "You haven't saved any style examples yet."
                    : toneFilter
                      ? `No ${toneLabel(toneFilter)} rewrites saved.`
                      : 'Your saved rewrites will appear here.'}
              </p>
              <button onClick={() => navigate('/')} className="bg-txt text-bg font-sans text-sm px-6 py-2.5 rounded-sm hover:opacity-90 transition-opacity">
                Try it now
              </button>
            </div>
          ) : (<>
            <>
              {displayedItems.map((item, index) => (
                <div
                  key={item.id}
                  className="pt-5 pb-6 border-b border-bdr"
                >
                  {/* Row header */}
                  <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
                    <div className="flex items-center gap-x-2 gap-y-1.5 font-sans text-caption flex-wrap">
                      <span className="text-txt">{toneLabel(item.tone)}</span>
                      <span className="text-muted">/</span>
                      <span className="text-muted">{formatRelativeDate(item.created_at)}</span>
                      <span className="text-muted">/</span>
                      <span className="text-muted">{item.word_count}w</span>
                      {item.voice_score !== null && (
                        <>
                          <span className="text-muted">/</span>
                          {item.voice_score >= 80 ? (
                            <span className="bg-txt text-bg px-1.5 py-[1px] font-medium rounded">
                              {item.voice_score}% match
                            </span>
                          ) : item.voice_score >= 60 ? (
                            <span className="border border-zinc-400 dark:border-zinc-600 text-zinc-500 dark:text-zinc-400 px-1.5 py-[1px]">
                              {item.voice_score}% match
                            </span>
                          ) : (
                            <span className="border border-red-500/60 text-red-500 px-1.5 py-[1px]">
                              {item.voice_score}% match
                            </span>
                          )}
                        </>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => handleSaveStyle(item)}
                        disabled={savingStyleId === item.id}
                        className={`font-sans text-caption transition-colors disabled:opacity-50 ${
                          item.saved_as_style ? 'text-txt' : 'text-muted hover:text-txt'
                        }`}
                      >
                        {item.saved_as_style ? 'Added' : 'Sounds like me'}
                      </button>
                      <button
                        onClick={() => handleShare(item)}
                        className={`font-sans text-caption transition-colors ${
                          item.share_token ? 'text-txt' : 'text-muted hover:text-txt'
                        }`}
                      >
                        {item.share_token ? 'Shared' : 'Share'}
                      </button>
                      <button
                        onClick={() => handleCopy(item)}
                        className="font-sans text-caption text-muted hover:text-txt transition-colors"
                      >
                        Copy
                      </button>
                      <button
                        onClick={() => handleLoad(item)}
                        className="bg-txt text-bg font-sans text-caption px-3 py-1 rounded-sm hover:opacity-90 transition-opacity"
                      >
                        Load
                      </button>
                      <button
                        onClick={() => handleDelete(item.id)}
                        disabled={deletingId === item.id}
                        className="text-muted hover:text-red-500 transition-colors disabled:opacity-50"
                      >
                        <Trash size={14} weight="thin" />
                      </button>
                    </div>
                  </div>

                  {/* Text */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-0">
                    <div className="pr-4 lg:border-r border-bdr">
                      <p className="font-sans text-caption text-muted mb-1.5 pb-1.5 border-b border-bdr">Original</p>
                      <p className="font-sans text-small text-muted dark:text-txt/60 leading-[1.7] line-clamp-3">{item.original_text}</p>
                    </div>
                    <div className="pl-0 lg:pl-4 mt-3 lg:mt-0">
                      <p className="font-sans text-caption text-muted mb-1.5 pb-1.5 border-b border-bdr">Rewritten</p>
                      <p className="font-sans text-small text-txt dark:text-txt/80 leading-[1.7] line-clamp-3">{item.rewritten_text}</p>
                    </div>
                  </div>
                </div>
              ))}
            </>
            {hasMore && !searchQuery.trim() && (
              <div className="flex justify-center pt-6">
                <button
                  onClick={loadMore}
                  disabled={loadingMore}
                  className="font-sans text-caption text-muted border-b border-muted/30 hover:text-txt hover:border-txt/60 pb-0.5 transition-colors disabled:opacity-50"
                >
                  {loadingMore ? 'Loading...' : 'Load more'}
                </button>
              </div>
            )}
          </>)}
        </div>
      </div>
    </div>
    </AppShell>
  )
}
