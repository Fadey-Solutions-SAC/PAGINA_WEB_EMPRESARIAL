import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../lib/api";
import { msgCollaboratorVerify, waUrl } from "../lib/whatsapp";
import "./CollaboratorVerifyPage.css";

type PublicCollaborator = {
  code: string;
  firstName: string;
  lastName: string;
  fullName: string;
  photoUrl: string;
  position: string;
  area: string;
  employmentStatus: "active" | "inactive";
  credentialStatus: "vigente" | "inactiva" | "vencida";
  issuedAt: string;
  expiresAt: string | null;
  updatedAt: string;
};

function formatDate(iso: string | null) {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return y && m && d ? `${d}/${m}/${y}` : "—";
}

/** Reloj en vivo: demuestra que la credencial se está consultando ahora (no es una captura). */
function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

export function CollaboratorVerifyPage() {
  const { code = "" } = useParams();
  const [loading, setLoading] = useState(true);
  const [row, setRow] = useState<PublicCollaborator | null>(null);
  const [missing, setMissing] = useState(false);
  const now = useNow();

  useEffect(() => {
    let cancel = false;
    setLoading(true);
    setMissing(false);
    setRow(null);
    const lookup = encodeURIComponent(code.trim());
    if (!lookup) {
      setMissing(true);
      setLoading(false);
      return;
    }
    api<{ collaborator: PublicCollaborator }>(`/api/public/collaborators/${lookup}`)
      .then((data) => {
        if (cancel) return;
        setRow(data.collaborator || null);
        if (!data.collaborator) setMissing(true);
      })
      .catch(() => {
        if (!cancel) setMissing(true);
      })
      .finally(() => {
        if (!cancel) setLoading(false);
      });
    return () => {
      cancel = true;
    };
  }, [code]);

  const vigente = row?.credentialStatus === "vigente" && row.employmentStatus === "active";
  const title = missing
    ? "Credencial no encontrada"
    : row
      ? `Identificación digital ${row.code}`
      : "Identificación digital";

  useEffect(() => {
    document.title = `${title} — FADEY SOLUTIONS`;
    return () => {
      document.title = "FADEY SOLUTIONS";
    };
  }, [title]);

  const stamp = now.toLocaleString("es-PE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  return (
    <main className="idcard-page">
      <div className="idcard-page__wrap">
        {loading ? (
          <article className="idcard idcard--empty">
            <img className="idcard__logo" src="/logo-fadey.png" alt="FADEY SOLUTIONS" />
            <p className="idcard__muted">Verificando credencial…</p>
          </article>
        ) : missing || !row ? (
          <article className="idcard idcard--empty idcard--off">
            <img className="idcard__logo" src="/logo-fadey.png" alt="FADEY SOLUTIONS" />
            <p className="idcard__brand">FADEY SOLUTIONS</p>
            <h1 className="idcard__empty-title">Credencial no encontrada</h1>
            <p className="idcard__muted">
              No existe una identificación asociada a este código. Si te la mostraron,
              comunícate con FADEY SOLUTIONS por sus canales oficiales.
            </p>
          </article>
        ) : (
          <article className={`idcard ${vigente ? "idcard--ok" : "idcard--off"}`}>
            <header className="idcard__head">
              <img className="idcard__logo" src="/logo-fadey.png" alt="" />
              <div>
                <p className="idcard__brand">FADEY SOLUTIONS</p>
                <p className="idcard__kind">Identificación digital</p>
              </div>
            </header>

            <div className="idcard__photo-ring">
              <img
                className="idcard__photo"
                src={row.photoUrl}
                alt={`${row.fullName}, colaborador de FADEY SOLUTIONS`}
              />
            </div>

            <h1 className="idcard__name">{row.fullName}</h1>
            <p className="idcard__role">{row.position}</p>

            <dl className="idcard__facts">
              <div>
                <dt>ID</dt>
                <dd>{row.code}</dd>
              </div>
              <div>
                <dt>Área</dt>
                <dd>{row.area}</dd>
              </div>
              <div>
                <dt>Emisión</dt>
                <dd>{formatDate(row.issuedAt)}</dd>
              </div>
              <div>
                <dt>Vence</dt>
                <dd>{row.expiresAt ? formatDate(row.expiresAt) : "Indefinido"}</dd>
              </div>
            </dl>

            <div className="idcard__status" role="status">
              <span className="idcard__dot" aria-hidden="true" />
              <strong>
                {vigente
                  ? "Credencial vigente"
                  : row.credentialStatus === "vencida"
                    ? "Credencial vencida"
                    : "Credencial no vigente"}
              </strong>
            </div>
            <p className="idcard__clock">
              Consultado: <time dateTime={now.toISOString()}>{stamp}</time>
            </p>
          </article>
        )}

        {loading || missing || !row ? null : (
        <p className="idcard-page__note">
          {!vigente
            ? "Esta persona ya no figura como colaborador activo. Para confirmar cualquier información, comunícate con FADEY SOLUTIONS."
            : "Esta identificación confirma únicamente la relación laboral con FADEY SOLUTIONS. No autoriza por sí sola cobros ni operaciones."}
        </p>
        )}

        <div className="idcard-page__actions">
          <a
            className="idcard-page__btn idcard-page__btn--wa"
            href={waUrl(msgCollaboratorVerify(row?.code))}
            target="_blank"
            rel="noopener noreferrer"
          >
            Contactar con FADEY SOLUTIONS
          </a>
          <Link className="idcard-page__btn idcard-page__btn--home" to="/">
            www.fadeysolutions.pe
          </Link>
        </div>
      </div>
    </main>
  );
}
