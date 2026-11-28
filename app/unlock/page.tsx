export default async function Unlock({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const { e } = await searchParams;
  return (
    <main className="page no-nav" style={{ justifyContent: "center", minHeight: "100dvh" }}>
      <h1 className="title">Munro</h1>
      <div className="sub">One summit at a time.</div>
      <form action="/api/unlock" method="post" className="card">
        <label className="field">
          Passcode
          <input name="code" type="password" autoComplete="current-password" required />
        </label>
        {e && <div className="small" style={{ color: "var(--ember)" }}>That passcode didn't match.</div>}
        <button className="btn primary" type="submit">Unlock</button>
      </form>
    </main>
  );
}
