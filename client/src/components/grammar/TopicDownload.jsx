import { Link } from 'react-router-dom';
import { grammarOffline, useGrammarOffline } from '../../offline/offline';
import Icon from '../vocab/Icon';

/** Keeps one topic on this device: the explanation, its pictures, its comparisons and its exercises. */
export default function TopicDownload({ slug, notify }) {
  const { days, busy, failed } = useGrammarOffline();
  if (days.some((d) => d.date === slug) && !busy[slug]) return <Link to={`/offline/grammar/${slug}`} className="vs-btn"><span className="vs-good vs-row"><Icon name="check" /></span>Downloaded</Link>;
  const download = async () => notify(await grammarOffline.download(slug) ? 'Downloaded. You can study this topic without a connection.' : 'The download didn’t finish. Check the connection and try again.');
  return <button type="button" className="vs-btn" disabled={!!busy[slug]} onClick={download}><Icon name="download" />{busy[slug] ? 'Downloading…' : failed[slug] ? 'Try the download again' : 'Download for offline'}</button>;
}
