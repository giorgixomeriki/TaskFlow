import { Link } from 'react-router-dom';

const HOME = '/english/vocabulary';
const PLACES = [
  [`${HOME}/explore/compare`, 'Easy to confuse', 'Say or tell, make or do, since or for: the difference, then exercises'],
  [`${HOME}/explore/families`, 'Word families', 'Succeed, success, successful: learn the forms of one word together'],
  [`${HOME}/explore/stories`, 'Short stories', 'Read or hear words you are learning, then answer and retell'],
  [`${HOME}/listen`, 'Walk and listen', 'Hands-free: a word, a pause, its meaning, an example'],
];

export default function VocabularyExplorePage() {
  return (
    <div className="vs-page">
      <div className="vs-stack">
        <h1 className="vs-title">Explore</h1>
        <div className="vs-grid">{PLACES.map(([to, name, about]) => <Link key={to} to={to} className="vs-card vs-tile vs-stage"><h3>{name}</h3><span className="vs-muted">{about}</span></Link>)}</div>
      </div>
    </div>
  );
}
