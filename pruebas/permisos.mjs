/* Comprueba en la base local que cada quien solo puede hacer lo suyo. Uso: npm run pruebas */
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: publica, SUPABASE_SECRET_KEY: secreta } = process.env;
if (!url?.startsWith('http://127.0.0.1')) throw new Error('Estas pruebas escriben datos: solo corren contra la base local.');
const nuevo = (k) => createClient(url, k, { auth: { persistSession: false, autoRefreshToken: false } });
const raiz = nuevo(secreta), anon = nuevo(publica), creados = [];
let mal = 0;
const ok = (nombre, bien) => { if (!bien) mal++; console.log(bien ? 'OK  ' : 'MAL ', nombre); };

async function persona(perfil) {
  const correo = `${randomUUID()}@prueba.test`, password = randomUUID();
  const { data, error } = await raiz.auth.admin.createUser({ email: correo, password, email_confirm: true });
  if (error) throw error;
  creados.push(data.user.id);
  if (perfil) { const { error: e } = await raiz.from('perfiles').insert({ id: data.user.id, nombre: 'Prueba', correo, ...perfil }); if (e) throw e; }
  const c = nuevo(publica);
  const { error: e } = await c.auth.signInWithPassword({ email: correo, password });
  if (e) throw e;
  return { c, id: data.user.id };
}

