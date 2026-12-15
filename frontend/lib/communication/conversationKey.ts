/** Where a scenario's unfinished talk is kept: one per course. English keeps the plain id it was saved under before. */
export const conversationKey = (language: string, scenarioId: string) => (language === 'en' ? scenarioId : `${language}:${scenarioId}`);
