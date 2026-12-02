import { describe, it, expect } from "vitest";
import { GestorMail } from "../src/GestorMail";
import { Contacto } from "../src/Contacto";
import { Correo } from "../src/Correo";
import type { ICorreo } from "../src/ICorreo";
import { Filtro } from "../src/Filtro";
import { and, or, not } from "../src/Predicados";
import { asuntoContiene, leido, remitenteDeDominio } from "../src/predicadosCorreo";
import { correosAcademicosImportantes, pendientesDeRevision, correosParaSeguimiento } from "../src/filtrosPredefinidos";

describe("GestorMail: usuarios y buzones", () => {
    const _ivan = new Contacto("Ivan", "ivan@gmail.com");
    const _mariano = new Contacto("Mariano", "mariano@gmail.com");

    it("registrar crea un buzón propio con las cuatro bandejas vacías", () => {
        const _gestor = new GestorMail();

        const _buzon = _gestor.registrar(_ivan);

        expect(_gestor.estaRegistrado(_ivan)).toBe(true);
        expect(_gestor.cantidadDeUsuarios()).toBe(1);
        expect(_buzon.cantidad("Entrada")).toBe(0);
        expect(_buzon.cantidad("Enviados")).toBe(0);
        expect(_buzon.cantidad("Borradores")).toBe(0);
        expect(_buzon.cantidad("Eliminados")).toBe(0);
    });

    it("cada usuario tiene un buzón distinto", () => {
        const _gestor = new GestorMail();

        const _buzonIvan = _gestor.registrar(_ivan);
        const _buzonMariano = _gestor.registrar(_mariano);

        expect(_buzonIvan).not.toBe(_buzonMariano);
        expect(_gestor.buzonDe(_ivan)).toBe(_buzonIvan);
        expect(_gestor.buzonDe(_mariano)).toBe(_buzonMariano);
    });

    it("no se puede registrar dos veces al mismo usuario", () => {
        const _gestor = new GestorMail();
        _gestor.registrar(_ivan);

        expect(() => _gestor.registrar(new Contacto("Otro Ivan", "IVAN@gmail.com"))).toThrow("ya está registrado");
        expect(_gestor.cantidadDeUsuarios()).toBe(1);
    });

    it("pedir el buzón de un usuario no registrado es un error", () => {
        const _gestor = new GestorMail();

        expect(() => _gestor.buzonDe(_ivan)).toThrow("no está registrado");
    });

    it("un usuario no registrado no puede enviar", () => {
        const _gestor = new GestorMail();
        _gestor.registrar(_mariano);
        const _correo = Correo.crear("Hola", "Texto", _ivan, [_mariano]);

        expect(() => _gestor.enviar(_correo)).toThrow("no está registrado");
        expect(_gestor.buzonDe(_mariano).cantidad("Entrada")).toBe(0);
    });
});

