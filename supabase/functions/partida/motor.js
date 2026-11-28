// GENERADO por scripts/empaquetar-motor.mjs desde src/motor. No editar a mano.
// src/motor/cartas.ts
const PALOS = [
	"espada",
	"basto",
	"oro",
	"copa"
];
const NUMEROS = [
	1,
	2,
	3,
	4,
	5,
	6,
	7,
	10,
	11,
	12
];
function crearMazo() {
	const mazo = [];
	for (const palo of PALOS) for (const numero of NUMEROS) mazo.push({
		numero,
		palo
	});
	return mazo;
}
function idCarta(c) {
	return `${c.numero}-${c.palo}`;
}
function cartaDesdeId(id) {
	const [n, palo] = id.split("-");
	const numero = Number(n);
	if (!NUMEROS.includes(numero) || !PALOS.includes(palo)) throw new Error(`Carta inválida: ${id}`);
	return {
		numero,
		palo
	};
}
/** Atajo para tests y ejemplos: c(7, 'oro'). */
function c(numero, palo) {
	return {
		numero,
		palo
	};
}
function mismaCarta(a, b) {
	return a.numero === b.numero && a.palo === b.palo;
}
function nombreCarta(carta) {
	return `${carta.numero} de ${carta.palo}`;
}
/**
* Jerarquía para el truco (5.1): número más alto = carta más fuerte.
* 14 = 1 de espada ... 1 = los cuatro. Las cartas con el mismo valor empatan (parda).
*/
function jerarquia(carta) {
	const { numero, palo } = carta;
	if (numero === 1 && palo === "espada") return 14;
	if (numero === 1 && palo === "basto") return 13;
	if (numero === 7 && palo === "espada") return 12;
	if (numero === 7 && palo === "oro") return 11;
	switch (numero) {
		case 3: return 10;
		case 2: return 9;
		case 1: return 8;
		case 12: return 7;
		case 11: return 6;
		case 10: return 5;
		case 7: return 4;
		case 6: return 3;
		case 5: return 2;
		case 4: return 1;
	}
}
/** 1 si gana a, -1 si gana b, 0 si es parda. */
function comparar(a, b) {
	const d = jerarquia(a) - jerarquia(b);
	return d > 0 ? 1 : d < 0 ? -1 : 0;
}
/** Valor de una carta para el envido (4.1.2): las figuras valen 0. */
function valorEnvido(carta) {
	return carta.numero >= 10 ? 0 : carta.numero;
}
/**
* Puntos de envido de una mano (1.4): con dos o más cartas del mismo palo, 20 + las dos mayores
* de ese palo; si no, la carta de mayor valor. Con tres del mismo palo se cuentan las dos mayores.
*/
function puntosDeEnvido(cartas) {
	let mejor = 0;
	for (const carta of cartas) mejor = Math.max(mejor, valorEnvido(carta));
	for (const palo of PALOS) {
		const valores = cartas.filter((x) => x.palo === palo).map(valorEnvido).sort((a, b) => b - a);
		if (valores.length >= 2) mejor = Math.max(mejor, 20 + valores[0] + valores[1]);
	}
	return mejor;
}
/**
* Números de envido que un jugador puede justificar mostrando cartas: cada carta sola o cada
* par del mismo palo. Sirve para verificar si mintió al declarar (4.6.6, 4.6.9).
*/
function valoresMostrables(cartas) {
	const valores = /* @__PURE__ */ new Set();
	for (let i = 0; i < cartas.length; i++) {
		const a = cartas[i];
		valores.add(valorEnvido(a));
		for (let j = i + 1; j < cartas.length; j++) {
			const b = cartas[j];
			if (a.palo === b.palo) valores.add(20 + valorEnvido(a) + valorEnvido(b));
		}
	}
	return valores;
}
/** Las cartas que justifican un número declarado, o null si no se puede justificar. */
function cartasQueJustifican(cartas, puntos) {
	for (let i = 0; i < cartas.length; i++) {
		const a = cartas[i];
		for (let j = i + 1; j < cartas.length; j++) {
			const b = cartas[j];
			if (a.palo === b.palo && 20 + valorEnvido(a) + valorEnvido(b) === puntos) return [a, b];
		}
	}
	const sola = cartas.find((x) => valorEnvido(x) === puntos);
	return sola ? [sola] : null;
}
/** Números válidos para declarar el envido (4.6.3): del 0 al 7 y del 20 al 33. */
const NUMEROS_DE_ENVIDO = [
	0,
	1,
	2,
	3,
	4,
	5,
	6,
	7,
	20,
	21,
	22,
	23,
	24,
	25,
	26,
	27,
	28,
	29,
	30,
	31,
	32,
	33
];
/** Flor: tres cartas del mismo palo (REGLAS 5.1). */
function tieneFlor(cartas) {
	return cartas.length === 3 && cartas.every((x) => x.palo === cartas[0].palo);
}
/** Valor de la flor: 20 + la suma de las tres cartas (figuras valen 0). */
function puntosDeFlor(cartas) {
	return 20 + cartas.reduce((suma, x) => suma + valorEnvido(x), 0);
}
// src/motor/mezcla.ts
/** Semilla nueva con el azar seguro del sistema. */
function semillaSegura() {
	const valores = /* @__PURE__ */ new Uint32Array(4);
	globalThis.crypto.getRandomValues(valores);
	if (valores.every((v) => v === 0)) valores[0] = 1;
	return [
		valores[0],
		valores[1],
		valores[2],
		valores[3]
	];
}
/** Semilla a partir de un número (para tests y reproducciones). Usa splitmix32. */
function rngDesdeNumero(n) {
	let x = n >>> 0;
	const siguiente = () => {
		x = x + 0x9e3779b9 >>> 0;
		let z = x;
		z = Math.imul(z ^ z >>> 16, 0x85ebca6b) >>> 0;
		z = Math.imul(z ^ z >>> 13, 0xc2b2ae35) >>> 0;
		return (z ^ z >>> 16) >>> 0;
	};
	return [
		siguiente(),
		siguiente(),
		siguiente(),
		siguiente()
	];
}
/** Un entero de 32 bits sin signo y el estado siguiente (sfc32). Función pura. */
function siguienteUint32(estado) {
	let [a, b, cc, d] = estado;
	let t = a + b | 0;
	a = b ^ b >>> 9;
	b = cc + (cc << 3) | 0;
	cc = cc << 21 | cc >>> 11;
	d = d + 1 | 0;
	t = t + d | 0;
	cc = cc + t | 0;
	return [t >>> 0, [
		a >>> 0,
		b >>> 0,
		cc >>> 0,
		d >>> 0
	]];
}
/** Entero uniforme entre 0 y n-1, sin sesgo (descarta los valores que sobran). */
function enteroMenorQue(estado, n) {
	if (n <= 0 || n > 4294967296) throw new Error(`Rango inválido: ${n}`);
	const limite = Math.floor(4294967296 / n) * n;
	let e = estado;
	for (;;) {
		const [u, siguiente] = siguienteUint32(e);
		e = siguiente;
		if (u < limite) return [u % n, e];
	}
}
/** Fisher-Yates: j entre 0 e i inclusive. Devuelve una copia mezclada y el estado nuevo. */
function mezclar(elementos, estado) {
	const copia = [...elementos];
	let e = estado;
	for (let i = copia.length - 1; i > 0; i--) {
		const [j, siguiente] = enteroMenorQue(e, i + 1);
		e = siguiente;
		[copia[i], copia[j]] = [copia[j], copia[i]];
	}
	return [copia, e];
}
// src/motor/reglas.ts
/** Secuencias válidas de envido (REGLAS 4.3): E{0,2} R? F?, sin bajar nunca. */
function esSecuenciaValida(cantos) {
	if (cantos.length === 0) return false;
	const letras = cantos.map((x) => x === "envido" ? "E" : x === "realEnvido" ? "R" : "F").join("");
	return /^E{0,2}R?F?$/.test(letras);
}
/** Qué cantos de envido se pueden agregar a la secuencia actual. */
function siguientesCantosEnvido(cantos) {
	return [
		"envido",
		"realEnvido",
		"faltaEnvido"
	].filter((x) => esSecuenciaValida([...cantos, x]));
}
/** Puntos de un envido querido sin falta: envido 2, real envido 3. */
function sumaSinFalta(cantos) {
	return cantos.reduce((s, x) => s + (x === "envido" ? 2 : x === "realEnvido" ? 3 : 0), 0);
}
function incluyeFalta(cantos) {
	return cantos.includes("faltaEnvido");
}
/** Puntos de un envido querido. Si hay falta, vale solo la falta (REGLAS 4.3). */
function puntosEnvidoQuerido(cantos, valorFalta) {
	return incluyeFalta(cantos) ? valorFalta : sumaSinFalta(cantos);
}
/** Puntos de un envido no querido: lo querido de la secuencia sin el último canto, o 1 (REGLAS 4.3). */
function puntosEnvidoNoQuerido(cantos) {
	if (cantos.length <= 1) return 1;
	return sumaSinFalta(cantos.slice(0, -1));
}
function estaEnMalas(puntos) {
	return puntos <= 15;
}
/**
* Valor de la falta envido (REGLAS 4.4).
* A 30: con los dos en malas, gana el chico (vale lo que le falta al ganador).
*       Si alguno está en buenas, lo que le falta al que va ganando para llegar a 30.
* A 15: lo que le falta al que va ganando para llegar a 15.
*/
function valorFalta(puntos, objetivo, ganador) {
	if (objetivo === 30 && estaEnMalas(puntos[0]) && estaEnMalas(puntos[1])) return objetivo - puntos[ganador];
	return objetivo - Math.max(puntos[0], puntos[1]);
}
/** Valor de la contraflor al resto (REGLAS 5.3): como la falta, más 3 por cada flor. */
function valorContraflorAlResto(puntos, objetivo, ganador) {
	if (objetivo === 30 && estaEnMalas(puntos[0]) && estaEnMalas(puntos[1])) return objetivo - puntos[ganador];
	return objetivo - Math.max(puntos[0], puntos[1]) + 6;
}
/** Puntos del truco según el nivel aceptado: sin cantar 1, truco 2, retruco 3, vale cuatro 4. */
function valorTruco(nivel) {
	return nivel === 0 ? 1 : nivel + 1;
}
/**
* Ganador de la mano según las rondas (REGLAS 3.2), o null si todavía no está definida.
* - Quien gana dos rondas gana.
* - Primera parda: define la segunda; si también es parda, la tercera; tres pardas, gana el mano.
* - Quien ganó primera gana si después hay parda.
*/
function ganadorPorRondas(rondas, jugadorMano) {
	const [r1, r2, r3] = rondas.map((r) => r.resultado).filter((x) => x !== null);
	if (r1 === void 0 || r2 === void 0) return null;
	if (r1 === "parda") {
		if (r2 !== "parda") return r2;
		if (r3 === void 0) return null;
		return r3 === "parda" ? jugadorMano : r3;
	}
	if (r2 === r1 || r2 === "parda") return r1;
	if (r3 === void 0) return null;
	return r3 === "parda" ? r1 : r3;
}
// src/motor/tipos.ts
const otro = (j) => j === 0 ? 1 : 0;
const JUGADORES = [0, 1];
/** Chicos necesarios para ganar el partido: al mejor de 3 (REGLAS 2.1). */
const CHICOS_PARA_GANAR = 2;
// src/motor/partido.ts
function envidoInicial() {
	return {
		estado: "sinCantar",
		cantos: [],
		ultimoCantor: null,
		querido: false,
		declaraciones: [null, null],
		ganador: null,
		puntos: 0,
		porMazo: false
	};
}
function florInicial() {
	return {
		estado: "sinCantar",
		nivel: "flor",
		cantor: null,
		ultimoCantor: null,
		querida: false,
		ganador: null,
		puntos: 0
	};
}
function trucoInicial() {
	return {
		nivel: 0,
		quieroDe: null,
		pendiente: null,
		enEspera: null
	};
}
function crearMano(numero, repartidor, cartas) {
	const jugadorMano = otro(repartidor);
	return {
		numero,
		jugadorMano,
		cartasIniciales: [[...cartas[0]], [...cartas[1]]],
		enMano: [[...cartas[0]], [...cartas[1]]],
		rondas: [{
			empieza: jugadorMano,
			cartas: [null, null],
			resultado: null
		}],
		turno: jugadorMano,
		envido: envidoInicial(),
		flor: florInicial(),
		truco: trucoInicial(),
		mostradas: [[], []],
		mostroVoluntariamente: [false, false],
		historial: [],
		resumen: null
	};
}
/** Reparte de a una carta, de arriba, empezando por el mano (3.3, 6.2.4). */
function repartirCartas(rng, repartidor) {
	const [mazo, siguiente] = mezclar(crearMazo(), rng);
	const cartas = [[], []];
	const jugadorMano = otro(repartidor);
	for (let i = 0; i < 6; i++) cartas[i % 2 === 0 ? jugadorMano : repartidor].push(mazo[i]);
	return [cartas, siguiente];
}
/** Cada uno saca una carta al azar; reparte la más alta. Si empatan, sacan de nuevo (3.1). */
function sortearRepartidor(rng) {
	let e = rng;
	for (;;) {
		const [mazo, siguiente] = mezclar(crearMazo(), e);
		e = siguiente;
		const resultado = comparar(mazo[0], mazo[1]);
		if (resultado !== 0) return [resultado > 0 ? 0 : 1, e];
	}
}
function crearPartido(config, rng) {
	const [repartidor, e1] = sortearRepartidor(rng);
	const [cartas, e2] = repartirCartas(e1, repartidor);
	return {
		config,
		rng: e2,
		puntos: [0, 0],
		chicos: [0, 0],
		repartidor,
		manoActual: crearMano(1, repartidor, cartas),
		ganador: null
	};
}
/** Partida con cartas elegidas a mano, para tests y escenarios de la IA. */
function crearPartidoConCartas(opciones) {
	const repartidor = opciones.repartidor ?? 1;
	return {
		config: {
			puntosPorChico: 30,
			conFlor: false,
			...opciones.config
		},
		rng: opciones.rng ?? [
			1,
			2,
			3,
			4
		],
		puntos: opciones.puntos ?? [0, 0],
		chicos: opciones.chicos ?? [0, 0],
		repartidor,
		manoActual: crearMano(1, repartidor, opciones.cartas),
		ganador: null
	};
}
const pie = (m) => otro(m.jugadorMano);
function jugoPrimeraCarta(m, j) {
	return m.rondas[0].cartas[j] !== null;
}
/** El período del envido sigue abierto (REGLAS 4.1). */
function periodoEnvidoAbierto(m) {
	return !jugoPrimeraCarta(m, pie(m)) && m.truco.nivel === 0 && m.envido.estado === "sinCantar" && m.flor.estado === "sinCantar";
}
function puedeIniciarEnvido(m, j) {
	return periodoEnvidoAbierto(m) && !jugoPrimeraCarta(m, j);
}
function puedeCantarFlor(p, j) {
	const m = p.manoActual;
	return p.config.conFlor && tieneFlor(m.cartasIniciales[j]) && m.flor.estado === "sinCantar" && !jugoPrimeraCarta(m, j) && !jugoPrimeraCarta(m, pie(m)) && m.truco.nivel === 0 && (m.envido.estado === "sinCantar" || m.envido.estado === "pendiente");
}
function puedeCantarTruco(m, j) {
	const t = m.truco;
	return t.pendiente === null && t.enEspera === null && t.nivel < 3 && (t.nivel === 0 || t.quieroDe === j);
}
function fase(p) {
	if (p.ganador !== null) return "partidoTerminado";
	const m = p.manoActual;
	if (m.resumen) return "manoTerminada";
	if (m.flor.estado === "pendiente") return "respondiendoFlor";
	if (m.envido.estado === "pendiente") return "respondiendoEnvido";
	if (m.envido.estado === "declarando") return "declarandoEnvido";
	if (m.truco.pendiente) return "respondiendoTruco";
	return "jugando";
}
/** Quién tiene que actuar ahora. null si la mano terminó (cualquiera puede repartir) o el partido. */
function quienActua(p) {
	const m = p.manoActual;
	switch (fase(p)) {
		case "jugando": return m.turno;
		case "respondiendoFlor": return otro(m.flor.ultimoCantor);
		case "respondiendoEnvido": return otro(m.envido.ultimoCantor);
		case "declarandoEnvido": return m.envido.declaraciones[m.jugadorMano] === null ? m.jugadorMano : pie(m);
		case "respondiendoTruco": return otro(m.truco.pendiente.cantor);
		default: return null;
	}
}
/** Todas las acciones que el jugador j puede hacer ahora. Es la única fuente de verdad. */
function accionesLegales(p, j) {
	const f = fase(p);
	const m = p.manoActual;
	if (f === "partidoTerminado") return [];
	if (f === "manoTerminada") {
		const acciones = [{ tipo: "repartir" }];
		if (!m.mostroVoluntariamente[j] && m.resumen?.chicoGanadoPor === null) acciones.push({ tipo: "mostrarCartas" });
		return acciones;
	}
	if (quienActua(p) !== j) return [];
	const acciones = [];
	const envidoPrimero = () => {
		if (puedeIniciarEnvido(m, j)) for (const canto of siguientesCantosEnvido([])) acciones.push({
			tipo: "cantarEnvido",
			canto
		});
	};
	switch (f) {
		case "jugando":
			for (const carta of m.enMano[j]) acciones.push({
				tipo: "jugarCarta",
				carta
			});
			envidoPrimero();
			if (puedeCantarFlor(p, j)) acciones.push({ tipo: "cantarFlor" });
			if (puedeCantarTruco(m, j)) acciones.push({ tipo: "cantarTruco" });
			if (puedeIniciarEnvido(m, j) && puedeCantarTruco(m, j)) for (const canto of siguientesCantosEnvido([])) acciones.push({
				tipo: "cantarEnvidoYTruco",
				canto
			});
			acciones.push({ tipo: "irseAlMazo" });
			break;
		case "respondiendoTruco":
			acciones.push({ tipo: "quiero" }, { tipo: "noQuiero" });
			if (m.truco.pendiente.nivel < 3) acciones.push({ tipo: "cantarTruco" });
			envidoPrimero();
			if (puedeCantarFlor(p, j)) acciones.push({ tipo: "cantarFlor" });
			acciones.push({ tipo: "irseAlMazo" });
			break;
		case "respondiendoEnvido":
			acciones.push({ tipo: "quiero" }, { tipo: "noQuiero" });
			for (const canto of siguientesCantosEnvido(m.envido.cantos)) acciones.push({
				tipo: "cantarEnvido",
				canto
			});
			if (puedeCantarTruco(m, j)) acciones.push({ tipo: "cantarTruco" });
			if (puedeCantarFlor(p, j)) acciones.push({ tipo: "cantarFlor" });
			acciones.push({ tipo: "irseAlMazo" });
			break;
		case "declarandoEnvido": {
			const primera = m.envido.declaraciones[m.jugadorMano];
			if (primera === null) for (const puntos of NUMEROS_DE_ENVIDO) acciones.push({
				tipo: "declararEnvido",
				puntos
			});
			else {
				const aSuperar = primera.tipo === "puntos" ? primera.puntos : -1;
				for (const puntos of NUMEROS_DE_ENVIDO) if (puntos > aSuperar) acciones.push({
					tipo: "declararEnvido",
					puntos
				});
				acciones.push({ tipo: "sonBuenas" });
			}
			break;
		}
		case "respondiendoFlor": if (m.flor.nivel === "flor") acciones.push({ tipo: "noQuiero" }, { tipo: "contraflor" }, { tipo: "contraflorAlResto" });
		else if (m.flor.nivel === "contraflor") acciones.push({ tipo: "quiero" }, { tipo: "noQuiero" }, { tipo: "contraflorAlResto" });
		else acciones.push({ tipo: "quiero" }, { tipo: "noQuiero" });
	}
	return acciones;
}
function mismaAccion(a, b) {
	if (a.tipo !== b.tipo) return false;
	if (a.tipo === "jugarCarta" && b.tipo === "jugarCarta") return mismaCarta(a.carta, b.carta);
	if (a.tipo === "cantarEnvido" && b.tipo === "cantarEnvido") return a.canto === b.canto;
	if (a.tipo === "cantarEnvidoYTruco" && b.tipo === "cantarEnvidoYTruco") return a.canto === b.canto;
	if (a.tipo === "declararEnvido" && b.tipo === "declararEnvido") return a.puntos === b.puntos;
	return true;
}
function aplicarAccion(p, j, accion) {
	if (!accionesLegales(p, j).some((a) => mismaAccion(a, accion))) return {
		ok: false,
		error: `Acción no permitida para el jugador ${j}: ${accion.tipo}`
	};
	const nuevo = structuredClone(p);
	ejecutar(nuevo, j, accion);
	return {
		ok: true,
		partido: nuevo
	};
}
function resolverEnvidoNoQuerido(m) {
	m.envido.estado = "resuelto";
	m.envido.querido = false;
	m.envido.ganador = m.envido.ultimoCantor;
	m.envido.puntos = puntosEnvidoNoQuerido(m.envido.cantos);
}
function ejecutar(p, j, accion) {
	ejecutarAccion(p, j, accion);
	cerrarSiElEnvidoDefineElChico(p);
	activarTrucoEnEspera(p.manoActual);
}
/**
* Si con el envido o la flor ya resueltos alguien llega al puntaje del chico, la mano termina ahí:
* el envido se anota antes que el truco y define el chico igual (REGLAS 2.3), así que no tiene
* sentido seguir jugando el truco.
*/
function cerrarSiElEnvidoDefineElChico(p) {
	const m = p.manoActual;
	if (m.resumen || p.ganador !== null) return;
	const parte = [0, 0];
	if (m.envido.estado === "resuelto" && m.envido.ganador !== null) parte[m.envido.ganador] += m.envido.puntos;
	if (m.flor.estado === "resuelta" && m.flor.ganador !== null) parte[m.flor.ganador] += m.flor.puntos;
	const sancion = detectarSancion(m);
	if (sancion) {
		parte[otro(sancion.jugador)] += parte[sancion.jugador];
		parte[sancion.jugador] = 0;
	}
	const objetivo = p.config.puntosPorChico;
	const llega = JUGADORES.find((k) => p.puntos[k] + parte[k] >= objetivo);
	if (llega === void 0) return;
	m.truco.pendiente = null;
	m.truco.enEspera = null;
	terminarMano(p, "envidoDefineChico", llega, 0);
}
/** El truco cantado junto con el envido pasa a estar pendiente cuando el envido se cierra (4.8). */
function activarTrucoEnEspera(m) {
	const cantor = m.truco.enEspera;
	if (cantor === null || m.resumen) return;
	if (m.envido.estado === "pendiente" || m.envido.estado === "declarando") return;
	m.truco.pendiente = {
		nivel: 1,
		cantor
	};
	m.truco.enEspera = null;
}
function ejecutarAccion(p, j, accion) {
	const m = p.manoActual;
	const objetivo = p.config.puntosPorChico;
	if (accion.tipo !== "repartir") m.historial.push({
		jugador: j,
		accion
	});
	switch (accion.tipo) {
		case "jugarCarta": {
			m.enMano[j] = m.enMano[j].filter((x) => !mismaCarta(x, accion.carta));
			const ronda = m.rondas[m.rondas.length - 1];
			ronda.cartas[j] = accion.carta;
			if (ronda.cartas[otro(j)] === null) {
				m.turno = otro(j);
				return;
			}
			const r = comparar(ronda.cartas[0], ronda.cartas[1]);
			ronda.resultado = r > 0 ? 0 : r < 0 ? 1 : "parda";
			const ganador = ganadorPorRondas(m.rondas, m.jugadorMano);
			if (ganador !== null) {
				terminarMano(p, "rondas", ganador, valorTruco(m.truco.nivel));
				return;
			}
			const empieza = ronda.resultado === "parda" ? m.jugadorMano : ronda.resultado;
			m.rondas.push({
				empieza,
				cartas: [null, null],
				resultado: null
			});
			m.turno = empieza;
			return;
		}
		case "cantarEnvido":
			if (m.envido.estado === "sinCantar") {
				m.envido.cantos = [accion.canto];
				m.envido.estado = "pendiente";
			} else m.envido.cantos.push(accion.canto);
			m.envido.ultimoCantor = j;
			return;
		case "cantarEnvidoYTruco":
			m.envido.cantos = [accion.canto];
			m.envido.estado = "pendiente";
			m.envido.ultimoCantor = j;
			m.truco.enEspera = j;
			return;
		case "cantarTruco":
			if (m.envido.estado === "pendiente") resolverEnvidoNoQuerido(m);
			if (m.truco.pendiente) {
				const aceptado = m.truco.pendiente.nivel;
				m.truco.nivel = aceptado;
				m.truco.quieroDe = j;
				m.truco.pendiente = {
					nivel: aceptado + 1,
					cantor: j
				};
			} else m.truco.pendiente = {
				nivel: m.truco.nivel + 1,
				cantor: j
			};
			return;
		case "cantarFlor":
			if (m.envido.estado === "sinCantar" || m.envido.estado === "pendiente") m.envido.estado = "anulado";
			m.flor.cantor = j;
			m.flor.ultimoCantor = j;
			m.flor.nivel = "flor";
			if (!tieneFlor(m.cartasIniciales[otro(j)])) {
				m.flor.estado = "resuelta";
				m.flor.ganador = j;
				m.flor.puntos = 3;
			} else m.flor.estado = "pendiente";
			return;
		case "contraflor":
		case "contraflorAlResto":
			m.flor.nivel = accion.tipo;
			m.flor.ultimoCantor = j;
			return;
		case "quiero":
			if (m.flor.estado === "pendiente") {
				const f0 = puntosDeFlor(m.cartasIniciales[0]);
				const f1 = puntosDeFlor(m.cartasIniciales[1]);
				const ganador = f0 > f1 ? 0 : f1 > f0 ? 1 : m.jugadorMano;
				m.flor.estado = "resuelta";
				m.flor.querida = true;
				m.flor.ganador = ganador;
				m.flor.puntos = m.flor.nivel === "contraflor" ? 6 : valorContraflorAlResto(p.puntos, objetivo, ganador);
			} else if (m.envido.estado === "pendiente") {
				m.envido.estado = "declarando";
				m.envido.querido = true;
			} else if (m.truco.pendiente) {
				m.truco.nivel = m.truco.pendiente.nivel;
				m.truco.quieroDe = j;
				m.truco.pendiente = null;
			}
			return;
		case "noQuiero":
			if (m.flor.estado === "pendiente") {
				m.flor.estado = "resuelta";
				m.flor.ganador = m.flor.ultimoCantor;
				m.flor.puntos = m.flor.nivel === "contraflorAlResto" ? 6 : 4;
			} else if (m.envido.estado === "pendiente") resolverEnvidoNoQuerido(m);
			else if (m.truco.pendiente) {
				const { nivel, cantor } = m.truco.pendiente;
				terminarMano(p, "noQuieroTruco", cantor, valorTruco(nivel - 1));
			}
			return;
		case "declararEnvido":
		case "sonBuenas": {
			m.envido.declaraciones[j] = accion.tipo === "sonBuenas" ? { tipo: "sonBuenas" } : {
				tipo: "puntos",
				puntos: accion.puntos
			};
			const delMano = m.envido.declaraciones[m.jugadorMano];
			const delPie = m.envido.declaraciones[pie(m)];
			if (delMano === null || delPie === null) return;
			const primero = delMano.tipo === "puntos" ? delMano.puntos : -1;
			const ganador = delPie.tipo === "puntos" && delPie.puntos > primero ? pie(m) : m.jugadorMano;
			m.envido.estado = "resuelto";
			m.envido.ganador = ganador;
			m.envido.puntos = puntosEnvidoQuerido(m.envido.cantos, valorFalta(p.puntos, objetivo, ganador));
			return;
		}
		case "irseAlMazo": {
			const rival = otro(j);
			if (m.envido.estado === "pendiente") resolverEnvidoNoQuerido(m);
			else if (periodoEnvidoAbierto(m)) {
				m.envido.estado = "resuelto";
				m.envido.ganador = rival;
				m.envido.puntos = 1;
				m.envido.porMazo = true;
			}
			const t = m.truco;
			terminarMano(p, "mazo", rival, t.pendiente ? valorTruco(t.pendiente.nivel - 1) : valorTruco(t.nivel));
			return;
		}
		case "mostrarCartas":
			mostrarCartas(p, j);
			return;
		case "repartir": {
			if (m.resumen?.chicoGanadoPor !== null) p.puntos = [0, 0];
			p.repartidor = otro(p.repartidor);
			const [cartas, rng] = repartirCartas(p.rng, p.repartidor);
			p.rng = rng;
			p.manoActual = crearMano(m.numero + 1, p.repartidor, cartas);
			return;
		}
	}
}
/** Sanciones por mentir en el envido (REGLAS 4.6). Si las dos aplican, vale la del ganador. */
function detectarSancion(m) {
	const env = m.envido;
	if (!env.querido || env.estado !== "resuelto" || env.ganador === null) return null;
	const g = env.ganador;
	const dg = env.declaraciones[g];
	if (dg?.tipo === "puntos" && !valoresMostrables(m.cartasIniciales[g]).has(dg.puntos)) return {
		jugador: g,
		motivo: "ganadorNoJustifica",
		declarado: dg.puntos
	};
	const l = otro(g);
	const dl = env.declaraciones[l];
	const todasALaVista = m.enMano[l].length === 0;
	if (dl?.tipo === "puntos" && todasALaVista && !valoresMostrables(m.cartasIniciales[l]).has(dl.puntos)) return {
		jugador: l,
		motivo: "perdedorMintio",
		declarado: dl.puntos
	};
	return null;
}
function terminarMano(p, motivo, ganadorTruco, puntosTruco) {
	const m = p.manoActual;
	const objetivo = p.config.puntosPorChico;
	const parteEnvido = [0, 0];
	const env = m.envido;
	const envidoResumen = env.estado === "resuelto" && env.ganador !== null ? {
		ganador: env.ganador,
		puntos: env.puntos,
		querido: env.querido,
		porMazo: env.porMazo
	} : null;
	if (envidoResumen) parteEnvido[envidoResumen.ganador] += envidoResumen.puntos;
	const fl = m.flor;
	const florResumen = fl.estado === "resuelta" && fl.ganador !== null ? {
		ganador: fl.ganador,
		puntos: fl.puntos,
		nivel: fl.nivel,
		querida: fl.querida
	} : null;
	if (florResumen) parteEnvido[florResumen.ganador] += florResumen.puntos;
	const parteTruco = [0, 0];
	parteTruco[ganadorTruco] = puntosTruco;
	const sancion = detectarSancion(m);
	if (sancion) {
		const s = sancion.jugador;
		const r = otro(s);
		for (const parte of [parteEnvido, parteTruco]) {
			parte[r] += parte[s];
			parte[s] = 0;
		}
	}
	if (env.querido && env.ganador !== null) {
		const d = env.declaraciones[env.ganador];
		const cartas = m.cartasIniciales[env.ganador];
		m.mostradas[env.ganador] = d?.tipo === "puntos" && cartasQueJustifican(cartas, d.puntos) || [...cartas];
	}
	if (florResumen) m.mostradas[florResumen.ganador] = [...m.cartasIniciales[florResumen.ganador]];
	const anotados = [0, 0];
	let chicoGanadoPor = null;
	for (const parte of [parteEnvido, parteTruco]) {
		if (chicoGanadoPor !== null) break;
		for (const k of JUGADORES) {
			const suma = Math.min(parte[k], objetivo - p.puntos[k]);
			p.puntos[k] += suma;
			anotados[k] += suma;
		}
		const llegaron = JUGADORES.filter((k) => p.puntos[k] >= objetivo);
		if (llegaron.length > 0) chicoGanadoPor = llegaron.length === 1 ? llegaron[0] : m.jugadorMano;
	}
	if (chicoGanadoPor !== null) {
		p.chicos[chicoGanadoPor] += 1;
		if (p.chicos[chicoGanadoPor] >= 2) p.ganador = chicoGanadoPor;
	}
	m.resumen = {
		motivo,
		ganadorTruco,
		puntosTruco,
		envido: envidoResumen,
		flor: florResumen,
		sancion,
		anotados,
		chicoGanadoPor,
		sancionAlMostrar: null
	};
}
/**
* "Mostrar cartas" al final de la mano (REGLAS 4.7). Si quien muestra perdió el envido y sus
* cartas prueban que declaró un número falso, pierde todos sus puntos de la mano (4.6.9).
*/
function mostrarCartas(p, j) {
	const m = p.manoActual;
	const r = m.resumen;
	m.mostroVoluntariamente[j] = true;
	m.mostradas[j] = [...m.cartasIniciales[j]];
	const env = m.envido;
	const declaracion = env.declaraciones[j];
	if (!(env.querido && env.estado === "resuelto" && env.ganador !== null && env.ganador !== j) || declaracion?.tipo !== "puntos" || r.sancion !== null) return;
	if (valoresMostrables(m.cartasIniciales[j]).has(declaracion.puntos)) return;
	const rival = otro(j);
	const objetivo = p.config.puntosPorChico;
	const quitados = r.anotados[j];
	p.puntos[j] -= quitados;
	r.anotados[j] = 0;
	const suma = Math.min(quitados, objetivo - p.puntos[rival]);
	p.puntos[rival] += suma;
	r.anotados[rival] += suma;
	r.sancionAlMostrar = {
		jugador: j,
		motivo: "perdedorMintio",
		declarado: declaracion.puntos
	};
	if (p.puntos[rival] >= objetivo) {
		r.chicoGanadoPor = rival;
		p.chicos[rival] += 1;
		if (p.chicos[rival] >= 2) p.ganador = rival;
	}
}
// src/motor/vista.ts
function vistaDelJugador(p, yo) {
	const m = p.manoActual;
	const copia = structuredClone(m);
	return {
		yo,
		config: { ...p.config },
		fase: fase(p),
		actua: quienActua(p),
		puntos: [...p.puntos],
		chicos: [...p.chicos],
		ganadorPartido: p.ganador,
		numeroDeMano: m.numero,
		jugadorMano: m.jugadorMano,
		misCartas: copia.enMano[yo],
		misCartasIniciales: copia.cartasIniciales[yo],
		cartasEnManoDelRival: m.enMano[yo === 0 ? 1 : 0].length,
		rondas: copia.rondas,
		envido: {
			estado: m.envido.estado,
			cantos: [...m.envido.cantos],
			ultimoCantor: m.envido.ultimoCantor,
			querido: m.envido.querido,
			declaraciones: copia.envido.declaraciones,
			ganador: m.envido.ganador,
			puntos: m.envido.puntos
		},
		flor: {
			estado: m.flor.estado,
			nivel: m.flor.nivel,
			cantor: m.flor.cantor,
			ultimoCantor: m.flor.ultimoCantor
		},
		truco: copia.truco,
		mostradas: copia.mostradas,
		mostroVoluntariamente: copia.mostroVoluntariamente,
		historial: copia.historial,
		resumen: copia.resumen,
		acciones: accionesLegales(p, yo)
	};
}
export { CHICOS_PARA_GANAR, JUGADORES, NUMEROS, NUMEROS_DE_ENVIDO, PALOS, accionesLegales, aplicarAccion, c, cartaDesdeId, cartasQueJustifican, comparar, crearMazo, crearPartido, crearPartidoConCartas, enteroMenorQue, esSecuenciaValida, estaEnMalas, fase, ganadorPorRondas, idCarta, incluyeFalta, jerarquia, mezclar, mismaAccion, mismaCarta, nombreCarta, otro, puntosDeEnvido, puntosDeFlor, puntosEnvidoNoQuerido, puntosEnvidoQuerido, quienActua, rngDesdeNumero, semillaSegura, siguienteUint32, siguientesCantosEnvido, tieneFlor, valorContraflorAlResto, valorEnvido, valorFalta, valorTruco, valoresMostrables, vistaDelJugador };
