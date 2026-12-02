import { describe, it, expect, beforeEach } from 'vitest';
import { Agenda } from '../src/Agenda';
import { Contacto } from '../src/Contacto';
import { Correo } from '../src/Correo';
import { Buzon } from '../src/Buzon';

describe('Agenda', () => {
  let agenda: Agenda;
  let contacto1: Contacto;
  let contacto2: Contacto;

  beforeEach(() => {
    agenda = new Agenda();
    contacto1 = new Contacto('Juan Pérez', 'juan.perez@gmail.com');
    contacto2 = new Contacto('Ana Gómez', 'ana.gomez@gmail.com');
  });

  it('debe iniciar vacía', () => {
    expect(agenda.cantidad()).toBe(0);
    expect(agenda.listar()).toEqual([]);
  });

  it('debe permitir agregar un contacto y aumentar la cantidad', () => {
    agenda.agregar(contacto1);
    
    expect(agenda.cantidad()).toBe(1);
    expect(agenda.listar()).toContain(contacto1);
  });

  it('no debe permitir agregar dos contactos con el mismo correo (insensible a mayúsculas)', () => {
    agenda.agregar(contacto1);
    
    // Creamos otro contacto con el mismo email pero distintas mayúsculas
    const contactoDuplicado = new Contacto('Juan Modificado', 'JUAN.PEREZ@gmail.com');

    expect(() => agenda.agregar(contactoDuplicado)).toThrowError(
      /Ya existe un contacto con el email/i
    );
    expect(agenda.cantidad()).toBe(1);
  });

  it('debe permitir consultar un contacto existente (normalizando el email)', () => {
    agenda.agregar(contacto1);

    const encontrado = agenda.consultar('  JUAN.Perez@gmail.com  ');
    
    expect(encontrado).toBeDefined();
    expect(encontrado?.getNombreCompleto()).toBe('Juan Pérez');
  });

  it('debe retornar undefined al consultar un correo que no existe', () => {
    const encontrado = agenda.consultar('noexiste@gmail.com');
    expect(encontrado).toBeUndefined();
  });

  it('el método listar debe retornar una copia de solo lectura (inmutable)', () => {
    agenda.agregar(contacto1);
    const lista1 = agenda.listar();
    
    expect(() => {
      (lista1 as Contacto[]).push(contacto2);
    }).not.toThrow(); // El array externo cambia, pero la agenda interna debe mantenerse intacta

    expect(agenda.cantidad()).toBe(1);
  });

  it('debe permitir modificar los datos de un contacto existente', () => {
    agenda.agregar(contacto1);

    const modificado = agenda.modificar('juan.perez@gmail.com', {
      nombreCompleto: 'Juan Carlos Pérez',
      email: 'nuevo.juan@gmail.com'
    });

    expect(modificado.getNombreCompleto()).toBe('Juan Carlos Pérez');
    expect(modificado.getEmail()).toBe('nuevo.juan@gmail.com');
    expect(agenda.consultar('juan.perez@gmail.com')).toBeUndefined();
    expect(agenda.consultar('nuevo.juan@gmail.com')).toBeDefined();
  });

  it('debe lanzar un error al intentar modificar un contacto que no existe', () => {
    expect(() => {
      agenda.modificar('fantasma@gmail.com', { nombreCompleto: 'Otro' });
    }).toThrowError(/No existe un contacto con el email/i);
  });

  it('debe permitir eliminar un contacto correctamente', () => {
    agenda.agregar(contacto1);
    agenda.agregar(contacto2);
    expect(agenda.cantidad()).toBe(2);

    agenda.eliminar('juan.perez@gmail.com');

    expect(agenda.cantidad()).toBe(1);
    expect(agenda.consultar('juan.perez@gmail.com')).toBeUndefined();
    expect(agenda.listar()).toContain(contacto2);
  });

  it('debe lanzar un error al intentar eliminar un correo inexistente', () => {
    expect(() => {
      agenda.eliminar('noexiste@gmail.com');
    }).toThrowError(/No existe un contacto con el email/i);
  });
});

describe('Agenda: modificaciones y relación con los correos (RF-03)', () => {
  it('no permite modificar el email de un contacto por uno que ya existe', () => {
    const agenda = new Agenda();
    const juan = new Contacto('Juan Pérez', 'juan.perez@gmail.com');
    const ana = new Contacto('Ana Gómez', 'ana.gomez@gmail.com');
    agenda.agregar(juan);
    agenda.agregar(ana);

    expect(() => agenda.modificar('juan.perez@gmail.com', { email: 'ANA.gomez@gmail.com' }))
      .toThrowError(/Ya existe un contacto con el email/i);

    // La agenda queda exactamente como estaba.
    expect(agenda.listar()).toEqual([juan, ana]);
  });

  it('permite cambiar el email a uno libre y el contacto viejo deja de existir', () => {
    const agenda = new Agenda();
    agenda.agregar(new Contacto('Juan Pérez', 'juan.perez@gmail.com'));

    const nuevo = agenda.modificar('juan.perez@gmail.com', { email: 'juan@ucp.edu.ar' });

    expect(nuevo.getEmail()).toBe('juan@ucp.edu.ar');
    expect(agenda.existe('juan.perez@gmail.com')).toBe(false);
    expect(agenda.cantidad()).toBe(1);
  });

  it('modificar con un dato inválido falla y no cambia la agenda', () => {
    const agenda = new Agenda();
    const juan = new Contacto('Juan Pérez', 'juan.perez@gmail.com');
    agenda.agregar(juan);

    expect(() => agenda.modificar('juan.perez@gmail.com', { email: 'no-es-un-email' }))
      .toThrowError(/Formato de email inválido/i);

    expect(agenda.consultar('juan.perez@gmail.com')).toBe(juan);
  });

  it('eliminar un contacto de la agenda no elimina los correos históricos que lo referencian', () => {
    const agenda = new Agenda();
    const juan = new Contacto('Juan Pérez', 'juan.perez@gmail.com');
    const ana = new Contacto('Ana Gómez', 'ana.gomez@gmail.com');
    agenda.agregar(juan);
    agenda.agregar(ana);
    const buzon = new Buzon();
    const correo = new Correo(1, 'Hola', 'Texto', ana, [juan]);
    buzon.recibir(correo);

    agenda.eliminar('juan.perez@gmail.com');

    expect(agenda.existe('juan.perez@gmail.com')).toBe(false);
    expect(buzon.listar('Entrada')).toEqual([correo]);
    expect(correo.getDestinatarios()).toEqual([juan]);
    expect(correo.getDestinatarios()[0].getNombreCompleto()).toBe('Juan Pérez');
  });
});