describe("GestorMail: envío entre usuarios", () => {
    const _ivan = new Contacto("Ivan", "ivan@gmail.com");
    const _mariano = new Contacto("Mariano", "mariano@gmail.com");
    const _pepe = new Contacto("Pepe", "pepe@gmail.com");
    const _carlos = new Contacto("Carlos", "carlos@gmail.com");

    function _crearGestor() {
        const _gestor = new GestorMail();
        const _buzonIvan = _gestor.registrar(_ivan);
        const _buzonMariano = _gestor.registrar(_mariano);
        const _buzonPepe = _gestor.registrar(_pepe);
        const _buzonCarlos = _gestor.registrar(_carlos);
        return { _gestor, _buzonIvan, _buzonMariano, _buzonPepe, _buzonCarlos };
    }

    it("un correo a 3 destinatarios llega a la Entrada de cada uno", () => {
        const { _gestor, _buzonIvan, _buzonMariano, _buzonPepe, _buzonCarlos } = _crearGestor();
        const _correo = Correo.crear("Reunión", "Nos juntamos el martes", _ivan, [_mariano, _pepe, _carlos]);

        _gestor.enviar(_correo);

        expect(_buzonIvan.listar("Enviados")).toEqual([_correo]);
        expect(_buzonIvan.cantidad("Entrada")).toBe(0); // no se lo manda a sí mismo

        [_buzonMariano, _buzonPepe, _buzonCarlos].forEach((_buzon) => {
            const _recibidos = _buzon.listar("Entrada");
            expect(_recibidos.length).toBe(1);
            expect(_recibidos[0].getAsunto()).toBe("Reunión");
            expect(_recibidos[0].getRemitente()).toBe(_ivan);
        });
    });

    it("Escenario: respuesta y eliminación, cada buzón es independiente", () => {
        const { _gestor, _buzonIvan, _buzonMariano, _buzonPepe, _buzonCarlos } = _crearGestor();
        const _correo = Correo.crear("Reunión", "Nos juntamos el martes", _ivan, [_mariano, _pepe, _carlos]);
        _gestor.enviar(_correo);

        // Mariano le contesta a Ivan.
        const _respuesta = Correo.crear("Re: Reunión", "Dale, ahí estoy", _mariano, [_ivan]);
        _gestor.enviar(_respuesta);

        expect(_buzonMariano.listar("Enviados")).toEqual([_respuesta]);
        expect(_buzonIvan.cantidad("Entrada")).toBe(1); // ahora Ivan sí recibe
        expect(_buzonPepe.cantidad("Entrada")).toBe(1); // Pepe sigue con el suyo

        // Mariano elimina el correo que recibió.
        const _delMariano = _buzonMariano.listar("Entrada")[0];
        _buzonMariano.eliminar(_delMariano);

        expect(_buzonMariano.cantidad("Entrada")).toBe(0);
        expect(_buzonMariano.cantidad("Eliminados")).toBe(1);
        expect(_buzonPepe.cantidad("Entrada")).toBe(1);   // Pepe no se entera
        expect(_buzonCarlos.cantidad("Entrada")).toBe(1); // Carlos tampoco
        expect(_buzonIvan.cantidad("Enviados")).toBe(1);  // Ivan sigue con su Enviado
    });

    it("el estado de lectura y favorito es propio de cada destinatario", () => {
        const { _gestor, _buzonMariano, _buzonPepe } = _crearGestor();
        const _correo = Correo.crear("Reunión", "Texto", _ivan, [_mariano, _pepe]);
        _gestor.enviar(_correo);

        const _deMariano = _buzonMariano.listar("Entrada")[0];
        _deMariano.marcarComoLeido();
        _deMariano.marcarComoFavorito();

        expect(_buzonMariano.noLeidos("Entrada")).toEqual([]);
        expect(_buzonMariano.favoritos()).toEqual([_deMariano]);
        expect(_buzonPepe.noLeidos("Entrada").length).toBe(1);
        expect(_buzonPepe.favoritos()).toEqual([]);
    });

    it("un destinatario no registrado se ignora y los demás igual reciben", () => {
        const { _gestor, _buzonIvan, _buzonMariano } = _crearGestor();
        const _externo = new Contacto("Externo", "externo@otra.com");
        const _correo = Correo.crear("Hola", "Texto", _ivan, [_mariano, _externo]);

        _gestor.enviar(_correo);

        expect(_buzonMariano.cantidad("Entrada")).toBe(1);
        expect(_buzonIvan.listar("Enviados")).toEqual([_correo]);
        expect(_gestor.estaRegistrado(_externo)).toBe(false);
    });

    it("si el remitente se incluye como destinatario, no recibe su propio correo", () => {
        const { _gestor, _buzonIvan, _buzonMariano } = _crearGestor();
        const _correo = Correo.crear("Recordatorio", "Texto", _ivan, [_ivan, _mariano]);

        _gestor.enviar(_correo);

        expect(_buzonIvan.cantidad("Entrada")).toBe(0);
        expect(_buzonIvan.listar("Enviados")).toEqual([_correo]);
        expect(_buzonMariano.cantidad("Entrada")).toBe(1);
    });

    it("un correo inválido no se entrega a nadie", () => {
        const { _gestor, _buzonIvan, _buzonMariano } = _crearGestor();
        const _sinAsunto = Correo.crear("  ", "Texto", _ivan, [_mariano]);

        expect(() => _gestor.enviar(_sinAsunto)).toThrow("El asunto es obligatorio");

        expect(_buzonIvan.cantidad("Enviados")).toBe(0);
        expect(_buzonMariano.cantidad("Entrada")).toBe(0);
    });

    it("un borrador enviado sale de Borradores y llega al destinatario", () => {
        const { _gestor, _buzonIvan, _buzonMariano } = _crearGestor();
        const _borrador = _buzonIvan.redactar(_ivan, "", "", []);
        _borrador.setAsunto("Hola");
        _borrador.agregarDestinatario(_mariano);

        _gestor.enviar(_borrador);

        expect(_buzonIvan.cantidad("Borradores")).toBe(0);
        expect(_buzonIvan.listar("Enviados")).toEqual([_borrador]);
        expect(_buzonMariano.listar("Entrada").length).toBe(1);
    });

    it("enviar dos veces el mismo correo no lo duplica en ningún buzón", () => {
        const { _gestor, _buzonIvan, _buzonMariano } = _crearGestor();
        const _correo = Correo.crear("Hola", "Texto", _ivan, [_mariano]);
        _gestor.enviar(_correo);

        expect(() => _gestor.enviar(_correo)).toThrow();

        expect(_buzonIvan.cantidad("Enviados")).toBe(1);
        expect(_buzonMariano.cantidad("Entrada")).toBe(1);
    });

    it("el correo recibido ya está enviado: el destinatario no puede editarlo", () => {
        const { _gestor, _buzonMariano } = _crearGestor();
        _gestor.enviar(Correo.crear("Hola", "Texto", _ivan, [_mariano]));

        const _recibido = _buzonMariano.listar("Entrada")[0];

        expect(() => _recibido.setAsunto("Cambiado")).toThrow("no se puede modificar");
    });
});

