export default function Loader({ fullPage = false, text = 'Loading...' }) {
  return (
    <div className={fullPage ? 'loader loader-full' : 'loader'}>
      <div className="spinner" />
      <span>{text}</span>
    </div>
  );
}
