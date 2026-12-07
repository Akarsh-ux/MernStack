export default function StatCard({ label, value, icon: Icon, hint, tone = 'primary' }) {
  return (
    <div className="card stat-card">
      <div className={`stat-icon stat-${tone}`}>
        <Icon size={22} />
      </div>
      <div>
        <p className="stat-label">{label}</p>
        <h3 className="stat-value">{value}</h3>
        {hint && <small className="muted">{hint}</small>}
      </div>
    </div>
  );
}
