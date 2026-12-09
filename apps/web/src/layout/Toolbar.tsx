export function Toolbar() {
  return (
    <header className="toolbar">
      <strong>Vemu</strong>
      <span className="project-name">pros-default</span>
      {/* Se habilitan en v0.2 (Build) y v0.3 (Run/Stop) */}
      <button disabled>Build</button>
      <button disabled>Run</button>
      <button disabled>Stop</button>
    </header>
  )
}
