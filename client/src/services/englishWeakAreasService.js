import englishApi from './englishApi';

export const getWeakAreas = async () => {
  const { data } = await englishApi.get('/weak-areas');
  return data;
};
