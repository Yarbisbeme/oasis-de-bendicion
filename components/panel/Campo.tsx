import { useId } from 'react';

export function Campo({ texto, valor, max, largo, ayuda, ejemplo, cambiar }: { texto: string; valor: string; max: number; largo?: boolean; ayuda?: string; ejemplo?: string; cambiar: (v: string) => void }) {
  const id = useId(), props = { id, value: valor, maxLength: max, placeholder: ejemplo, onChange: (e: { target: { value: string } }) => cambiar(e.target.value) };
  return (
    <div className="campo"><label htmlFor={id}>{texto}</label>
      {largo ? <textarea rows={3} {...props} /> : <input {...props} />}
      {(ayuda || valor.length > max * 0.8) && <small>{ayuda} {valor.length > max * 0.8 && `Quedan ${max - valor.length} letras.`}</small>}
    </div>
  );
}
