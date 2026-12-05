// Motor de sonido (Fase 4) con la Web Audio API, sin librerías.
// Tres canales con volumen propio: efectos, voces y ambiente. Los navegadores no dejan sonar nada
// hasta que la persona toca la pantalla, así que el AudioContext se crea en el primer toque.
// Solo se piden archivos que existen en src/sonido/archivos (así no hay errores 404 en la consola):
// mientras no estén los sonidos, el motor simplemente no suena.
import type { AjustesEfectos, Canal } from '../perfil/ajustes';
import type { Sonido } from './eventos';

const ARCHIVOS = import.meta.glob<string>('./archivos/**/*.{ogg,mp3,m4a,webm,wav}', {
  eager: true,
  query: '?url',
  import: 'default',
});

/**
 * Busca las variantes de un sonido: "efectos/golpe" encuentra golpe.ogg, golpe-1.ogg, golpe-2.ogg...
 * Tener varias variantes evita que el mismo golpe suene idéntico cada vez.
 */
export function variantes(nombre: string, rutas: readonly string[]): string[] {
  const escapado = nombre.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const patron = new RegExp(`^\\./archivos/${escapado}(-\\d+)?\\.[a-z0-9]+$`);
  return rutas.filter((r) => patron.test(r)).sort();
}

/**
 * Las voces suenan bajas en el parlante del celular (pedido de Eric): el canal de voces lleva un
 * refuerzo de volumen y un limitador, para que suban sin saturarse en las frases más gritadas.
 */
const REFUERZO_VOCES = 2.2;
const refuerzo = (canal: Canal): number => (canal === 'voces' ? REFUERZO_VOCES : 1);

class MotorSonido {
  private ctx: AudioContext | null = null;
  private canales = new Map<Canal, GainNode>();
  private buffers = new Map<string, Promise<AudioBuffer | null>>();
  private volumen: Record<Canal, number> = { efectos: 0.8, voces: 0.9, ambiente: 0.35 };
  private quiereAmbiente = false;
  private fuenteAmbiente: AudioBufferSourceNode | null = null;

  /** Se llama en el primer toque o tecla: recién ahí el navegador deja sonar. */
  desbloquear(): void {
    if (typeof AudioContext === 'undefined') return;
    if (!this.ctx) {
      this.ctx = new AudioContext();
      for (const canal of ['efectos', 'voces', 'ambiente'] as Canal[]) {
        const g = this.ctx.createGain();
        g.gain.value = this.volumen[canal] * refuerzo(canal);
        if (canal === 'voces') {
          // Limitador: con el refuerzo, los picos se aplastan en vez de romperse.
          const limitador = this.ctx.createDynamicsCompressor();
          limitador.threshold.value = -8;
          limitador.knee.value = 4;
          limitador.ratio.value = 12;
          limitador.attack.value = 0.003;
          limitador.release.value = 0.2;
          g.connect(limitador).connect(this.ctx.destination);
        } else {
          g.connect(this.ctx.destination);
        }
        this.canales.set(canal, g);
      }
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    this.actualizarAmbiente();
  }

  /** Aplica los volúmenes de los ajustes (con una rampa corta para que no haga "clic"). */
  configurar(a: AjustesEfectos): void {
    this.volumen = { ...a.volumen };
    if (this.ctx) {
      for (const [canal, g] of this.canales) g.gain.setTargetAtTime(this.volumen[canal] * refuerzo(canal), this.ctx.currentTime, 0.05);
    }
  }

  /** El murmullo del café: suena solo si está activado en ajustes y la persona está en la mesa. */
  ambiente(activo: boolean): void {
    this.quiereAmbiente = activo;
    this.actualizarAmbiente();
  }

  efectos(sonidos: readonly Sonido[]): void {
    sonidos.forEach((s, i) => this.reproducir('efectos', `efectos/${s.id}`, s.volumen, i * 0.09));
  }

  /** Reproduce un archivo en un canal. Devuelve cuándo termina (para encadenar voces). */
  async reproducir(canal: Canal, nombre: string, volumen = 1, demora = 0): Promise<void> {
    const ctx = this.ctx;
    const salida = this.canales.get(canal);
    if (!ctx || !salida || ctx.state !== 'running') return;
    const opciones = variantes(nombre, Object.keys(ARCHIVOS));
    if (opciones.length === 0) return;
    const elegida = opciones[Math.floor(Math.random() * opciones.length)]!;
    const buffer = await this.cargar(ARCHIVOS[elegida]!);
    if (!buffer) return;
    const fuente = ctx.createBufferSource();
    fuente.buffer = buffer;
    // Los efectos varían un poco de tono: dos golpes seguidos nunca suenan calcados.
    if (canal === 'efectos') fuente.playbackRate.value = 0.94 + Math.random() * 0.12;
    const g = ctx.createGain();
    g.gain.value = volumen;
    fuente.connect(g).connect(salida);
    await new Promise<void>((listo) => {
      fuente.onended = () => listo();
      fuente.start(ctx.currentTime + demora);
    });
  }

  private cargar(url: string): Promise<AudioBuffer | null> {
    let p = this.buffers.get(url);
    if (!p) {
      p = fetch(url)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
        .then((datos) => this.ctx!.decodeAudioData(datos))
        .catch(() => null);
      this.buffers.set(url, p);
    }
    return p;
  }

  private actualizarAmbiente(): void {
    const ctx = this.ctx;
    const salida = this.canales.get('ambiente');
    if (!this.quiereAmbiente) {
      this.fuenteAmbiente?.stop();
      this.fuenteAmbiente = null;
      return;
    }
    if (!ctx || !salida || this.fuenteAmbiente) return;
    const opciones = variantes('ambiente/cafe', Object.keys(ARCHIVOS));
    if (opciones.length === 0) return;
    void this.cargar(ARCHIVOS[opciones[0]!]!).then((buffer) => {
      if (!buffer || !this.quiereAmbiente || this.fuenteAmbiente) return;
      const fuente = ctx.createBufferSource();
      fuente.buffer = buffer;
      fuente.loop = true;
      fuente.connect(salida);
      fuente.start();
      this.fuenteAmbiente = fuente;
    });
  }
}

/** Un solo motor para toda la app. */
export const sonido = new MotorSonido();

/** Escucha el primer toque o tecla para desbloquear el audio. Devuelve cómo dejar de escuchar. */
export function escucharDesbloqueo(): () => void {
  const desbloquear = () => sonido.desbloquear();
  addEventListener('pointerdown', desbloquear);
  addEventListener('keydown', desbloquear);
  return () => {
    removeEventListener('pointerdown', desbloquear);
    removeEventListener('keydown', desbloquear);
  };
}
