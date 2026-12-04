// Las reglas que tomamos como válidas (REGLAS.md, aprobadas por Eric) pasadas a HTML para leerlas
// en la app. Es un conversor chico para lo que usa ese archivo: títulos, párrafos, listas, tablas,
// negrita y código. Se sacan las referencias a artículos del PDF y las marcas internas.

const escapar = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * ¿Es una referencia al reglamento? "(5.1, 5.2)", "(9)", "(Reglamento, p. 1)", "(Definiciones II, III)".
 * No lo es un paréntesis con contenido, como "(10, 11, 12)" (las figuras) o "(7 + 6 del mismo palo)".
 */
function esReferencia(dentro: string): boolean {
  const partes = dentro.split(',').map((x) => x.trim());
  if (/^(Reglamento|Definiciones)/.test(partes[0]!)) return true;
  if (partes.length === 1) return /^\d+(\.\d+)*$/.test(partes[0]!);
  const valida = (x: string) => /^\d+(\.\d+)*$/.test(x) || /^(Definiciones )?[IVX]+$/.test(x) || /^(tablas )?p\. [\d-]+$/.test(x);
  return partes.every(valida) && partes.some((x) => /\d\.\d/.test(x) || /^Definiciones/.test(x));
}

export function limpiarTexto(t: string): string {
  return t
    .replace(/\s*\*\*\[Decisión de Eric[^\]]*\]\*\*/g, '')
    .replace(/\s*\[Decisión de Eric[^\]]*\]/g, '')
    // "[Adaptación a la app]: ..." abre una aclaración; al final de una oración, solo se saca.
    .replace(/\*\*\[Adaptación a la app\]\*\*:/g, '**En la app**:')
    .replace(/\s*\*\*\[Adaptación a la app\]\*\*/g, '')
    .replace(/\s*\[Adaptación a la app\]/g, '')
    .replace(/\s\(([^()]*)\)/g, (todo, dentro: string) => (esReferencia(dentro) ? '' : todo));
}

function enLinea(t: string): string {
  return escapar(limpiarTexto(t))
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`(.+?)`/g, '<code>$1</code>');
}

/** Solo las secciones para el jugador: de "## 1." hasta antes de "## 9." (decisiones y casos de prueba). */
export function seccionesParaJugar(md: string): string {
  const desde = md.indexOf('\n## 1.');
  const hasta = md.indexOf('\n## 9.');
  return md.slice(desde < 0 ? 0 : desde, hasta < 0 ? undefined : hasta);
}

export function aHtml(md: string): string {
  const lineas = md.replace(/\r/g, '').split('\n');
  const html: string[] = [];
  let i = 0;
  while (i < lineas.length) {
    const l = lineas[i]!;
    if (!l.trim() || l.trim() === '---') {
      i++;
    } else if (/^#{1,4} /.test(l)) {
      const nivel = Math.min(4, l.match(/^#+/)![0].length + 1); // "##" del archivo → h3 en la pantalla
      html.push(`<h${nivel}>${enLinea(l.replace(/^#+ /, ''))}</h${nivel}>`);
      i++;
    } else if (l.startsWith('|')) {
      const filas: string[][] = [];
      while (i < lineas.length && lineas[i]!.startsWith('|')) {
        const celdas = lineas[i]!.slice(1, -1).split('|').map((c) => c.trim());
        if (!celdas.every((c) => /^:?-+:?$/.test(c))) filas.push(celdas);
        i++;
      }
      const [cabecera, ...cuerpo] = filas;
      html.push(
        `<div class="tabla-reglas"><table><thead><tr>${cabecera!.map((c) => `<th>${enLinea(c)}</th>`).join('')}</tr></thead><tbody>${cuerpo
          .map((f) => `<tr>${f.map((c) => `<td>${enLinea(c)}</td>`).join('')}</tr>`)
          .join('')}</tbody></table></div>`,
      );
    } else if (/^\s*- /.test(l)) {
      // Lista (los renglones con sangría siguen el ítem anterior; "  - " es una sublista).
      const items: { texto: string; sub: boolean }[] = [];
      while (i < lineas.length && (/^\s*- /.test(lineas[i]!) || (/^\s{2,}\S/.test(lineas[i]!) && items.length > 0))) {
        const x = lineas[i]!;
        if (/^\s*- /.test(x)) items.push({ texto: x.replace(/^\s*- /, ''), sub: /^\s{2,}- /.test(x) });
        else items[items.length - 1]!.texto += ' ' + x.trim();
        i++;
      }
      let salida = '<ul>';
      let abierta = false;
      for (const it of items) {
        if (it.sub && !abierta) {
          salida = salida.replace(/<\/li>$/, '') + '<ul>';
          abierta = true;
        } else if (!it.sub && abierta) {
          salida += '</ul></li>';
          abierta = false;
        }
        salida += `<li>${enLinea(it.texto)}</li>`;
      }
      if (abierta) salida += '</ul></li>';
      html.push(salida + '</ul>');
    } else {
      const parrafo: string[] = [];
      while (i < lineas.length && lineas[i]!.trim() && !/^(#|\||\s*- |---)/.test(lineas[i]!)) parrafo.push(lineas[i++]!.trim());
      html.push(`<p>${enLinea(parrafo.join(' '))}</p>`);
    }
  }
  return html.join('\n');
}