describe("GestorMail: borradores del usuario (RF-07)", () => {
    const _ivan = new Contacto("Ivan", "ivan@gmail.com");
    const _mariano = new Contacto("Mariano", "mariano@gmail.com");

    it("redacta, recupera, edita y envía un borrador desde el gestor", () => {
        const _gestor = new GestorMail();
        const _buzonIvan = _gestor.registrar(_ivan);
        const _buzonMariano = _gestor.registrar(_mariano);

        const _borrador = _gestor.redactar(_ivan, "", "", []);
        expect(_gestor.borradoresDe(_ivan)).toEqual([_borrador]);

        _gestor.editarBorrador(_ivan, _borrador, { asunto: "Hola", contenido: "Texto", destinatarios: [_mariano] });
        expect(_gestor.borradoresDe(_ivan)[0].getAsunto()).toBe("Hola");

        _gestor.enviar(_borrador);

        expect(_buzonIvan.cantidad("Borradores")).toBe(0);
        expect(_buzonIvan.listar("Enviados")).toEqual([_borrador]);
        expect(_buzonMariano.listar("Entrada")[0].getAsunto()).toBe("Hola");
    });

    it("los borradores de un usuario no aparecen en el buzón de otro", () => {
        const _gestor = new GestorMail();
        _gestor.registrar(_ivan);
        _gestor.registrar(_mariano);

        _gestor.redactar(_ivan, "Privado", "", []);

        expect(_gestor.borradoresDe(_ivan).length).toBe(1);
        expect(_gestor.borradoresDe(_mariano).length).toBe(0);
    });

    it("un usuario no registrado no puede redactar", () => {
        const _gestor = new GestorMail();

        expect(() => _gestor.redactar(_ivan, "Hola", "", [])).toThrow("no está registrado");
    });
});

