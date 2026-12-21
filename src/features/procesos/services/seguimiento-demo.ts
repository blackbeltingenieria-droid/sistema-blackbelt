import { persistir } from './plan-remoto';
import { useSyncExternalStore } from 'react';
import { todayIso } from '../../../lib/autofill';
import type { Objetivo } from '../domain/objetivos';
import { vinculadas } from '../domain/acumulado';

export const acciones = ['Solicitar actualización','Enviar recordatorio','Añadir comentario'] as const;
export type Accion = typeof acciones[number];
export type Mensaje = {
  id:number; objetivo:number; destinatario:number; autor:string; tipo:Accion;
  texto:string; fecha:string; plazo:string; atendido?:string;
};

let mensajes: Mensaje[] = [];
const oyentes = new Set<() => void>();
function suscribir(fn: () => void) {
  oyentes.add(fn);
  return () => { oyentes.delete(fn); };
}
export function useSeguimiento() {
  return useSyncExternalStore(suscribir, () => mensajes);
}

export const leerMensajes = () => mensajes;
export function publicar(lista: Mensaje[]) {
  mensajes = lista;
  oyentes.forEach(fn => fn());
}

export async function enviar(o: Objetivo, gerente:boolean, autor:string, tipo:Accion, texto:string, plazo:string) {
  if (!gerente || !texto.trim()) throw Error('Se requiere un mensaje de gerencia.');
  const id = await persistir('mensaje',{id:o.id,tipo,texto,plazo});
  publicar([{id:id ?? mensajes.length+1,objetivo:o.id,destinatario:o.responsable,autor,tipo,
    texto:texto.trim(),fecha:todayIso(),plazo},...mensajes]);
  return id;
}

export async function atender(id:number, usuario:number) {
  await persistir('leido',{id});
  publicar(mensajes.map(m => m.id === id && usuario === m.destinatario ? {...m, atendido:todayIso()} : m));
}

export function notificarAvance(o:Objetivo, plan:Objetivo[], usuario:number) {
  if (o.responsable !== usuario) return;
  const ids = new Set([o.id,...plan.filter(m=>vinculadas(m,o)).map(m=>m.id)]);
  publicar(mensajes.map(m => !m.atendido && ids.has(m.objetivo) && m.destinatario === usuario &&
    m.tipo !== 'Añadir comentario' ? {...m, atendido:todayIso()} : m));
}
