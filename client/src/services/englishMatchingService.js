import englishApi from './englishApi';

export const getMatchingCandidates = async ({ source, topic, level, count }) => {
  const { data } = await englishApi.get('/vocabulary/matching/candidates', {
    params: { source, topic: topic || undefined, level: level || undefined, count },
  });
  return data;
};

export const completeMatchingRound = async (payload) => {
  const { data } = await englishApi.post('/vocabulary/matching/rounds', payload);
  return data;
};

export const getMatchingStats = async () => {
  const { data } = await englishApi.get('/vocabulary/matching/stats');
  return data;
};