const antes = (await raiz.from('borrador').select('*').single()).data;
const tope = (await raiz.from('versiones').select('id').order('id', { ascending: false }).limit(1)).data[0]?.id ?? 0;
const ultimo = async (t) => (await raiz.from(t).select('id').order('id', { ascending: false }).limit(1)).data[0]?.id ?? 0;
const regTope = await ultimo('registro'), avTope = await ultimo('avisos');
const perfilAntes = (await raiz.from('asistente').select('perfil').single()).data?.perfil;
try {
  const [admin, editor, extrano, inactivo] = await Promise.all([persona({ rol: 'admin' }), persona({ rol: 'editor' }), persona(null), persona({ rol: 'admin', activo: false })]);
  const rev = async () => (await raiz.from('borrador').select('revision').single()).data.revision;
  const guardar = (p, r, x = {}) => p.c.rpc('guardar_borrador', { p_contenido: x, p_revision: r });
  const subir = (c, cubo = 'medios') => c.storage.from(cubo).createSignedUploadUrl(`${randomUUID()}.webp`);

  for (const [quien, c] of [['el público', anon], ['una cuenta sin perfil', extrano.c], ['alguien sin acceso', inactivo.c]]) {
    const [p, b, v, g, pub, s, si] = await Promise.all([c.from('perfiles').select('id'), c.from('borrador').select('id'), c.from('versiones').select('id'), guardar({ c }, await rev()), c.rpc('publicar', { p_revision: await rev() }), subir(c), subir(c, 'instagram')]);
    ok(`${quien} no lee el equipo, el borrador ni el historial`, [p, b, v].every((r) => r.error || r.data.length === 0));
    ok(`${quien} no guarda, no publica y no sube`, g.error && pub.error && s.error && si.error);
  }
  const [cuenta, lee, tabla] = [{ p_eventos: [['pagina', '/']] }, { p_desde: '2020-01-01' }, 'visitas'];
  for (const [quien, c] of [['el público', anon], ['una cuenta sin perfil', extrano.c], ['alguien sin acceso', inactivo.c], ['un editor', editor.c]]) {
    const escribe = await c.from(tabla).insert({ dia: '2020-01-01', tipo: 'pagina', valor: '/' });
    ok(`${quien} no inventa visitas`, (await c.rpc('contar', cuenta)).error && escribe.error);
  }
  await raiz.from(tabla).insert({ dia: '2020-01-01', tipo: 'visita', valor: 'Celular', total: 3 });
  const ve = async (c) => (await c.rpc('metricas', lee)).data?.dias['2020-01-01'];
  ok('el equipo ve las visitas', (await ve(editor.c)) === 3);
  ok('nadie más ve las visitas', !(await ve(anon)) && !(await ve(extrano.c)) && !(await ve(inactivo.c)));

  ok('nadie se registra por su cuenta', (await anon.auth.signUp({ email: `${randomUUID()}@prueba.test`, password: randomUUID() })).error);

  const frase = (aprobado) => ({ tipo: 'frase', datos: { texto: 'prueba-permisos' }, aprobado });
  const propone = (c, a) => c.from('reserva').insert(frase(a)).select('id').single();
  for (const [quien, c] of [['el público', anon], ['una cuenta sin perfil', extrano.c], ['alguien sin acceso', inactivo.c]]) {
    const [l, i, a] = await Promise.all([c.from('reserva').select('id'), propone(c, false), c.from('automatico').update({ activo: false }).eq('id', 1).select('id')]);
    ok(`${quien} no ve ni toca la reserva`, (l.error || !l.data.length) && i.error && (a.error || !a.data.length));
  }
  const suya = await propone(editor.c, false), deAdmin = await propone(admin.c, true);
  ok('un editor propone y un admin agrega aprobado', !suya.error && !deAdmin.error);
  ok('un editor no aprueba', (await propone(editor.c, true)).error && !(await editor.c.from('reserva').update({ aprobado: true }).eq('id', suya.data.id).select('id')).data?.length);
  ok('un editor no quita lo aprobado', !(await editor.c.from('reserva').delete().eq('id', deAdmin.data.id).select('id')).data?.length);
  ok('un editor no apaga el cambio automático', !(await editor.c.from('automatico').update({ activo: false }).eq('id', 1).select('id')).data?.length);
  ok('nadie cambia una pieza ya aprobada', (await admin.c.from('reserva').update({ datos: {} }).eq('id', deAdmin.data.id)).error);
  ok('nadie publica como si fuera automático', (await Promise.all([anon, editor.c, admin.c].map((c) => c.rpc('publicar_automatico', { p_contenido: {}, p_version: tope, p_piezas: [deAdmin.data.id] })))).every((x) => x.error));

  const ig = (c, x = {}) => c.from('instagram').insert({ texto: 'prueba-permisos', medios: [{ foto: 'x', alt: '' }], ...x }).select('id, revision').single();
  for (const [quien, c] of [['el público', anon], ['una cuenta sin perfil', extrano.c], ['alguien sin acceso', inactivo.c]]) {
    const [l, i] = await Promise.all([c.from('instagram').select('id'), ig(c)]);
    ok(`${quien} no ve ni prepara publicaciones de Instagram`, (l.error || !l.data.length) && i.error);
  }
  const [post, ajeno] = [await ig(editor.c), await ig(admin.c)];
  ok('un editor prepara una publicación', !post.error && !ajeno.error);
  ok('nadie la marca como enviada', (await ig(admin.c, { estado: 'publicada' })).error && (await admin.c.from('instagram').update({ estado: 'enviando' }).eq('id', post.data.id)).error);
  ok('cada edición cambia la revisión', (await editor.c.from('instagram').update({ texto: 'prueba-permisos' }).eq('id', post.data.id).select('revision').single()).data?.revision === 1);
  ok('un editor no quita la de otro', !(await editor.c.from('instagram').delete().eq('id', ajeno.data.id).select('id')).data?.length);
  await raiz.from('instagram').update({ estado: 'enviando' }).eq('id', post.data.id);
  ok('nadie cambia ni quita lo que se está enviando', !(await admin.c.from('instagram').update({ texto: 'prueba-permisos' }).eq('id', post.data.id).select('id')).data?.length && !(await admin.c.from('instagram').delete().eq('id', post.data.id).select('id')).data?.length);

  const pl = (c) => c.from('plantillas').insert({ nombre: 'prueba-permisos', datos: { fondo: '#121316', capas: [] } }).select('id').single();
  for (const [quien, c] of [['el público', anon], ['una cuenta sin perfil', extrano.c], ['alguien sin acceso', inactivo.c]]) {
    const [l, i] = await Promise.all([c.from('plantillas').select('id'), pl(c)]);
    ok(`${quien} no ve ni guarda plantillas de diseño`, (l.error || !l.data.length) && i.error);
  }
  const [plSuya, plOtra] = [await pl(editor.c), await pl(admin.c)];
  ok('un editor guarda una plantilla', !plSuya.error && !plOtra.error);
  ok('nadie cambia una plantilla guardada', (await editor.c.from('plantillas').update({ nombre: 'otra' }).eq('id', plSuya.data.id)).error || !(await raiz.from('plantillas').select('id').eq('nombre', 'otra')).data.length);
  ok('un editor no borra la de otro', !(await editor.c.from('plantillas').delete().eq('id', plOtra.data.id).select('id')).data?.length);
  ok('un editor borra la suya y un administrador cualquiera', !!(await editor.c.from('plantillas').delete().eq('id', plSuya.data.id).select('id')).data?.length && !!(await admin.c.from('plantillas').delete().eq('id', plOtra.data.id).select('id')).data?.length);

  const sabe = (c) => c.from('asistente').select('revision').maybeSingle();
  const ensena = (c, r, x = { perfil: { voz: 'prueba-permisos' } }) => c.from('asistente').update(x).eq('id', 1).eq('revision', r).select('revision').maybeSingle();
  const va = (await sabe(raiz)).data.revision;
  for (const [quien, c] of [['el público', anon], ['una cuenta sin perfil', extrano.c], ['alguien sin acceso', inactivo.c]]) ok(`${quien} no ve ni cambia lo que sabe el asistente`, !(await sabe(c)).data && !(await ensena(c, va)).data);
  ok('un editor cambia lo que sabe el asistente', (await ensena(editor.c, va)).data?.revision === va + 1);
  ok('dos personas no se pisan en el asistente', !(await ensena(admin.c, va)).data);
  ok('nadie firma por otro en el asistente', (await ensena(editor.c, va + 1, { actualizado_por: admin.id })).error);

  let r = await rev();
  ok('un editor guarda el borrador', !(await guardar(editor, r, { marca: 'borrador' })).error);
  ok('no se pisa el trabajo de otro', (await guardar(admin, r)).error?.message === 'conflicto');
  ok('un editor no publica', (await editor.c.rpc('publicar', { p_revision: r + 1 })).error?.message === 'sin_permiso');
  ok('el público no ve el borrador', (await anon.rpc('contenido_publicado')).data?.marca !== 'borrador');
  ok('un admin no publica algo que no ha visto', (await admin.c.rpc('publicar', { p_revision: r })).error?.message === 'conflicto');
  ok('un admin publica', !(await admin.c.rpc('publicar', { p_revision: r + 1 })).error);
  ok('el público ve lo publicado', (await anon.rpc('contenido_publicado')).data?.marca === 'borrador');
  ok('nadie escribe directo en las tablas', (await admin.c.from('versiones').insert({ contenido: {}, revision: 1 })).error && (await editor.c.from('borrador').update({ revision: 99 }).eq('id', 1)).error);

  await editor.c.from('perfiles').update({ rol: 'admin' }).eq('id', editor.id);
  ok('un editor no se hace administrador', (await raiz.from('perfiles').select('rol').eq('id', editor.id).single()).data.rol === 'editor');
  await admin.c.from('perfiles').update({ activo: false }).eq('id', admin.id);
  ok('un admin no se quita el acceso a sí mismo', (await raiz.from('perfiles').select('activo').eq('id', admin.id).single()).data.activo);

  for (const cubo of ['medios', 'instagram']) {
    const s = await subir(editor.c, cubo), en = (c) => c.storage.from(cubo);
    ok(`un editor sube archivos a ${cubo}`, !s.error && !(await en(editor.c).uploadToSignedUrl(s.data.path, s.data.token, new Blob(['x'], { type: 'image/webp' }))).error);
    ok(`no se sube otro tipo de archivo a ${cubo}`, (await en(editor.c).upload(`${randomUUID()}.html`, new Blob(['<b>'], { type: 'text/html' }))).error);
    await en(admin.c).remove([s.data.path]);
    ok(`nadie borra archivos de ${cubo}`, (await fetch(en(raiz).getPublicUrl(s.data.path).data.publicUrl)).ok);
    ok(`el servidor sí borra de ${cubo}`, (await en(raiz).remove([s.data.path])).data?.length === 1);
  }

  const base = { muro: [['a']], textos: { calle: 'Una' }, prueba: 1 };
  await guardar(admin, await rev(), base);
  await admin.c.rpc('publicar', { p_revision: await rev() });
  const reg = async (campo) => (await raiz.from('registro').select('*').gt('id', regTope).eq('campo', campo).order('id')).data;
  const avisar = (p) => p.c.rpc('avisar', { p_partes: 'Portada' });
  ok('no se avisa si no hay nada que publicar', (await avisar(editor)).error?.message === 'sin_cambios');
  const calle = (t) => ({ ...base, textos: { calle: t } });
  const n = (await reg('textos.calle')).length;
  await guardar(editor, await rev(), calle('Do'));
  await guardar(editor, await rev(), calle('Dos'));
  const dos = (await reg('textos.calle')).slice(n);
  ok('lo que se escribe seguido queda como un solo cambio, con su autor', dos.length === 1 && dos[0].antes === 'Una' && dos[0].despues === 'Dos' && dos[0].quien === editor.id);
  await guardar(admin, await rev(), calle('Tres'));
  await guardar(editor, await rev(), calle('Cuatro'));
  ok('lo de dos personas no se mezcla', (await reg('textos.calle')).slice(n).map((r) => [r.quien === editor.id, r.antes, r.despues].join()).join('|') === 'true,Una,Dos|false,Dos,Tres|true,Tres,Cuatro');
  await guardar(editor, await rev(), calle('Tres'));
  ok('lo que se deja como estaba no queda anotado', (await reg('textos.calle')).slice(n).length === 2);
  const vieja = await rev() - 1, antesDe = (await raiz.from('registro').select('id')).data.length;
  ok('un guardado rechazado no anota nada', (await guardar(editor, vieja, calle('No'))).error?.message === 'conflicto' && (await raiz.from('registro').select('id')).data.length === antesDe);

  for (const [quien, c] of [['el público', anon], ['una cuenta sin perfil', extrano.c], ['alguien sin acceso', inactivo.c]]) {
    const [r, a, w] = await Promise.all([c.from('registro').select('id'), c.from('avisos').select('id'), avisar({ c })]);
    ok(`${quien} no ve el registro ni avisa`, (r.error || !r.data.length) && (a.error || !a.data.length) && w.error);
  }
  for (const [quien, p] of [['un editor', editor], ['un admin', admin]]) {
    const t = p.c.from('registro');
    const [i, u, d, a] = await Promise.all([t.insert({ nombre: 'x', area: 'contenido', campo: 'x' }), t.update({ nombre: 'x' }).gt('id', 0), t.delete().gt('id', 0), p.c.from('avisos').insert({ quien: p.id, partes: 'x', revision: 1 })]);
    ok(`${quien} no inventa, cambia ni borra lo anotado`, i.error && u.error && d.error && a.error);
  }
  await admin.c.from('perfiles').update({ rol: 'admin' }).eq('id', editor.id);
  await admin.c.from('perfiles').update({ rol: 'editor' }).eq('id', editor.id);
  const deEquipo = async (c) => (await c.from('registro').select('id').eq('area', 'equipo').gt('id', regTope)).data.length;
  ok('los permisos cambiados los ve un admin y no un editor', (await deEquipo(admin.c)) === 2 && (await deEquipo(editor.c)) === 0);

  const uno = await avisar(editor), otra = await avisar(editor);
  const espera = async (c) => (await c.from('avisos').select('id').is('atendido', null).gt('id', avTope)).data.length;
  ok('avisar dos veces deja un solo aviso', !uno.error && uno.data.id === otra.data.id && (await espera(admin.c)) === 1);
  await avisar(admin);
  ok('un editor solo ve el suyo', (await espera(editor.c)) === 1 && (await espera(admin.c)) === 2);
  ok('un editor no lo quita ni publica', (await editor.c.rpc('quitar_aviso', { p_id: uno.data.id })).error && (await editor.c.rpc('publicar', { p_revision: await rev() })).error);
  await admin.c.rpc('quitar_aviso', { p_id: uno.data.id });
  const suyo = async () => (await editor.c.from('avisos').select('atendido, publicado').order('id', { ascending: false }).limit(1).single()).data;
  const quitado = await suyo();
  await avisar(editor);
  await admin.c.rpc('publicar', { p_revision: await rev() });
  const hecho = await suyo();
  ok('quitar no es publicar, y publicar atiende a todos', quitado.atendido && !quitado.publicado && hecho.atendido && hecho.publicado && (await espera(admin.c)) === 0);

  // lo de cada quien: solo lo ve esa persona, y avisar lo pasa al equipo sin pisar a nadie
  const mios = (p, cambios = {}, bases = {}) => p.c.rpc('guardar_mis_cambios', { p_cambios: cambios, p_bases: bases });
  ok('cada quien guarda lo suyo', !(await mios(editor, { 'textos.calle': 'Mía' }, { 'textos.calle': null })).error);
  ok('nadie más ve lo de otro', (await admin.c.from('mis_cambios').select('quien')).data.length === 0 && (await editor.c.from('mis_cambios').select('quien')).data.length === 1);
  ok('alguien de fuera no guarda ni avisa', (await mios({ c: extrano.c }, { a: 1 })).error && (await extrano.c.rpc('compartir', { p_contenido: {}, p_revision: await rev(), p_partes: 'x', p_nota: null })).error);
  const r2 = await rev(), b2 = (await raiz.from('borrador').select('contenido').single()).data.contenido ?? {};
  ok('avisar con una revisión vieja no pisa a nadie', (await editor.c.rpc('compartir', { p_contenido: b2, p_revision: r2 - 1, p_partes: 'Menú y pie', p_nota: null })).error?.message === 'conflicto');
  const comp = await editor.c.rpc('compartir', { p_contenido: { ...b2, textos: { ...b2.textos, calle: 'Compartida' } }, p_revision: r2, p_partes: 'Menú y pie', p_nota: 'prueba' });
  ok('avisar lo pasa al equipo, lo anota con su nota y quita lo suyo', !comp.error && comp.data === r2 + 1 && (await reg('textos.calle')).at(-1)?.nota === 'prueba' && (await editor.c.from('mis_cambios').select('quien')).data.length === 0);
  ok('un editor no publica tampoco con las partes', (await editor.c.rpc('publicar', { p_revision: await rev(), p_partes: 'x' })).error);

  await admin.c.from('perfiles').update({ activo: false }).eq('id', editor.id);
  ok('quitar el acceso surte efecto al momento', (await guardar(editor, await rev())).error?.message === 'sin_permiso');
} finally {
  // deja la base como estaba
  await raiz.from('visitas').delete().eq('dia', '2020-01-01');
  await raiz.from('reserva').delete().eq('datos->>texto', 'prueba-permisos');
  await raiz.from('instagram').delete().eq('texto', 'prueba-permisos');
  await raiz.from('plantillas').delete().eq('nombre', 'prueba-permisos');
  if (perfilAntes) await raiz.from('asistente').update({ perfil: perfilAntes }).eq('id', 1);
  await raiz.from('versiones').delete().gt('id', tope);
  await raiz.from('borrador').update({ contenido: antes.contenido, revision: antes.revision, actualizado: antes.actualizado, actualizado_por: antes.actualizado_por }).eq('id', 1);
  await raiz.from('registro').delete().gt('id', regTope);
  await raiz.from('avisos').delete().gt('id', avTope);
  await Promise.all(creados.map((id) => raiz.auth.admin.deleteUser(id)));
}
console.log(mal ? `${mal} fallaron` : 'Todo bien');
process.exitCode = mal ? 1 : 0;
