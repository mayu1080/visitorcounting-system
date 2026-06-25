/**
 * 公開アンケート回答の受け口。service_role で survey_responses にのみ書き込む。
 * configKey / answers 以外のメタデータはクライアントを信用せずサーバー側で固定する。
 *
 * 新規案件を追加したら、このファイルの SURVEY_REGISTRY にエントリを追加すること
 * （フロントの src/surveyConfig.ts と整合させる）。
 *
 * answerSchemaVersion 1: 全設問が単一選択（string）。名取 v1 用。検証ロジックは変更しない。
 * answerSchemaVersion 2: 単一選択 + 複数選択（string | string[]）。茨城以降。
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1'

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

type RegistryQuestion = {
  id: string
  options: string[]
  selectionMode?: 'single' | 'multiple'
  maxSelections?: number
}

type SurveyEntry = {
  answerSchemaVersion: 1 | 2
  eventId: string
  surveyVersion: string
  questions: RegistryQuestion[]
}

type CleanedAnswersV1 = Record<string, string>
type CleanedAnswersV2 = Record<string, string | string[]>

/** 許可する survey config キーと、INSERT に使う固定値・バリデーション用設問 */
const SURVEY_REGISTRY: Record<string, SurveyEntry> = {
  default: {
    answerSchemaVersion: 1,
    eventId: 'natori-park',
    surveyVersion: 'v1.0.0_2026-05-13',
    questions: [
      {
        id: 'q1',
        options: ['1人', '2人', '3人', '4名以上'],
      },
      {
        id: 'q2',
        options: ['0~1歳', '2~3歳', '4~6歳', '7歳以上'],
      },
      {
        id: 'q3',
        options: ['名取市内', '仙台市内', 'それ以外の地域'],
      },
      {
        id: 'q4',
        options: ['初めて', '2回目', '3回目', '4回以上'],
      },
    ],
  },
  'natori-park': {
    answerSchemaVersion: 1,
    eventId: 'natori-park',
    surveyVersion: 'v1.0.0_2026-05-13',
    questions: [
      {
        id: 'q1',
        options: ['1人', '2人', '3人', '4名以上'],
      },
      {
        id: 'q2',
        options: ['0~1歳', '2~3歳', '4~6歳', '7歳以上'],
      },
      {
        id: 'q3',
        options: ['名取市内', '仙台市内', 'それ以外の地域'],
      },
      {
        id: 'q4',
        options: ['初めて', '2回目', '3回目', '4回以上'],
      },
    ],
  },
  'ibaraki-vanilladome': {
    answerSchemaVersion: 2,
    eventId: 'ibaraki-vanilladome',
    surveyVersion: 'v1.0.0_2026-06-25',
    questions: [
      {
        id: 'q1',
        options: ['とても満足', '満足', 'どちらともいえない', 'やや不満', '不満'],
      },
      {
        id: 'q2',
        selectionMode: 'multiple',
        options: [
          '植物のライトアップがきれいだった',
          'ライトショーの音楽や光の演出',
          '夜の植物園ならではの雰囲気',
          '子どもが楽しんでいたこと',
          '写真・動画を撮りたくなる場所があったこと',
          '園内を歩きながら楽しめたこと',
          '非日常感・特別感があったこと',
        ],
      },
      {
        id: 'q3',
        selectionMode: 'multiple',
        options: [
          'ライトアップされている植物をもっと増やしてほしい',
          'ライトショーの回数や時間を増やしてほしい',
          '音楽や演出にもっと迫力がほしい',
          '園内の順路や案内表示をわかりやすくしてほしい',
          '写真を撮れるスポットを増やしてほしい',
          '子どもが参加できる体験要素がほしい',
          '休憩できる場所がもっとあるとよい',
          '夜間の安全面・足元の明るさを改善してほしい',
        ],
      },
      {
        id: 'q4',
        options: [
          '幻想的・ロマンチックな雰囲気',
          '子どもがワクワクする冒険感のある雰囲気',
          '学びや発見がある雰囲気',
          '写真映えする華やかな雰囲気',
          '音楽フェスのようなにぎやかな雰囲気',
          '静かにゆっくり楽しめる雰囲気',
        ],
      },
      {
        id: 'q5',
        selectionMode: 'multiple',
        maxSelections: 3,
        options: [
          '光るスタンプラリー・ナイトラリー',
          '子ども向けの探検マップやミッション企画',
          '植物や生き物について学べるクイズ企画',
          '親子で撮影できるフォトスポット',
          'シャボン玉・ミスト・香りなどを使った幻想的な演出',
          '音楽に合わせたライトショーの追加演出',
          '期間限定のフード・ドリンク販売',
          'ワークショップ・工作体験',
          'キャラクターや物語性のある演出',
          'プロジェクションマッピング',
        ],
      },
      {
        id: 'q6',
        selectionMode: 'multiple',
        options: [
          '足元が暗くて歩きづらかった',
          '順路がわかりにくかった',
          '混雑していて見づらかった',
          '子どもが飽きてしまった',
          'ベビーカーで移動しづらかった',
          '休憩場所が少なかった',
          'トイレや売店の場所がわかりにくかった',
          '音が大きい／小さいと感じた',
        ],
      },
    ],
  },
}

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

