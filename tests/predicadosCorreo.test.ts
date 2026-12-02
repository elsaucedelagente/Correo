import { describe, it, expect } from "vitest";
import {
    asuntoContiene,
    contenidoContiene,
    remitenteDeDominio,
    remitenteEs,
    noLeido,
    leido,
    esFavorito,
} from "../src/predicadosCorreo";
import { Contacto } from "../src/Contacto";
import { Correo } from "../src/Correo";

describe("predicadosCorreo: predicados simples (RF-05)", () => {
    const _docente = new Contacto("Docente UCP", "docente@ucp.edu.ar");
    const _ana = new Contacto("Ana", "ana@gmail.com");
    const _parecido = new Contacto("Falso UCP", "falso@miucp.edu.ar");
    const _luis = new Contacto("Luis", "luis@gmail.com");

    // Crea un correo nuevo en cada llamada, así ningún test depende del estado de otro.
    function _crear(asunto = "Asunto", contenido = "Contenido", remitente: Contacto = _ana): Correo {
        return new Correo(1, asunto, contenido, remitente, [_luis]);
    }

    describe("asuntoContiene", () => {
        it("coincide con el asunto sin distinguir mayúsculas", () => {
            expect(asuntoContiene("EXAMEN")(_crear("Examen final"))).toBe(true);
        });

        it("admite coincidencias parciales", () => {
            expect(asuntoContiene("xam")(_crear("Examen final"))).toBe(true);
        });

        it("ignora los espacios alrededor del texto buscado", () => {
            expect(asuntoContiene("  examen  ")(_crear("Examen final"))).toBe(true);
        });

        it("no coincide si el texto no está en el asunto", () => {
            expect(asuntoContiene("examen")(_crear("Asado", "Examen"))).toBe(false);
        });
    });

    describe("contenidoContiene", () => {
        it("coincide con el contenido sin distinguir mayúsculas", () => {
            expect(contenidoContiene("entrega")(_crear("Hola", "Recordá la Entrega del TP"))).toBe(true);
        });

        it("admite coincidencias parciales", () => {
            expect(contenidoContiene("entre")(_crear("Hola", "Recordá la Entrega del TP"))).toBe(true);
        });

        it("no coincide si el texto está solo en el asunto", () => {
            expect(contenidoContiene("entrega")(_crear("Entrega", "Hola"))).toBe(false);
        });
    });

    describe("remitenteDeDominio", () => {
        it("acepta el dominio con o sin arroba", () => {
            const _correo = _crear("Asunto", "Contenido", _docente);

            expect(remitenteDeDominio("ucp.edu.ar")(_correo)).toBe(true);
            expect(remitenteDeDominio("@ucp.edu.ar")(_correo)).toBe(true);
        });

        it("no distingue mayúsculas", () => {
            expect(remitenteDeDominio("UCP.EDU.AR")(_crear("Asunto", "Contenido", _docente))).toBe(true);
        });

        it("no coincide con otro dominio", () => {
            expect(remitenteDeDominio("ucp.edu.ar")(_crear("Asunto", "Contenido", _ana))).toBe(false);
        });

        it("no confunde un dominio que solo termina parecido", () => {
            expect(remitenteDeDominio("ucp.edu.ar")(_crear("Asunto", "Contenido", _parecido))).toBe(false);
        });

        it("mira al remitente y no a los destinatarios", () => {
            const _correo = new Correo(1, "Asunto", "Contenido", _ana, [_docente]);

            expect(remitenteDeDominio("ucp.edu.ar")(_correo)).toBe(false);
        });
    });

    describe("remitenteEs", () => {
        it("coincide con el email exacto del remitente", () => {
            expect(remitenteEs("ana@gmail.com")(_crear())).toBe(true);
        });

        it("no distingue mayúsculas ni espacios en el email buscado", () => {
            expect(remitenteEs("  ANA@Gmail.com ")(_crear())).toBe(true);
        });

        it("no coincide con otro remitente", () => {
            expect(remitenteEs("docente@ucp.edu.ar")(_crear())).toBe(false);
        });

        it("no coincide con una parte del email", () => {
            expect(remitenteEs("ana")(_crear())).toBe(false);
        });
    });

    describe("estado de lectura", () => {
        it("noLeido es true solo para los correos sin leer", () => {
            const _sinLeer = _crear();
            const _leido = _crear();
            _leido.marcarComoLeido();

            expect(noLeido(_sinLeer)).toBe(true);
            expect(noLeido(_leido)).toBe(false);
        });

        it("leido es true solo para los correos leídos", () => {
            const _sinLeer = _crear();
            const _leido = _crear();
            _leido.marcarComoLeido();

            expect(leido(_sinLeer)).toBe(false);
            expect(leido(_leido)).toBe(true);
        });

        it("el resultado refleja los cambios del correo sin volver a crear el predicado", () => {
            const _correo = _crear();
            expect(noLeido(_correo)).toBe(true);

            _correo.marcarComoLeido();
            expect(noLeido(_correo)).toBe(false);
            expect(leido(_correo)).toBe(true);

            _correo.marcarComoNoLeido();
            expect(noLeido(_correo)).toBe(true);
        });
    });

    describe("favoritos", () => {
        it("esFavorito es true solo para los correos marcados", () => {
            const _favorito = _crear();
            const _comun = _crear();
            _favorito.marcarComoFavorito();

            expect(esFavorito(_favorito)).toBe(true);
            expect(esFavorito(_comun)).toBe(false);
        });

        it("el resultado refleja los cambios del correo", () => {
            const _correo = _crear();

            _correo.marcarComoFavorito();
            expect(esFavorito(_correo)).toBe(true);

            _correo.desmarcarComoFavorito();
            expect(esFavorito(_correo)).toBe(false);
        });
    });

    describe("no modifican el correo", () => {
        it("evaluar los predicados deja el correo igual", () => {
            const _correo = _crear("Examen", "Entrega", _docente);
            _correo.marcarComoLeido();
            _correo.marcarComoFavorito();

            asuntoContiene("examen")(_correo);
            contenidoContiene("entrega")(_correo);
            remitenteDeDominio("ucp.edu.ar")(_correo);
            remitenteEs("docente@ucp.edu.ar")(_correo);
            noLeido(_correo);
            leido(_correo);
            esFavorito(_correo);

            expect(_correo.getAsunto()).toBe("Examen");
            expect(_correo.getContenido()).toBe("Entrega");
            expect(_correo.getRemitente()).toBe(_docente);
            expect(_correo.getLeido()).toBe(true);
            expect(_correo.getFavorito()).toBe(true);
        });
    });
});