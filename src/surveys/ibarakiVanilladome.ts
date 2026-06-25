import type { SurveyConfig } from './types'
import raw from './ibaraki-vanilladome-survey.json'
import { loadSurveyFromJson } from './loadSurveyJson'

export const ibarakiVanilladomeSurvey: SurveyConfig = loadSurveyFromJson(raw)
