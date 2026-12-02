import { describe, it, expect } from "vitest";
import { Contacto } from "../src/Contacto";

describe("RF-03: contactos", () => {
    it("rechaza un email con formato inválido", () => {
        expect(() => {
            new Contacto("Maria", " ");
        }).toThrow("Formato de email inválido");
    });

    it("rechaza un nombre vacío", () => {
        expect(() => {
            new Contacto("   ", "maria@gmail.com");
        }).toThrow("El nombre completo es obligatorio");
    });

    it("expone el nombre y el email normalizado", () => {
        const _maria = new Contacto("  Maria Perez ", " Maria@Gmail.com ");

        expect(_maria.getNombreCompleto()).toBe("Maria Perez");
        expect(_maria.getEmail()).toBe("maria@gmail.com");
    });
});

describe("RF-03: contactos inmutables y con identidad por email", () => {
    it("dos contactos con el mismo email son el mismo, aunque cambie el nombre o las mayúsculas", () => {
        const _a = new Contacto("Maria", "maria@gmail.com");
        const _b = new Contacto("Maria Perez", " MARIA@gmail.com ");

        expect(_a.equals(_b)).toBe(true);
    });

    it("dos contactos con distinto email no son el mismo", () => {
        const _a = new Contacto("Maria", "maria@gmail.com");
        const _b = new Contacto("Maria", "otra@gmail.com");

        expect(_a.equals(_b)).toBe(false);
    });

    it("equals funciona con cualquier objeto que cumpla IContacto", () => {
        const _maria = new Contacto("Maria", "maria@gmail.com");
        const _otraImplementacion = {
            getNombreCompleto: () => "Maria",
            getEmail: () => "maria@gmail.com",
            equals: () => true,
        };

        expect(_maria.equals(_otraImplementacion)).toBe(true);
    });

    it("conNombre devuelve un contacto nuevo y deja el original intacto", () => {
        const _original = new Contacto("Maria", "maria@gmail.com");

        const _nuevo = _original.conNombre("Maria Lopez");

        expect(_nuevo).not.toBe(_original);
        expect(_nuevo.getNombreCompleto()).toBe("Maria Lopez");
        expect(_nuevo.getEmail()).toBe("maria@gmail.com");
        expect(_original.getNombreCompleto()).toBe("Maria");
    });

    it("conEmail valida el email nuevo y deja el original intacto", () => {
        const _original = new Contacto("Maria", "maria@gmail.com");

        const _nuevo = _original.conEmail("Nueva@Gmail.com");

        expect(_nuevo.getEmail()).toBe("nueva@gmail.com");
        expect(_original.getEmail()).toBe("maria@gmail.com");
        expect(() => _original.conEmail("sin-arroba")).toThrow("Formato de email inválido");
    });

    it("está congelado: no se pueden cambiar ni agregar propiedades desde afuera", () => {
        const _maria = new Contacto("Maria", "maria@gmail.com");

        expect(Object.isFrozen(_maria)).toBe(true);
        expect(() => { (_maria as any)._email = "hack@gmail.com"; }).toThrow();
        expect(() => { (_maria as any).telefono = "123"; }).toThrow();
        expect(_maria.getEmail()).toBe("maria@gmail.com");
    });

    it.each([
        ["con espacios", "ma ria@gmail.com"],
        ["sin arroba", "mariagmail.com"],
        ["con dos arrobas", "ma@ria@gmail.com"],
        ["sin parte local", "@gmail.com"],
        ["sin punto en el dominio", "maria@gmail"],
        ["con una etiqueta vacía", "maria@gmail..com"],
    ])("rechaza un email %s", (_motivo, _email) => {
        expect(() => new Contacto("Maria", _email)).toThrow("Formato de email inválido");
    });
});