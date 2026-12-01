import {
  ArrowUpRight,
  Bell,
  Box,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  KeyRound,
  MessageCircle,
  Search,
  ShieldCheck,
  Sparkles,
  Wrench,
  Car,
} from "lucide-react";

// Secciones del inicio. Todo lo que se promete aquí existe en la plataforma:
// sin testimonios, cifras ni precios inventados.

const STEPS = [
  {
    icon: ClipboardCheck,
    title: "Solicita",
    copy: "Registra tu auto, elige los sistemas en 3D y cuéntanos qué notas. Puedes adjuntar fotos.",
  },
  {
    icon: Search,
    title: "Diagnóstico",
    copy: "Un mecánico revisa tu vehículo y publica lo que encontró, por zona del auto.",
  },
  {
    icon: FileCheck2,
    title: "Tú autorizas",
    copy: "Recibes la cotización antes de reparar. Ningún trabajo adicional sin tu aprobación.",
  },
  {
    icon: Wrench,
    title: "Reparación",
    copy: "Sigue cada avance con notas y fotos, y conversa con el taller desde tu celular.",
  },
  {
    icon: KeyRound,
    title: "Entrega",
    copy: "Te avisamos cuando está listo. El historial queda guardado en tu garaje.",
  },
] as const;

const FEATURES = [
  {
    icon: Car,
    title: "Tu garaje en 3D",
    copy: "Cada vehículo registrado tiene su modelo 3D con las proporciones de su carrocería y el color que elijas.",
    wide: true,
  },
  {
    icon: CheckCircle2,
    title: "Estado en tiempo real",
    copy: "Recibida, diagnóstico, reparación y listo: siempre sabes en qué etapa va tu auto.",
  },
  {
    icon: Camera,
    title: "Evidencias con fotos",
    copy: "Fotos del vehículo y de los avances, visibles solo para ti y para el equipo asignado.",
  },
  {
    icon: MessageCircle,
    title: "Chat directo",
    copy: "Escribe al mecánico asignado o a administración, con texto y fotos, sin llamadas perdidas.",
  },
  {
    icon: Sparkles,
    title: "Asistente con IA",
    copy: "Pregunta cómo va tu servicio o qué significa un ruido. Responde con tus datos reales y deja diagnósticos y precios al taller.",
    wide: true,
  },
  {
    icon: Bell,
    title: "Avisos por correo",
    copy: "Cuando cambia la etapa o te responden, te enteras sin tener que entrar a revisar.",
  },
  {
    icon: ShieldCheck,
    title: "Privacidad por perfil",
    copy: "Clientes, mecánicos y administración ven solo lo que les corresponde.",
  },
] as const;

const FAQ = [
  [
    "¿Cuánto cuesta el servicio?",
    "Depende de lo que necesite tu vehículo. Después del diagnóstico recibes una cotización y nada se repara sin que la autorices.",
  ],
  [
    "¿El modelo 3D es exactamente mi auto?",
    "Es una representación con las proporciones de su tipo de carrocería (sedán, SUV, pickup, hatchback o coupé) y el color que elijas. No es un escaneo; las fotos reales de tu auto se guardan aparte como evidencia.",
  ],
  [
    "¿Quién puede ver las fotos y los datos de mi auto?",
    "Solo tú, el mecánico asignado a tu servicio y la administración del taller. Cada perfil ve únicamente lo que le corresponde.",
  ],
  [
    "¿El asistente con IA hace diagnósticos?",
    "No. Te orienta sobre síntomas, te explica cómo usar la plataforma y te dice cómo va tu servicio con tus datos. El diagnóstico y los precios los confirma el taller.",
  ],
  [
    "¿Qué hago si mi auto no es seguro para manejar?",
    "Si se queda sin frenos, sale humo, huele a gasolina o se sobrecalienta, detente en un lugar seguro, apaga el motor y pide una grúa. No intentes llegar manejando.",
  ],
  [
    "¿Necesito crear una cuenta?",
    "Sí, para registrar tu vehículo y seguir tus servicios. La cuenta es gratuita y puedes entrar con correo o con Google si está disponible.",
  ],
] as const;