describe("GestorMail: 100 correos, búsquedas y filtros compuestos", () => {
    const _profe = new Contacto("Profe UCP", "profe@ucp.edu.ar");
    const _ivan = new Contacto("Ivan", "ivan@gmail.com");
    const _mariano = new Contacto("Mariano", "mariano@gmail.com");

    // Se envían 100 correos a Mariano con el mismo mecanismo (gestor.enviar):
    //  - remitente: el profe (UCP) si i es múltiplo de 4, si no Ivan (gmail)
    //  - asunto: "Examen i" (múltiplos de 10), "Proyecto i" (múltiplos de 5),
    //            "Reunión i" (múltiplos de 7), si no "Aviso i"
    //  - contenido: "Entrega final" si i es múltiplo de 3, si no "Texto"
    // Después Mariano marca como leídos los primeros 50.
    function _preparar() {
        const _gestor = new GestorMail();
        const _buzonProfe = _gestor.registrar(_profe);
        const _buzonIvan = _gestor.registrar(_ivan);
        const _buzonMariano = _gestor.registrar(_mariano);

        for (let i = 1; i <= 100; i++) {
            const _asunto = i % 10 === 0 ? `Examen ${i}`
                : i % 5 === 0 ? `Proyecto ${i}`
                : i % 7 === 0 ? `Reunión ${i}`
                : `Aviso ${i}`;
            const _contenido = i % 3 === 0 ? "Entrega final" : "Texto";
            const _remitente = i % 4 === 0 ? _profe : _ivan;
            _gestor.enviar(Correo.crear(_asunto, _contenido, _remitente, [_mariano]));
        }

        _buzonMariano.listar("Entrada").slice(0, 50).forEach((_c) => _c.marcarComoLeido());
        return { _gestor, _buzonProfe, _buzonIvan, _buzonMariano };
    }

    const _numeros = (correos: readonly ICorreo[]) =>
        correos.map((_c) => Number(_c.getAsunto().split(" ")[1]));

    it("los 100 correos llegan a la Entrada de Mariano y a Enviados de cada remitente", () => {
        const { _buzonProfe, _buzonIvan, _buzonMariano } = _preparar();

        expect(_buzonMariano.cantidad("Entrada")).toBe(100);
        expect(_buzonProfe.cantidad("Enviados")).toBe(25);
        expect(_buzonIvan.cantidad("Enviados")).toBe(75);
        expect(_buzonProfe.cantidad("Entrada")).toBe(0);
        expect(_buzonIvan.cantidad("Entrada")).toBe(0);
    });

    it("busca por asunto sin distinguir mayúsculas y con coincidencias parciales", () => {
        const { _buzonMariano } = _preparar();

        expect(_numeros(_buzonMariano.buscar("Examen"))).toEqual([10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
        expect(_buzonMariano.buscar("EXAMEN")).toHaveLength(10);
        expect(_buzonMariano.buscar("xam")).toHaveLength(10);
        expect(_numeros(_buzonMariano.buscar("proyecto"))).toEqual([5, 15, 25, 35, 45, 55, 65, 75, 85, 95]);
        expect(_buzonMariano.buscar("Reunión")).toHaveLength(12);
        expect(_buzonMariano.buscar("no existe en ningún correo")).toEqual([]);
    });

    it("busca por remitente y por contenido", () => {
        const { _buzonMariano } = _preparar();

        expect(_buzonMariano.buscar("profe@ucp.edu.ar")).toHaveLength(25);
        expect(_buzonMariano.buscar("Ivan")).toHaveLength(75);
        expect(_buzonMariano.buscar("Entrega final")).toHaveLength(33);
    });

    it("un filtro compuesto con AND: correos académicos importantes (UCP y Examen)", () => {
        const { _buzonMariano } = _preparar();

        const _resultado = correosAcademicosImportantes().aplicar(_buzonMariano.listar("Entrada"));

        expect(_numeros(_resultado)).toEqual([20, 40, 60, 80, 100]);
    });

    it("un filtro compuesto con AND y contenido: pendientes de revisión (no leídos con Entrega)", () => {
        const { _buzonMariano } = _preparar();

        const _resultado = pendientesDeRevision().aplicar(_buzonMariano.listar("Entrada"));

        expect(_resultado).toHaveLength(17);
        expect(_resultado.every((_c) => !_c.getLeido() && _c.getContenido().includes("Entrega"))).toBe(true);
        expect(Math.min(..._numeros(_resultado))).toBe(51);
    });

    it("un filtro compuesto con OR y NOT: correos para seguimiento (Proyecto o Reunión, sin leer)", () => {
        const { _buzonMariano } = _preparar();

        const _resultado = correosParaSeguimiento().aplicar(_buzonMariano.listar("Entrada"));

        expect(_numeros(_resultado)).toEqual([55, 56, 63, 65, 75, 77, 84, 85, 91, 95, 98]);
    });

    it("un filtro armado en el momento combinando predicados con and, or y not", () => {
        const { _buzonMariano } = _preparar();
        const _examenOProyecto = or(asuntoContiene("Examen"), asuntoContiene("Proyecto"));
        const _filtro = new Filtro("Sin leer de la UCP o importantes", or(and(_examenOProyecto, not(leido)), remitenteDeDominio("ucp.edu.ar")));

        const _resultado = _buzonMariano.filtrar("Entrada", _filtro.getPredicado());

        // 25 de la UCP (múltiplos de 4) + Examen/Proyecto sin leer que no son de la UCP.
        // Examen/Proyecto sin leer: 55,60,65,70,75,80,85,90,95,100 -> sin los múltiplos de 4 (60,80,100): 55,65,70,75,85,90,95
        expect(_resultado).toHaveLength(25 + 7);
    });

    it("el mismo filtro se puede aplicar sobre distintas bandejas", () => {
        const { _buzonProfe, _buzonMariano } = _preparar();
        const _filtro = correosAcademicosImportantes();

        expect(_filtro.aplicar(_buzonMariano.listar("Entrada"))).toHaveLength(5);
        expect(_filtro.aplicar(_buzonProfe.listar("Enviados"))).toHaveLength(5);
        expect(_filtro.aplicar(_buzonProfe.listar("Entrada"))).toHaveLength(0);
    });

    it("el resultado de los filtros se actualiza al cambiar el estado, sin volver a guardar nada", () => {
        const { _buzonMariano } = _preparar();
        const _filtro = pendientesDeRevision();
        expect(_filtro.aplicar(_buzonMariano.listar("Entrada"))).toHaveLength(17);

        _buzonMariano.listar("Entrada").forEach((_c) => _c.marcarComoLeido());

        expect(_filtro.aplicar(_buzonMariano.listar("Entrada"))).toHaveLength(0);
        expect(_buzonMariano.noLeidos("Entrada")).toEqual([]);
    });

    it("las estadísticas del buzón de Mariano reflejan los 100 correos", () => {
        const { _buzonMariano } = _preparar();

        expect(_buzonMariano.resumen("Entrada")).toEqual({ total: 100, leidos: 50, noLeidos: 50 });
        expect(_buzonMariano.asuntos("Entrada")).toHaveLength(100);
        expect(_buzonMariano.asuntos("Entrada")[0]).toBe("Aviso 1");
    });

    it("eliminar uno de los 100 solo afecta al buzón de quien lo elimina", () => {
        const { _buzonProfe, _buzonMariano } = _preparar();
        const _propio = _buzonMariano.listar("Entrada").find((_c) => _c.getAsunto() === "Examen 20")!;

        _buzonMariano.eliminar(_propio);

        expect(_buzonMariano.cantidad("Entrada")).toBe(99);
        expect(_buzonMariano.listar("Eliminados")).toEqual([_propio]);
        expect(_buzonMariano.buscar("Examen 20")).toEqual([]);
        expect(_buzonProfe.cantidad("Enviados")).toBe(25);
    });
});