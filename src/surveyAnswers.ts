import type { Question } from './surveys/types'

export type AnswerValue = string | string[]
export type Answers = Record<string, AnswerValue>

export function isMultipleQuestion(question: Question): boolean {
  return question.selectionMode === 'multiple'
}

export function hasAnswerForQuestion(question: Question, answers: Answers): boolean {
  const value = answers[question.id]
  if (isMultipleQuestion(question)) {
    return Array.isArray(value) && value.length > 0
  }
  return typeof value === 'string' && value.length > 0
}

export function isOptionSelected(question: Question, answers: Answers, option: string): boolean {
  const value = answers[question.id]
  if (isMultipleQuestion(question)) {
    return Array.isArray(value) && value.includes(option)
  }
  return value === option
}

export function formatAnswerForDisplay(value: AnswerValue | undefined): string {
  if (value === undefined) return ''
  if (Array.isArray(value)) return value.join('、')
  return value
}

export function setSingleAnswer(answers: Answers, questionId: string, option: string): Answers {
  return { ...answers, [questionId]: option }
}

export function toggleMultipleAnswer(
  answers: Answers,
  question: Question,
  option: string,
): Answers {
  const current = answers[question.id]
  const selected = Array.isArray(current) ? [...current] : []
  const index = selected.indexOf(option)
  if (index >= 0) {
    selected.splice(index, 1)
    return { ...answers, [question.id]: selected }
  }
  const max = question.maxSelections
  if (max !== undefined && selected.length >= max) {
    return answers
  }
  selected.push(option)
  return { ...answers, [question.id]: selected }
}

export function multipleSelectionHint(question: Question): string | null {
  if (!isMultipleQuestion(question)) return null
  if (question.maxSelections !== undefined) {
    return `※最大${question.maxSelections}つまで選択`
  }
  return '※複数選択可'
}

export function multipleSelectionStatus(
  question: Question,
  answers: Answers,
): string | null {
  if (!isMultipleQuestion(question) || question.maxSelections === undefined) return null
  const value = answers[question.id]
  const count = Array.isArray(value) ? value.length : 0
  return `${count} / ${question.maxSelections} 選択`
}
