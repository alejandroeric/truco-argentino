import { NOMBRES_DIFICULTAD } from '../ia/niveles';
import type { Dificultad } from '../ia/tipos';
import { totales, type Perfil } from '../perfil/almacen';

export function Estadisticas({ perfil, onVolver }: { perfil: Perfil; onVolver: () => void }) {
  const t = totales(perfil);
  const jugados = t.ganados + t.perdidos;
  return (
    <main className="pantalla">
      <div className="encabezado">
        <h1>Mis estadísticas</h1>
        <button className="enlace" onClick={onVolver}>
          Volver
        </button>
      </div>

      {jugados === 0 ? (
        <section className="cartel">
          <p>Todavía no jugaste ningún partido. Cuando termines uno, acá vas a ver cómo te fue contra cada nivel.</p>
        </section>
      ) : (
        <section className="cartel">
          <p className="total">
            <strong>{t.ganados}</strong> {t.ganados === 1 ? 'ganado' : 'ganados'} de <strong>{jugados}</strong>{' '}
            {jugados === 1 ? 'partido' : 'partidos'}
          </p>
          <table className="tabla-estadisticas">
            <caption className="nota">Por dificultad</caption>
            <thead>
              <tr>
                <th scope="col">Rival</th>
                <th scope="col">Ganados</th>
                <th scope="col">Perdidos</th>
              </tr>
            </thead>
            <tbody>
              {(Object.keys(NOMBRES_DIFICULTAD) as Dificultad[]).map((d) => (
                <tr key={d}>
                  <th scope="row">{NOMBRES_DIFICULTAD[d]}</th>
                  <td>{perfil.estadisticas[d].ganados}</td>
                  <td>{perfil.estadisticas[d].perdidos}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </main>
  );
}
