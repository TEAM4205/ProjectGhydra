// Iconos simples (solo del editor: VEXos no dibuja los dispositivos ADI). SVG en línea, 24x24.
const svg = (body: string) =>
  'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#cfd8dc" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`)

export const icons = {
  analogIn: svg('<path d="M2 12c3-9 5-9 8 0s5 9 8 0 2-3 4-3"/>'),
  analogOut: svg('<path d="M2 12c2-6 4-6 6 0s4 6 6 0"/><path d="M16 12h6m-3-3 3 3-3 3"/>'),
  potentiometer: svg('<circle cx="12" cy="13" r="7"/><path d="M12 13 8 7"/><path d="M4 21l2-2m12 0 2 2"/>'),
  digitalIn: svg('<rect x="3" y="14" width="18" height="6" rx="1.5"/><path d="M8 14V9h8v5"/><path d="M12 9V4"/>'),
  digitalOut: svg('<path d="M9 17h6M10 20h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.4.4.5.8.5 1.1h6c0-.3.1-.7.5-1.1A6 6 0 0 0 12 3Z"/>'),
  motor: svg('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/><path d="M12 4v6m0 4v6M4 12h6m4 0h6"/>'),
  encoder: svg('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/><path d="M12 4v3m0 10v3M4 12h3m10 0h3M6.3 6.3l2.1 2.1m7.2 7.2 2.1 2.1m0-11.4-2.1 2.1m-7.2 7.2-2.1 2.1"/>'),
  ultrasonic: svg('<circle cx="7" cy="12" r="4"/><circle cx="17" cy="12" r="4"/><path d="M7 4V3m10 1V3m-10 17v1m10-1v1"/>'),
  gyro: svg('<circle cx="12" cy="12" r="8"/><path d="M12 4v8l4 3"/><path d="m18 3 2 3-3 1"/>'),
  led: svg('<circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/><path d="M5 6v2m7-2v2m7-2v2"/>'),
}