export function HowItWorks({ signedIn }: { signedIn: boolean }) {
  return (
    <section className="section home-steps" id="como-funciona" aria-labelledby="steps-title">
      <div className="section-top">
        <p className="eyebrow">02 — CÓMO FUNCIONA</p>
        <h2 id="steps-title">
          Cinco pasos.
          <br />
          <em>Cero sorpresas.</em>
        </h2>
        <p>Del primer síntoma a la entrega, cada paso queda registrado y tú decides antes de reparar.</p>
      </div>
      <ol className="steps-track">
        {STEPS.map(({ icon: Icon, title, copy }, index) => (
          <li key={title}>
            <span className="step-index">{String(index + 1).padStart(2, "0")}</span>
            <span className="step-icon" aria-hidden="true">
              <Icon size={22} />
            </span>
            <h3>{title}</h3>
            <p>{copy}</p>
          </li>
        ))}
      </ol>
      <div className="steps-cta">
        <a className="primary" href={signedIn ? "#mi-taller/solicitudes" : "#acceso/cliente"}>
          {signedIn ? "Solicitar un servicio" : "Crear mi cuenta y solicitar"} <ArrowUpRight size={18} />
        </a>
      </div>
    </section>
  );
}

export function PlatformFeatures() {
  return (
    <section className="section home-features" id="plataforma" aria-labelledby="features-title">
      <div className="section-top">
        <p className="eyebrow">03 — LA PLATAFORMA</p>
        <h2 id="features-title">
          Tu servicio,
          <br />
          <em>en una sola pantalla.</em>
        </h2>
        <p>Todo lo que pasa con tu auto en el taller, visible y documentado desde tu cuenta.</p>
      </div>
      <div className="bento">
        {FEATURES.map(({ icon: Icon, title, copy, ...rest }) => (
          <article key={title} className={"wide" in rest && rest.wide ? "bento-wide" : undefined}>
            <span className="bento-icon" aria-hidden="true">
              <Icon size={22} />
            </span>
            <h3>{title}</h3>
            <p>{copy}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

export function Faq() {
  return (
    <section className="section home-faq" id="preguntas" aria-labelledby="faq-title">
      <div className="section-top">
        <p className="eyebrow">04 — PREGUNTAS FRECUENTES</p>
        <h2 id="faq-title">
          Claro desde
          <br />
          <em>el principio.</em>
        </h2>
        <p>Lo que más nos preguntan antes de dejar su auto con nosotros.</p>
      </div>
      <div className="faq-list">
        {FAQ.map(([question, answer]) => (
          <details key={question}>
            <summary>
              {question}
              <span aria-hidden="true" className="faq-toggle" />
            </summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export function FinalCta({ signedIn }: { signedIn: boolean }) {
  return (
    <section className="section home-final" id="accesos" aria-labelledby="final-title">
      <div className="final-card">
        <Box className="final-mark" aria-hidden="true" />
        <p className="eyebrow">EMPIEZA HOY</p>
        <h2 id="final-title">¿Listo para que revisemos tu auto?</h2>
        <p>Crea tu cuenta, registra tu vehículo y solicita el servicio en minutos. Te mantenemos al tanto en cada paso.</p>
        <div className="final-actions">
          <a className="primary" href={signedIn ? "#mi-taller" : "#acceso/cliente"}>
            {signedIn ? "Ir a Mi taller" : "Entrar como cliente"} <ArrowUpRight size={18} />
          </a>
          <a className="outline" href="#explorar">
            Explorar en 3D
          </a>
        </div>
        <p className="staff-access">
          ¿Eres parte del equipo?{" "}
          <a href="#acceso/trabajador">Acceso de trabajador</a> ·{" "}
          <a href="#acceso/administrador">Acceso de administrador</a>
        </p>
      </div>
    </section>
  );
}
