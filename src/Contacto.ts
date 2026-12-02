import { IContacto } from './IContacto';

// Función auxiliar: decide si un texto tiene formato de email válido.
function esEmailValido(email: string): boolean {
  // .some(...) pregunta: "¿el caracter cumple esta condición?".
  // tieneEspacios es true si el email tiene algún espacio en cualquier parte.
  const tieneEspacios = [...email].some((caracter) => caracter.trim() === '');
  // Si tiene espacios, ya sabemos que es inválido y cortamos acá.
  if (tieneEspacios) return false;

  // split('@') corta el texto cada vez que aparece una arroba y devuelve las partes.
  const partes = email.split('@');
  // Tiene que haber un arroba, o sea 2 partes.
  if (partes.length !== 2) return false;

  // guardamos la primera parte en "local" (antes de la @)
  // y la segunda en "dominio" (después de la @).
  const [local, dominio] = partes;
  // La parte de antes de la arroba no puede estar vacía ej: ("@ucp.com" es inválido).
  if (local.length === 0) return false;

  // Cortamos el dominio por los puntos.
  const etiquetas = dominio.split('.');

  return etiquetas.length >= 2 && etiquetas.every((etiqueta) => etiqueta.length > 0);
}

export class Contacto implements IContacto {

  private readonly _nombreCompleto: string;
  private readonly _email: string;
 
  constructor(nombreCompleto: string, email: string) 
  {

    const nombre = nombreCompleto?.trim() ?? '';

    const mail = email?.trim().toLowerCase() ?? '';
 

    if (nombre.length === 0) {
      throw new Error('El nombre completo es obligatorio');
    }

    if (!esEmailValido(mail)) {
      throw new Error(`Formato de email inválido: "${email}"`);
    }
 

    this._nombreCompleto = nombre;
    this._email = mail;
    // Object.freeze "congela" el objeto: nadie puede agregarle ni cambiarle propiedades desde afuera. 
    Object.freeze(this);
  }

  getNombreCompleto(): string {
    return this._nombreCompleto;
  }

  getEmail(): string {
    return this._email;
  }

  // Dos contactos son "el mismo" si tienen el mismo email, aunque el nombre
  // sea distinto. Con esto la Agenda puede detectar duplicados. Compara por
  // getEmail() y no por el atributo privado, así funciona con cualquier IContacto.
  equals(otro: IContacto): boolean {
    return this._email === otro.getEmail();
  }
 
  // creamos un contacto NUEVO con el nombre nuevo y el mismo email.
  // El original queda intacto, así los correos viejos que lo referencian no se alteran.
  conNombre(nuevoNombre: string): Contacto {
    return new Contacto(nuevoNombre, this._email);
  }
 
  // Lo mismo pero cambiando el email. Como pasa por el constructor,
  // el email nuevo también se valida y se normaliza.
  conEmail(nuevoEmail: string): Contacto {
    return new Contacto(this._nombreCompleto, nuevoEmail);
  }
}
