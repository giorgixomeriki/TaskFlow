import accountStore from '../vocab/accountStore';

/** Offline practice that was started and not finished, by topic, or by topic and comparison. */
const runs = accountStore('grammar-running', {});
export const runKey = (slug, comparison) => (comparison ? `${slug}/${comparison}` : slug);
export const keepRun = (key, run) => { const { [key]: _, ...others } = runs.get(); runs.set(run ? { ...others, [key]: run } : others); };
export default runs;
