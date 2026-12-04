import { describe, expect, it } from 'vitest';
import reglas from '../../REGLAS.md?raw';
import { aHtml, limpiarTexto, seccionesParaJugar } from './markdown';

describe('reglas en la app', () => {
  it('saca las referencias a artículos y las marcas internas, sin tocar paréntesis comunes', () => {
    expect(limpiarTexto('### 1.2 Jerarquía para el truco (5.1, 5.2)')).toBe('### 1.2 Jerarquía para el truco');
    expect(limpiarTexto('Sin 8, 9 ni comodines. (Reglamento, p. 1)')).toBe('Sin 8, 9 ni comodines.');
    expect(limpiarTexto('Gana quien gana dos (1.1, Definiciones I).')).toBe('Gana quien gana dos.');
    expect(limpiarTexto('### 2.1 Formato **[Decisión de Eric]**')).toBe('### 2.1 Formato');
    expect(limpiarTexto('Máximo 33 (7 + 6 del mismo palo).')).toBe('Máximo 33 (7 + 6 del mismo palo).');
    expect(limpiarTexto('Las figuras (10, 11, 12) valen 0.')).toBe('Las figuras (10, 11, 12) valen 0.');
    expect(limpiarTexto('al llegar a 16 (Definiciones II, III).')).toBe('al llegar a 16.');
    expect(limpiarTexto('### 2.3 Anotación (9)')).toBe('### 2.3 Anotación');
    expect(limpiarTexto('Señas (7), pica-pica (10), gallo (2.1).')).toBe('Señas, pica-pica, gallo.');
    expect(limpiarTexto('las tablas (4.1, tablas p. 5-10)')).toBe('las tablas');
    expect(limpiarTexto('**[Adaptación a la app]**: es cortesía')).toBe('**En la app**: es cortesía');
    expect(limpiarTexto('Si empatan, sacan de nuevo **[Adaptación a la app]**.')).toBe('Si empatan, sacan de nuevo.');
  });

  it('convierte títulos, listas con sublistas, tablas y negrita', () => {
    const html = aHtml('## Título\n\nUn **párrafo**\nsigue.\n\n- uno\n  sigue uno\n  - sub\n- dos\n\n| A | B |\n|---|---|\n| 1 | 2 |');
    expect(html).toContain('<h3>Título</h3>');
    expect(html).toContain('<p>Un <strong>párrafo</strong> sigue.</p>');
    expect(html).toContain('<li>uno sigue uno<ul><li>sub</li></ul></li><li>dos</li>');
    expect(html).toContain('<th>A</th>');
    expect(html).toContain('<td>2</td>');
  });

  it('el REGLAS.md real: secciones 1 a 8, sin casos de prueba ni marcas de Eric', () => {
    const html = aHtml(seccionesParaJugar(reglas));
    expect(html).toContain('Baraja y valores');
    expect(html).toContain('Irse al mazo');
    expect(html).not.toContain('Casos de prueba');
    expect(html).not.toContain('Decisión de Eric');
    expect(html).not.toMatch(/\(\d+\.\d+/);
    expect(html).not.toContain('Definiciones');
    expect(html).not.toContain('Adaptación');
    expect(html).toContain('(10, 11, 12)');
  });
});
