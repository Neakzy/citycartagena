// Validación declarativa de entradas en servidor. Nunca confiar en el frontend.
import { badRequest } from './http.js';

const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

/**
 * schema: { campo: { type: 'string'|'int'|'bool'|'enum'|'array', required, min, max, enum, pattern, items } }
 * Devuelve solo los campos declarados (descarta cualquier otro, p. ej. datos financieros).
 */
export function validate(input, schema) {
  const out = {};
  const errors = {};
  for (const [key, rule] of Object.entries(schema)) {
    let v = input?.[key];
    if (v === undefined || v === null || v === '') {
      if (rule.required) errors[key] = 'Campo obligatorio.';
      else if (rule.default !== undefined) out[key] = rule.default;
      continue;
    }
    switch (rule.type) {
      case 'string': {
        if (typeof v !== 'string') { errors[key] = 'Debe ser texto.'; break; }
        v = v.replace(CONTROL, '').trim();
        if (rule.required && !v) { errors[key] = 'Campo obligatorio.'; break; }
        if (rule.min && v.length < rule.min) { errors[key] = `Mínimo ${rule.min} caracteres.`; break; }
        if (rule.max && v.length > rule.max) { errors[key] = `Máximo ${rule.max} caracteres.`; break; }
        if (rule.pattern && !rule.pattern.test(v)) { errors[key] = rule.patternMessage || 'Formato inválido.'; break; }
        out[key] = v;
        break;
      }
      case 'int': {
        const n = typeof v === 'number' ? v : Number(v);
        if (!Number.isInteger(n)) { errors[key] = 'Debe ser un número entero.'; break; }
        if (rule.min !== undefined && n < rule.min) { errors[key] = `Debe ser al menos ${rule.min}.`; break; }
        if (rule.max !== undefined && n > rule.max) { errors[key] = `Debe ser como máximo ${rule.max}.`; break; }
        out[key] = n;
        break;
      }
      case 'bool':
        if (typeof v !== 'boolean') { errors[key] = 'Debe ser verdadero o falso.'; break; }
        out[key] = v;
        break;
      case 'enum':
        if (!rule.enum.includes(v)) { errors[key] = 'Valor no permitido.'; break; }
        out[key] = v;
        break;
      case 'array':
        if (!Array.isArray(v) || (rule.max && v.length > rule.max)) { errors[key] = 'Lista inválida.'; break; }
        if (rule.items?.enum && v.some((x) => !rule.items.enum.includes(x))) { errors[key] = 'Valor no permitido en la lista.'; break; }
        if (rule.min && v.length < rule.min) { errors[key] = `Selecciona al menos ${rule.min}.`; break; }
        out[key] = [...new Set(v)];
        break;
      default:
        throw new Error(`Tipo de regla desconocido: ${rule.type}`);
    }
  }
  if (Object.keys(errors).length) throw badRequest('Revisa los campos marcados.', errors);
  return out;
}

export const intParam = (v) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n <= 0) throw badRequest('Identificador inválido.');
  return n;
};
