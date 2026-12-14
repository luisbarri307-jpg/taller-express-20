import { useEffect, useState, type FormEvent } from "react";
import { Building2, Check, ChevronDown, Copy, Plus } from "lucide-react";
import "./workshops.css";

export type Workshop = { name: string; owner: boolean; code: string | null };
type Entry = { name: string; code: string; active: boolean };
type Api = (path: string, data?: unknown) => Promise<any>;

export function RegistrationLink({ code }: { code: string }) {
  const [feedback, setFeedback] = useState("");
  const link = location.origin + "/?taller=" + encodeURIComponent(code) + "#acceso/cliente/registro";
  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setFeedback("Enlace copiado");
    } catch {
      setFeedback("Selecciona y copia el enlace");
    }
  }
  return <div className="mt-link">
    <button type="button" onClick={copy}>
      {feedback === "Enlace copiado" ? <Check size={16}/> : <Copy size={16}/>}
      {feedback || "Copiar enlace de registro"}
    </button>
    {feedback.startsWith("Selecciona") && <input aria-label="Enlace de registro" readOnly value={link} onFocus={e=>e.target.select()}/>}
  </div>;
}

export function WorkshopManager({ api }: { api: Api }) {
  const [open, setOpen] = useState(false);
  const [shops, setShops] = useState<Entry[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState("");
  useEffect(() => {
    if (!open) return;
    let current = true;
    setShops(null);
    setError("");
    api("workshops").then(rows => { if(current) setShops(rows); })
      .catch(e => { if(current) setError(e.message); });
    return () => { current = false; };
  }, [open, api]);
  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || !shops) return;
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    setBusy(true);
    setError("");
    setCreated("");
    try {
      const row: Entry = await api("workshops", data);
      setShops([row, ...shops]);
      setCreated(row.name);
      form.reset();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return <section className="mt-box" aria-label="Gestión de talleres">
    <button type="button" className="mt-toggle" aria-expanded={open}
      disabled={busy} onClick={()=>setOpen(!open)}>
      <Building2 size={23} aria-hidden="true"/>
      <span><small>Propietario de la plataforma</small>Administrar talleres</span>
      <ChevronDown aria-hidden="true" size={19}/>
    </button>
    {open && <div className="mt-body">
      <h2>Dar de alta un taller</h2>
      <p>Usa un correo nuevo para su administrador. Cada negocio empieza con su propio equipo, clientes, vehículos e inventario.</p>
      <form onSubmit={create}>
        <label>Nombre del taller<input name="name" required minLength={2} maxLength={80} placeholder="Ej. Servicio del Valle"/></label>
        <label>Correo del administrador<input type="email" name="email" autoComplete="off" required maxLength={254} placeholder="correo@ejemplo.com"/></label>
        <button type="submit" disabled={busy || !shops}><Plus size={16}/>{busy ? "Creando…" : "Crear taller"}</button>
      </form>
      {error && <p role="alert">{error}</p>}
      {created && <p role="status"><strong>{created}</strong> se creó correctamente. Copia su enlace y compártelo con el administrador. Debe registrarse con el correo reservado, confirmarlo y entrar en Administración. No se envió ninguna invitación automática.</p>}
      {!shops && !error && <p role="status">Consultando talleres…</p>}
      {shops && <><h3>Talleres registrados · {shops.length}</h3>
        <ul>{shops.map(shop=><li key={shop.code}>
          <div><strong>{shop.name}</strong><span className={shop.active ? "mt-active" : ""}>{shop.active ? "Administrador activo" : "Administrador por confirmar"}</span></div>
          <RegistrationLink code={shop.code}/>
        </li>)}</ul></>}
    </div>}
  </section>;
}

export function RegistrationNotice({ api, code }: { api: Api; code: string }) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  useEffect(()=>{
    let current=true;
    api("registration-workshop?code="+encodeURIComponent(code))
      .then(x=>{if(current)setName(x.name)})
      .catch(e=>{if(current)setError(e.message)});
    return ()=>{current=false};
  },[code,api]);
  return <p className="mt-notice" role={error ? "alert" : "status"}>
    {error || (name ? <>Registro en <strong>{name}</strong>. Usa un correo nuevo. Si te invitaron al equipo, usa el correo reservado y confírmalo antes de entrar con tu perfil.</> : "Comprobando el taller…")}
  </p>;
}
