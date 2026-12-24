import { useEffect, useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { voiceApi } from '../../lib/api'
import Workspace, { type Preset } from './Workspace'

// The workspace on a public page (homepage hero and tool pages). Signed-in
// visitors get their voice sample count, so steps can say "in your voice".

interface Props {
  surface: 'home' | 'tool'
  preset?: Preset
  tryOwn?: number
  onWorkingChange?: (working: boolean) => void
}

export default function EmbeddedWorkspace({ surface, preset, tryOwn, onWorkingChange }: Props) {
  const { user } = useAuth()
  const [voiceSampleCount, setVoiceSampleCount] = useState(0)
  useEffect(() => {
    if (!user) { setVoiceSampleCount(0); return }
    let cancelled = false
    voiceApi.getProfile().then(v => { if (!cancelled) setVoiceSampleCount(v.sample_count ?? 0) }).catch(() => { /* keep 0 */ })
    return () => { cancelled = true }
  }, [user])

  return (
    <div className="relative overflow-hidden rounded-lg border border-bdr-strong bg-bg shadow-[0_30px_90px_-30px_rgb(0_0_0/0.35)] dark:shadow-[0_30px_90px_-20px_rgb(0_0_0/0.8)] lg:h-[680px]">
      <Workspace surface={surface} preset={preset} voiceSampleCount={voiceSampleCount} tryOwn={tryOwn} onWorkingChange={onWorkingChange} />
    </div>
  )
}
