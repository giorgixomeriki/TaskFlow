import englishApi from './englishApi';

export const getTodayPlan = async () => {
  const { data } = await englishApi.get('/daily/today');
  return data;
};

export const setDailyStepStatus = async (step, status) => {
  const { data } = await englishApi.post(`/daily/steps/${step}`, { status });
  return data;
};
