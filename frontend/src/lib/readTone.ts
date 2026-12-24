// How a draft reads (casual, formal, academic, expressive), from word and
// sentence statistics in the browser: no API call. Null under 20 words or
// when nothing stands out.
export function detectInputTone(text: string): string | null {
  const words = text.trim().split(/\s+/).filter(Boolean)
  if (words.length < 20) return null

  const lower = text.toLowerCase()

  const contractions = (text.match(/\b(I'm|it's|don't|can't|won't|we're|they're|I've|I'll|that's|there's|isn't|aren't|wasn't|weren't|hasn't|haven't|wouldn't|couldn't|shouldn't|you're|you've|you'll|he's|she's|let's|I'd|we'd|they'd)\b/gi) || []).length
  const formalTransitions = (lower.match(/\b(furthermore|moreover|however|therefore|thus|consequently|nevertheless|subsequently|accordingly|notwithstanding|whereas|therein|hitherto|thereof|aforementioned|herein)\b/g) || []).length
  const academicMarkers = (lower.match(/\b(suggests|indicates|demonstrates|signifies|evidence|findings|research|analysis|study|examination|investigation|hypothesis|methodology|framework|paradigm|discourse|literature|theoretical|empirical|quantitative|qualitative|variables)\b/g) || []).length
  const casualMarkers = (lower.match(/\b(kinda|gonna|wanna|gotta|tbh|lol|btw|yeah|okay|cool|awesome|stuff|like|so just|really|pretty|super|totally|honestly|basically|literally|anyways)\b/g) || []).length
  const exclamations = (text.match(/!/g) || []).length

  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0)
  const avgSentenceLen = sentences.length > 0 ? words.length / sentences.length : 20
  const avgWordLen = words.reduce((sum, w) => sum + w.replace(/[^a-zA-Z]/g, '').length, 0) / words.length

  let casual = 0, professional = 0, academic = 0, creative = 0

  if (contractions > 2) casual += 3
  else if (contractions > 0) casual += 1

  if (formalTransitions > 1) academic += 3
  else if (formalTransitions > 0) { professional += 1; academic += 2 }

  if (academicMarkers > 2) academic += 4
  else if (academicMarkers > 0) academic += 2

  if (casualMarkers > 3) casual += 4
  else if (casualMarkers > 1) casual += 2

  if (exclamations > 2) { casual += 2; creative += 2 }
  else if (exclamations > 0) creative += 1

  if (avgSentenceLen > 25) { academic += 2; professional += 1 }
  else if (avgSentenceLen < 11) { casual += 2; creative += 1 }

  if (avgWordLen > 6) { academic += 2; professional += 1 }
  else if (avgWordLen < 4) casual += 1

  const scores: [string, number][] = [['casual', casual], ['professional', professional], ['academic', academic], ['creative', creative]]
  scores.sort((a, b) => b[1] - a[1])
  if (scores[0][1] === 0) return null
  return scores[0][0]
}