function parseSubmitEnvironment(): string {
  const raw = Deno.env.get('SUBMIT_ENVIRONMENT')?.trim()
  if (raw !== 'test' && raw !== 'production') {
    throw new Error(
      'SUBMIT_ENVIRONMENT must be set to "test" or "production" (Supabase Edge Function secrets)',
    )
  }
  return raw
}

function hasExpectedQuestionKeys(
  answers: Record<string, unknown>,
  expectedIds: string[],
): boolean {
  const keys = Object.keys(answers)
  if (keys.length !== expectedIds.length) {
    return false
  }
  const keySet = new Set(keys)
  for (const id of expectedIds) {
    if (!keySet.has(id)) return false
  }
  for (const extra of keys) {
    if (!expectedIds.includes(extra)) return false
  }
  return true
}

/** 名取 v1: 変更しない */
function validateAnswersV1(
  entry: SurveyEntry,
  answersRaw: unknown,
): CleanedAnswersV1 | null {
  if (answersRaw === null || typeof answersRaw !== 'object' || Array.isArray(answersRaw)) {
    return null
  }
  const answers = answersRaw as Record<string, unknown>
  const expectedIds = entry.questions.map((q) => q.id)
  if (!hasExpectedQuestionKeys(answers, expectedIds)) {
    return null
  }

  const cleaned: CleanedAnswersV1 = {}
  for (const q of entry.questions) {
    const v = answers[q.id]
    if (typeof v !== 'string' || v.length === 0 || v.length > 500) {
      return null
    }
    if (!q.options.includes(v)) {
      return null
    }
    cleaned[q.id] = v
  }
  return cleaned
}

function validateAnswersV2(
  entry: SurveyEntry,
  answersRaw: unknown,
): CleanedAnswersV2 | null {
  if (answersRaw === null || typeof answersRaw !== 'object' || Array.isArray(answersRaw)) {
    return null
  }
  const answers = answersRaw as Record<string, unknown>
  const expectedIds = entry.questions.map((q) => q.id)
  if (!hasExpectedQuestionKeys(answers, expectedIds)) {
    return null
  }

  const cleaned: CleanedAnswersV2 = {}
  for (const q of entry.questions) {
    const v = answers[q.id]
    const isMultiple = q.selectionMode === 'multiple'

    if (isMultiple) {
      if (!Array.isArray(v) || v.length === 0) {
        return null
      }
      if (q.maxSelections !== undefined && v.length > q.maxSelections) {
        return null
      }
      const seen = new Set<string>()
      const selected: string[] = []
      for (const item of v) {
        if (typeof item !== 'string' || item.length === 0 || item.length > 500) {
          return null
        }
        if (!q.options.includes(item) || seen.has(item)) {
          return null
        }
        seen.add(item)
        selected.push(item)
      }
      cleaned[q.id] = selected
      continue
    }

    if (typeof v !== 'string' || v.length === 0 || v.length > 500) {
      return null
    }
    if (!q.options.includes(v)) {
      return null
    }
    cleaned[q.id] = v
  }
  return cleaned
}

function validateAnswers(
  entry: SurveyEntry,
  answersRaw: unknown,
): CleanedAnswersV1 | CleanedAnswersV2 | null {
  if (entry.answerSchemaVersion === 1) {
    return validateAnswersV1(entry, answersRaw)
  }
  return validateAnswersV2(entry, answersRaw)
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405)
  }

  let submitEnv: string
  try {
    submitEnv = parseSubmitEnvironment()
  } catch (e) {
    console.error(e)
    return jsonResponse({ error: 'Server misconfiguration' }, 500)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')?.trim()
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')?.trim()
  if (!supabaseUrl || !serviceKey) {
    console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY')
    return jsonResponse({ error: 'Server misconfiguration' }, 500)
  }

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400)
  }

  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    return jsonResponse({ error: 'Body must be a JSON object' }, 400)
  }

  const { configKey, answers } = body as { configKey?: unknown; answers?: unknown }
  if (typeof configKey !== 'string' || configKey.trim() === '') {
    return jsonResponse({ error: 'configKey is required' }, 400)
  }

  const key = configKey.trim()
  const entry = SURVEY_REGISTRY[key]
  if (!entry) {
    return jsonResponse({ error: 'Unknown configKey' }, 400)
  }

  const cleaned = validateAnswers(entry, answers)
  if (!cleaned) {
    return jsonResponse({ error: 'Invalid answers' }, 400)
  }

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const submittedAt = new Date().toISOString()

  const { error: insertError } = await admin.from('survey_responses').insert({
    event_id: entry.eventId,
    environment: submitEnv,
    survey_version: entry.surveyVersion,
    answers: cleaned,
    submitted_at: submittedAt,
  })

  if (insertError) {
    console.error('insert failed', insertError)
    return jsonResponse({ error: 'Failed to save response' }, 500)
  }

  return jsonResponse({ ok: true }, 200)
})
