import { useState, useEffect } from 'react'
import { Helmet } from 'react-helmet-async'
import { useParams, Link } from 'react-router-dom'
import { ArrowRight, Clock, FileText } from '@phosphor-icons/react'
import { historyApi, SharedRewrite as SharedRewriteType } from '../lib/api'
import { toneLabel } from '../lib/tones'

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export default function SharedRewrite() {
  const { shareToken } = useParams<{ shareToken: string }>()
  const [rewrite, setRewrite] = useState<SharedRewriteType | null>(null)
  const [error, setError] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!shareToken) return
    historyApi.getShared(shareToken)
      .then(setRewrite)
      .catch(() => setError(true))
      .finally(() => setLoading(false))
  }, [shareToken])

  if (loading) return (
    <div className="min-h-screen pt-24 px-6 sm:px-8 pb-16">
      <div className="max-w-3xl mx-auto">
        <div className="border border-bdr p-6 animate-pulse space-y-4">
          <div className="h-6 w-48 bg-overlay/[0.06]" />
          <div className="h-4 w-32 bg-overlay/[0.04]" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
            <div className="bg-overlay/[0.03] p-4 h-32" />
            <div className="bg-overlay/[0.03] p-4 h-32" />
          </div>
        </div>
      </div>
    </div>
  )

  if (error || !rewrite) return (
    <div className="min-h-screen pt-24 px-6 sm:px-8 pb-16">
      <div className="max-w-3xl mx-auto">
        <div
          className="border border-bdr p-6 sm:p-12 text-center"
        >
          <div className="w-14 h-14 bg-red-600/10 border border-red-500/20 flex items-center justify-center mx-auto mb-5">
            <FileText className="w-7 h-7 text-red-400/50" />
          </div>
          <h2 className="font-semibold text-lg text-txt mb-2">Rewrite not found</h2>
          <p className="font-sans text-caption text-muted mb-6">This shared link may have expired or been removed.</p>
          <Link to="/" className="btn-primary text-sm px-6 py-2.5 inline-block">
            Try ToneSwap
          </Link>
        </div>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen pt-24 px-6 sm:px-8 pb-16">
      <Helmet>
        <title>Shared Rewrite | ToneSwap</title>
        <meta name="robots" content="noindex,nofollow" />
      </Helmet>
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="font-semibold text-xl text-txt mb-2">Shared Rewrite</h1>
          <div className="flex items-center gap-3 font-sans text-caption text-muted">
            <span className="text-txt">{toneLabel(rewrite.tone)}</span>
            <span className="text-bdr-strong">&middot;</span>
            <div className="flex items-center gap-1">
              <Clock className="w-3 h-3" />
              <span>{formatDate(rewrite.created_at)}</span>
            </div>
            <span className="text-bdr-strong">&middot;</span>
            <span>{rewrite.word_count}w</span>
          </div>
        </div>

        <div
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="bg-surface-hover dark:bg-overlay/[0.03] border border-bdr border-t-2 border-t-muted p-5">
              <p className="font-sans text-caption text-muted mb-2">Original</p>
              <p className="text-sm text-txt/60 leading-relaxed whitespace-pre-wrap">{rewrite.original_text}</p>
            </div>
            <div className="bg-white dark:bg-surface border border-bdr border-t-2 border-t-txt p-5">
              <p className="font-sans text-caption text-txt mb-2">Rewritten</p>
              <p className="text-sm text-txt/60 leading-relaxed whitespace-pre-wrap">{rewrite.rewritten_text}</p>
            </div>
          </div>
        </div>

        <div
        >
          <p className="font-sans text-caption text-muted mb-3">Want to rewrite your own text?</p>
          <Link
            to="/"
            className="btn-primary text-sm px-6 py-2.5 inline-flex items-center gap-2"
          >
            Try ToneSwap free <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  )
}
