// Fechas y duraciones: las usan la app y el editor. Sin pantallas ni imports: funciona igual en el navegador y en Node.
// Las fechas se guardan como «aaaa-mm-dd» en la hora local (no UTC: a las 00:30 seguiría siendo ayer).

export const isoDe = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const deIso = iso => { const [a, m, d] = iso.split("-").map(Number); return new Date(a, m - 1, d); };
// Si x tiene esa forma (en un archivo o un estado leído: una fecha rara hace lanzar a deIso y formatear).
export const esFecha = x => typeof x === "string" && /^\d{4}-\d\d-\d\d$/.test(x);
// Hoy más n semanas, como «aaaa-mm-dd» (próxima revisión).
export const enSemanas = n => { const d = new Date(); d.setDate(d.getDate() + 7 * n); return isoDe(d); };

// «3 dic 2026», «15 sept 2026»: los meses como los da Intl es-ES (ADR 0020), sin el punto.
const formatoFecha = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", year: "numeric" });
export const formatear = d => formatoFecha.format(d).replace(".", "");
export const fechaTs = ts => formatear(new Date(ts));

// Segundos → «m:ss» (descansos y temporizador).
export const minSeg = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
// Segundos → «45 s», «2 min», «1:30 min» (tiempo de los ejercicios de tiempo).
export const duracion = s => (s >= 60 && s % 60 === 0 ? `${s / 60} min` : s < 60 ? `${s} s` : `${minSeg(s)} min`);
