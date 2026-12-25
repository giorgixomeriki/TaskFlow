/** Marks the part of the text that was searched for. */
export default function Highlight({ text, search }) {
  const wanted = (search ?? '').trim().toLowerCase().replace(/^to (?=..)/, '');
  const at = wanted.length > 1 ? text.toLowerCase().indexOf(wanted) : -1;
  if (at < 0) return text;
  return <>{text.slice(0, at)}<mark>{text.slice(at, at + wanted.length)}</mark>{text.slice(at + wanted.length)}</>;
}
