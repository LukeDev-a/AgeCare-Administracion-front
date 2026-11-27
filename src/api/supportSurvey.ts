import { accessRequest } from './accountAccess';

export interface SurveyInfo { number: number; expires_at: string; answered: boolean }
export interface SurveyAnswer { token: string; score: number; resolution: 'yes' | 'partially' | 'no'; comment?: string }
export const inspectSupportSurvey = (token: string, signal?: AbortSignal) =>
  accessRequest<SurveyInfo>('/support/surveys/inspect', { token }, false, signal);
export const answerSupportSurvey = (body: SurveyAnswer) =>
  accessRequest<{ message: string }>('/support/surveys/answer', body);
