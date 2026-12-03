import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, CheckCircle2, MessageSquareText, ReceiptText, User } from "lucide-react";
import { useEffect, useState } from "react";
import { z } from "zod";
import { useSession } from "@/lib/auth";
import {
  COP,
  DatabaseDeveloperRow,
  mapRowToDeveloper,
} from "@/lib/developers";
import { supabase } from "@/lib/supabase";

const searchSchema = z.object({
  dev: z.string().default(""),
  slot: z.string().default(""),
});

export const Route = createFileRoute("/confirmar")({
  validateSearch: searchSchema,
  loaderDeps: ({ search: { dev, slot } }) => ({ dev, slot }),
  loader: async ({ deps }) => {
    if (!deps.dev || !deps.slot) {
      return { dev: null, slot: null };
    }

    try {
      const { data, error } = await supabase
        .from("developers")
        .select("*")
        .eq("id", deps.dev)
        .single();

      if (error || !data) {
        return { dev: null, slot: null };
      }

      const devMapped = mapRowToDeveloper(data as DatabaseDeveloperRow);
      const slotMapped = devMapped.slots.find((s) => s.id === deps.slot) || null;

      if (!slotMapped) {
        return { dev: null, slot: null };
      }

      // Verificar si el horario ya fue tomado usando la vista pública slots_ocupados
      try {
        const { data: existingBookings } = await supabase
          .from("slots_ocupados")
          .select("booking_time")
          .eq("developer_id", deps.dev);

        if (existingBookings && existingBookings.length > 0) {
          const targetTime = new Date(slotMapped.id).getTime();
          const isTaken = existingBookings.some(
            (b) => new Date(b.booking_time).getTime() === targetTime
          );

          if (isTaken) {
            return { dev: null, slot: null };
          }
        }
      } catch {
        // Si falla la consulta a slots_ocupados, continuar con el flujo normal
      }

      return { dev: devMapped, slot: slotMapped };
    } catch {
      return { dev: null, slot: null };
    }
  },
  head: () => ({
    meta: [
      { title: "Confirmar reserva — Consulta Ya" },
      {
        name: "description",
        content: "Revisa el resumen de tu consulta técnica y confirma tu reserva.",
      },
      { property: "og:title", content: "Confirmar reserva — Consulta Ya" },
      {
        property: "og:description",
        content: "Revisa el resumen de tu consulta técnica y confirma tu reserva.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ConfirmBooking,
});

// Contenedor responsive: celular (max-w-md), tablet (max-w-3xl) y computador (max-w-5xl)
const CONTAINER = "mx-auto w-full max-w-md px-5 sm:px-6 md:max-w-3xl lg:max-w-5xl lg:px-8";

function ConfirmBooking() {
  const { dev, slot } = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const { user, loading: sessionLoading } = useSession();

  const [clientName, setClientName] = useState("");
  const [problem, setProblem] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!sessionLoading && !user) {
      const currentPath =
        typeof window !== "undefined"
          ? `${window.location.pathname}${window.location.search}`
          : `/confirmar?dev=${encodeURIComponent(search.dev)}&slot=${encodeURIComponent(search.slot)}`;

      navigate({
        to: "/login",
        search: { redirect: currentPath },
      });
    }
  }, [sessionLoading, user, navigate, search.dev, search.slot]);

  if (sessionLoading) {
    return (
      <div className="mx-auto flex min-h-screen w-full max-w-md flex-col items-center justify-center bg-background px-5 text-center">
        <p className="text-sm font-medium text-muted-foreground">Cargando…</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto flex min-h-screen w-full max-w-md flex-col items-center justify-center bg-background px-5 text-center">
        <p className="text-sm font-medium text-muted-foreground">
          Redirigiendo al inicio de sesión…
        </p>
      </div>
    );
  }

  if (!dev || !slot) {
    return (
      <div className="mx-auto flex min-h-screen w-full max-w-md flex-col items-center justify-center bg-background px-5 text-center">
        <p className="text-lg font-bold text-foreground">Esta reserva no es válida</p>
        <p className="mt-2 text-sm text-muted-foreground">
          El horario que buscas ya no está disponible o el enlace está incompleto.
        </p>
        <Link
          to="/"
          className="mt-6 rounded-2xl bg-navy px-6 py-3 text-sm font-bold text-primary-foreground"
        >
          Volver al inicio
        </Link>
      </div>
    );
  }

  const commission = Math.round(slot.price * 0.15);
  const total = slot.price + commission;

  const isFormValid = clientName.trim() !== "" && problem.trim() !== "";

  const handleConfirm = async () => {
    if (!isFormValid || submitting) return;

    try {
      setSubmitting(true);
      setSubmitError(null);

      const { error } = await supabase.from("bookings").insert([
        {
          developer_id: dev.id,
          client_name: clientName.trim(),
          problem_description: problem.trim(),
          booking_time: slot.id, // Timestamp ISO del slot
        },
      ]);

      if (error) {
        if (error.code === "23505") {
          setSubmitError(
            "Ese horario acaba de ser reservado por otra persona. Vuelve al perfil y elige otro horario."
          );
          return;
        }
        throw error;
      }

      setConfirmed(true);
    } catch (err: any) {
      setSubmitError(
        err?.message || "Ocurrió un error al guardar la reserva. Por favor intenta de nuevo."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-background pb-10">
      <header className="rounded-b-3xl bg-navy pb-8 pt-6 text-primary-foreground">
        <div className={CONTAINER}>
          <button
            onClick={() => navigate({ to: "/experto/$id", params: { id: dev.id } })}
            className="flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-primary-foreground/70 transition-colors hover:text-primary-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver al perfil
          </button>
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight md:text-3xl">
            Confirma tu reserva
          </h1>
          <p className="mt-1 text-sm text-primary-foreground/75 md:text-base">
            Revisa los detalles antes de agendar tu consulta.
          </p>
        </div>
      </header>

      {/* Celular y tablet: una columna. Computador: 2 columnas (resumen + formulario | pago + botón) */}
      <div className={`${CONTAINER} grid gap-5 pt-6 lg:grid-cols-[3fr_2fr] lg:items-start`}>
        {/* Summary */}
        <section className="rounded-3xl border border-border bg-card p-5 md:p-6 lg:col-start-1 lg:row-start-1">
          <div className="flex items-center gap-4">
            <img
              src={dev.photo}
              alt={`Foto de ${dev.name}`}
              width={816}
              height={816}
              className="h-14 w-14 shrink-0 rounded-full object-cover ring-2 ring-success/20"
            />
            <div className="min-w-0">
              <p className="font-bold text-foreground">{dev.name}</p>
              <p className="text-xs font-semibold text-navy/70">{dev.specialty}</p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-secondary p-3 text-center">
            <div>
              <p className="text-[11px] font-medium text-muted-foreground">Fecha</p>
              <p className="text-sm font-bold text-foreground">{slot.day}</p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-muted-foreground">Hora</p>
              <p className="text-sm font-bold text-foreground">
                {slot.label.replace(/^(Hoy|Mañana)\s/, "")}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-muted-foreground">Duración</p>
              <p className="text-sm font-bold text-foreground">{slot.duration} min</p>
            </div>
          </div>
        </section>

        {/* Price breakdown */}
        <section className="rounded-3xl border border-border bg-card p-5 md:p-6 lg:col-start-2 lg:row-start-1">
          <h2 className="flex items-center gap-2 text-sm font-bold text-foreground">
            <ReceiptText className="h-4 w-4 text-navy" />
            Desglose del pago
          </h2>
          <dl className="mt-3 space-y-2.5 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Valor de la consulta</dt>
              <dd className="shrink-0 font-semibold text-foreground">{COP(slot.price)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Comisión de la plataforma (15%)</dt>
              <dd className="shrink-0 font-semibold text-foreground">{COP(commission)}</dd>
            </div>
            <div className="flex justify-between gap-3 border-t border-border pt-2.5">
              <dt className="font-bold text-foreground">Total a pagar</dt>
              <dd className="shrink-0 text-base font-extrabold text-navy">{COP(total)}</dd>
            </div>
          </dl>
        </section>

        {/* Client Name & Problem description */}
        <section className="space-y-4 rounded-3xl border border-border bg-card p-5 md:p-6 lg:col-start-1 lg:row-start-2">
          <div>
            <label
              htmlFor="clientName"
              className="flex items-center gap-2 text-sm font-bold text-foreground"
            >
              <User className="h-4 w-4 text-navy" />
              Tu nombre
            </label>
            <input
              id="clientName"
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Ej: Santiago Moreno"
              className="mt-3 w-full rounded-2xl border border-border bg-background p-3.5 text-sm outline-none placeholder:text-muted-foreground focus:border-success focus:ring-2 focus:ring-success/30"
            />
          </div>

          <div>
            <label
              htmlFor="problem"
              className="flex items-center gap-2 text-sm font-bold text-foreground"
            >
              <MessageSquareText className="h-4 w-4 text-navy" />
              Cuéntanos tu problema técnico
            </label>
            <textarea
              id="problem"
              value={problem}
              onChange={(e) => setProblem(e.target.value)}
              rows={4}
              placeholder="Ej: mi despliegue falla y no entiendo el error"
              className="mt-3 w-full resize-none rounded-2xl border border-border bg-background p-3.5 text-sm outline-none placeholder:text-muted-foreground focus:border-success focus:ring-2 focus:ring-success/30"
            />
            <p className="mt-2 text-xs text-muted-foreground">
              Mientras más contexto des, más rápido te ayuda el experto.
            </p>
          </div>
        </section>

        {/* Error + botón de confirmar + cancelar */}
        <div className="space-y-5 lg:col-start-2 lg:row-start-2">
          {submitError && (
            <p className="rounded-2xl border border-dashed border-red-300 bg-card p-4 text-center text-xs text-red-500">
              {submitError}
            </p>
          )}

          <button
            onClick={handleConfirm}
            disabled={!isFormValid || submitting}
            className="min-h-[44px] w-full rounded-2xl bg-success py-4 text-base font-extrabold text-success-foreground shadow-lg shadow-success/25 transition-transform active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? "Guardando…" : `Confirmar reserva · ${COP(total)}`}
          </button>

          <Link
            to="/"
            className="block pb-2 text-center text-sm font-semibold text-muted-foreground hover:text-foreground"
          >
            Cancelar y volver al inicio
          </Link>
        </div>
      </div>

      {/* Confirmation modal */}
      {confirmed && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-navy/60 p-4 backdrop-blur-sm sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="Reserva confirmada"
        >
          <div className="w-full max-w-sm rounded-3xl bg-card p-6 text-center shadow-2xl md:max-w-md">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-success/10">
              <CheckCircle2 className="h-9 w-9 text-success" />
            </div>
            <h2 className="mt-4 text-xl font-extrabold text-foreground">¡Reserva confirmada!</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Tu consulta con <span className="font-bold text-foreground">{dev.name}</span> quedó
              agendada para <span className="font-bold text-foreground">{slot.label}</span> (
              {slot.duration} min).
            </p>
            <div className="mt-4 rounded-2xl bg-secondary p-4 text-left text-sm text-muted-foreground">
              <p className="font-bold text-foreground">¿Qué sigue?</p>
              <ol className="mt-2 list-decimal space-y-1.5 pl-5">
                <li>Te llegará un correo con el enlace de la videollamada.</li>
                <li>Ten a la mano el error y el código relacionado.</li>
                <li>Conéctate 5 minutos antes de la hora agendada.</li>
              </ol>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              (Simulación: no se realizó ningún pago real.)
            </p>
            <Link
              to="/"
              className="mt-5 block min-h-[44px] w-full rounded-2xl bg-navy py-3.5 text-sm font-extrabold text-primary-foreground"
            >
              Volver al inicio
            </Link>
            <Link
              to="/mis-reservas"
              className="mt-3 block text-center text-sm font-semibold text-muted-foreground hover:text-foreground"
            >
              Ver o cancelar mis reservas
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}