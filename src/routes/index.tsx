import { createFileRoute, Link } from "@tanstack/react-router";
import { Search, Clock, Zap, Sparkles, ArrowRight } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  COP,
  DatabaseDeveloperRow,
  Developer,
  mapRowToDeveloper,
  SPECIALTIES,
} from "@/lib/developers";
import { recomendarExperto } from "@/lib/recomendar";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Consulta Ya — Expertos que desbloquean tu código en minutos" },
      {
        name: "description",
        content:
          "Soluciona en 20 minutos ese error técnico que te tiene frenado. Consultas de 15 a 30 minutos con desarrolladores expertos en Colombia.",
      },
      { property: "og:title", content: "Consulta Ya — Expertos que desbloquean tu código en minutos" },
      {
        property: "og:description",
        content:
          "Consultas técnicas de 15 a 30 minutos con desarrolladores expertos. React, bases de datos, DevOps y WordPress.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

// Contenedor responsive: celular (max-w-md), tablet (max-w-3xl) y computador (max-w-6xl)
const CONTAINER = "mx-auto w-full max-w-md px-5 sm:px-6 md:max-w-3xl lg:max-w-6xl lg:px-8";

function Home() {
  const [query, setQuery] = useState("");
  const [specialty, setSpecialty] = useState<string>("Todos");
  const [devList, setDevList] = useState<Developer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Estados para recomendador IA
  const [aiProblem, setAiProblem] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<{
    expertId: string | null;
    mensaje: string;
  } | null>(null);

  useEffect(() => {
    async function fetchDevelopers() {
      try {
        setLoading(true);
        const { data, error } = await supabase.from("developers").select("*");
        if (error) throw error;
        if (data) {
          const mapped = (data as DatabaseDeveloperRow[]).map(mapRowToDeveloper);
          setDevList(mapped);
        }
      } catch (err: any) {
        setError(err.message || "Error al cargar la lista de expertos.");
      } finally {
        setLoading(false);
      }
    }
    fetchDevelopers();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return devList
      .filter((d) => {
        const matchesSpecialty = specialty === "Todos" || d.specialty.includes(specialty);
        const matchesQuery =
          !q ||
          d.name.toLowerCase().includes(q) ||
          d.specialty.toLowerCase().includes(q) ||
          d.tech.some((t) => t.toLowerCase().includes(q));
        return matchesSpecialty && matchesQuery;
      })
      .sort((a, b) => a.priceFrom - b.priceFrom);
  }, [query, specialty, devList]);

  const handleRecommend = async () => {
    const trimmed = aiProblem.trim();
    if (!trimmed || aiLoading) return;

    try {
      setAiLoading(true);
      setAiError(null);
      setAiResult(null);

      const response = await recomendarExperto({
        data: { problema: trimmed },
      });

      if ("error" in response && response.error) {
        setAiError(response.error);
      } else if ("mensaje" in response) {
        setAiResult({
          expertId: response.expertId,
          mensaje: response.mensaje,
        });
      }
    } catch {
      setAiError("No pudimos procesar tu solicitud en este momento. Intenta de nuevo.");
    } finally {
      setAiLoading(false);
    }
  };

  const recommendedDev = useMemo(() => {
    if (!aiResult?.expertId) return null;
    return devList.find((d) => d.id === aiResult.expertId) || null;
  }, [aiResult, devList]);

  return (
    <div className="min-h-screen w-full bg-background pb-10">
      {/* Header navy */}
      <header className="rounded-b-3xl bg-navy pb-8 pt-10 text-primary-foreground md:pb-10 md:pt-12">
        <div className={CONTAINER}>
          <p className="text-sm font-medium text-primary-foreground/70">
            Bienvenido a Consulta ya, ¿qué error te tiene frenado hoy?
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight md:text-4xl lg:text-5xl">
            Consulta <span className="text-success">Ya</span>
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-primary-foreground/85 md:text-lg">
            Soluciona en 20 minutos ese error técnico que te tiene frenado.
          </p>
          <div className="mt-4 flex items-center gap-2 text-xs text-primary-foreground/70 md:text-sm">
            <Zap className="h-3.5 w-3.5 text-success" />
            Sesiones de 15 a 30 minutos con expertos verificados
          </div>
          <Link
            to="/mis-reservas"
            className="mt-3 inline-flex min-h-[44px] items-center text-xs font-bold text-success hover:underline md:text-sm"
          >
            Ver o gestionar mis reservas →
          </Link>
        </div>
      </header>

      {/* Search */}
      <div className={CONTAINER}>
        <div className="relative -mt-6">
          <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Busca por especialidad o tecnología…"
            className="w-full rounded-2xl border border-border bg-card py-3.5 pl-11 pr-4 text-sm shadow-lg shadow-navy/5 outline-none placeholder:text-muted-foreground focus:border-success focus:ring-2 focus:ring-success/30"
          />
        </div>

        {/* AI Recommender Card */}
        <section className="mt-5 rounded-3xl border border-border bg-card p-5 shadow-sm md:p-6">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-success" />
            <h2 className="text-sm font-bold text-foreground md:text-base">
              ¿No sabes qué experto necesitas?
            </h2>
          </div>

          <div className="md:mt-3 md:flex md:items-start md:gap-3">
            <textarea
              value={aiProblem}
              onChange={(e) => setAiProblem(e.target.value)}
              maxLength={500}
              rows={2}
              placeholder="Cuéntame tu error…"
              className="mt-3 w-full resize-none rounded-2xl border border-border bg-background p-3.5 text-sm outline-none placeholder:text-muted-foreground focus:border-success focus:ring-2 focus:ring-success/30 md:mt-0 md:flex-1"
            />

            <button
              type="button"
              onClick={handleRecommend}
              disabled={!aiProblem.trim() || aiLoading}
              className="mt-3 min-h-[44px] w-full rounded-2xl bg-success py-3 text-sm font-extrabold text-success-foreground shadow-sm transition-transform active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 md:mt-0 md:w-56 md:shrink-0"
            >
              {aiLoading ? "Pensando…" : "Recomendar experto"}
            </button>
          </div>

          {aiError && (
            <p className="mt-3 rounded-2xl border border-dashed border-red-300 bg-background p-3 text-center text-xs text-red-500">
              {aiError}
            </p>
          )}

          {aiResult && (
            <div className="mt-3 rounded-2xl border border-success/30 bg-background p-4">
              <p className="text-sm leading-relaxed text-foreground">{aiResult.mensaje}</p>
              {aiResult.expertId && (
                <Link
                  to="/experto/$id"
                  params={{ id: aiResult.expertId }}
                  className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-2xl bg-navy py-2.5 text-xs font-extrabold text-primary-foreground transition-opacity hover:opacity-90 md:w-auto md:px-6"
                >
                  Ver perfil de {recommendedDev ? recommendedDev.name : "experto"}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          )}
        </section>

        {/* Quick filters */}
        <div className="mt-5 flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] md:flex-wrap md:overflow-visible [&::-webkit-scrollbar]:hidden">
          {SPECIALTIES.map((s) => (
            <button
              key={s}
              onClick={() => setSpecialty(s)}
              className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition-colors md:text-sm ${
                specialty === s
                  ? "bg-navy text-primary-foreground"
                  : "border border-border bg-card text-foreground hover:border-navy/30"
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        {/* Developer list */}
        <div className="mt-6 flex items-center justify-between">
          <h2 className="text-lg font-bold text-foreground md:text-xl">Disponibles hoy</h2>
          <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground md:text-sm">
            <span className="h-2 w-2 rounded-full bg-success" />
            {filtered.length} expertos
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {loading && (
            <p className="col-span-full rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
              Cargando expertos disponibles…
            </p>
          )}

          {error && (
            <p className="col-span-full rounded-2xl border border-dashed border-red-300 bg-card p-8 text-center text-sm text-red-500">
              {error}
            </p>
          )}

          {!loading &&
            !error &&
            filtered.map((dev) => (
              <Link
                key={dev.id}
                to="/experto/$id"
                params={{ id: dev.id }}
                className="block h-full rounded-3xl border border-border bg-card p-4 shadow-sm transition-shadow hover:shadow-md"
              >
                <div className="flex h-full items-start gap-4">
                  <img
                    src={dev.photo}
                    alt={`Foto de ${dev.name}`}
                    loading="lazy"
                    width={816}
                    height={816}
                    className="h-16 w-16 shrink-0 rounded-full object-cover ring-2 ring-success/20"
                  />
                  <div className="flex h-full min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="truncate font-bold text-foreground">{dev.name}</h3>
                        <p className="text-xs font-semibold text-navy/70">{dev.specialty}</p>
                      </div>
                      <span className="shrink-0 rounded-full bg-lavender/10 px-2.5 py-1 text-[11px] font-bold text-lavender">
                        Disponible hoy
                      </span>
                    </div>
                    <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{dev.shortBio}</p>
                    <div className="mt-auto flex items-center justify-between pt-3">
                      <span className="text-sm font-bold text-foreground">
                        Desde {COP(dev.priceFrom)}
                      </span>
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock className="h-3.5 w-3.5" />
                        {dev.slots[0]?.duration ?? 30} min
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            ))}

          {!loading && !error && filtered.length === 0 && (
            <p className="col-span-full rounded-2xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
              No encontramos expertos para esa búsqueda. Intenta con otra especialidad.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}