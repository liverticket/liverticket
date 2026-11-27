"use client";
import { addCalendarDays, chileToday } from "@/lib/event-date.mjs";

import { formatEventDate } from "@/lib/event-date.mjs";


import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

function formatMoney(value) {
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(value || 0);
}

function formatDate(date) {
  if (!date) return "Sin fecha";

  return formatEventDate(date, {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

export default function MyEventDetailPage() {
  const params = useParams();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [ticketTypeFilter, setTicketTypeFilter] = useState("");

  useEffect(() => {
    async function loadEvent() {
      try {
        const res = await fetch(`/api/my-events/${params.id}`, {
          cache: "no-store",
          credentials: "include",
        });

        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.error || "No se pudo cargar el evento");
        }

        setEvent(data.event);
      } catch (error) {
        console.error(error);
        setEvent(null);
      } finally {
        setLoading(false);
      }
    }

    if (params.id) {
      loadEvent();
    }
  }, [params.id]);

  const salesRows = event?.salesByTicketType || [];

  const subtotal = event?.totalSales || 0;
  const serviceFee = Math.round(subtotal * 0.1);
  const producerTotal = subtotal - serviceFee;

  const allAttendees = event?.attendees || [];
  const issuedTicketTypes = [...new Set(allAttendees.map((attendee) => attendee.ticketType))]
    .sort((a, b) => a.localeCompare(b, "es", { numeric: true }));
  const selectedTicketType = issuedTicketTypes.includes(ticketTypeFilter) ? ticketTypeFilter : "";
  const visibleAttendees = selectedTicketType
    ? allAttendees.filter((attendee) => attendee.ticketType === selectedTicketType)
    : allAttendees;

  const usedAttendees =
    allAttendees.filter((attendee) =>
      ["USED", "SCANNED", "CHECKED_IN"].includes(attendee.status)
    ) || [];

  const excelAvailableUntil = event?.date ? addCalendarDays(event.date, 1) : null;
  const canDownloadExcel = excelAvailableUntil && chileToday() <= excelAvailableUntil;

  function handleDownloadAttendeesExcel() {
    const rows = [...allAttendees]
      .sort((a, b) =>
        (a.attendeeName || "").localeCompare(b.attendeeName || "", "es", {
          sensitivity: "base",
        })
      )
      .map((attendee) => ({
        Nombre: attendee.attendeeName || "",
        "Nº Documento": attendee.attendeeDocumentNumber || "",
        Tipo: attendee.ticketType || "",
      }));

    const tableRows = rows
      .map(
        (row) => `
          <tr>
            <td>${row.Nombre}</td>
            <td>${row["Nº Documento"]}</td>
            <td>${row.Tipo}</td>
          </tr>
        `
      )
      .join("");

    const excelContent = `
      <html>
        <head>
          <meta charset="UTF-8" />
        </head>
        <body>
          <table>
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Nº Documento</th>
                <th>Tipo</th>
              </tr>
            </thead>
            <tbody>
              ${tableRows}
            </tbody>
          </table>
        </body>
      </html>
    `;

    const blob = new Blob([excelContent], {
      type: "application/vnd.ms-excel;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `lista-entradas-${event.title || "evento"}.xls`;
    link.click();

    URL.revokeObjectURL(url);
  }

  return (
    <main className="page">
      <Navbar />

      <section className="myEventDetailPage">
        <div className="container">
          

          {loading ? (
            <div className="myEventsEmpty">
              <h2>Cargando evento...</h2>
            </div>
          ) : !event ? (
            <div className="myEventsEmpty">
              <h2>No se encontró el evento</h2>
              <p>Este evento no existe o no pertenece a tu cuenta.</p>
            </div>
          ) : (
            <>
              <div className="myEventAdminHeader">
                <span className="myEventStatus status-PUBLISHED">
                  Publicado
                </span>

                <h1>{event.title}</h1>
              </div>

              <div className="myEventDashboardRow">
                <div className="myEventDetailBlock myEventSalesBlock">
                  <div className="myEventDetailBlockHeader">
                    <div>
                      <h2>Resumen de ventas</h2>
                      <p>Detalle contable por tipo de entrada.</p>
                    </div>
                  </div>

                  <div className="myEventSalesTable">
                    <div className="myEventSalesHead">
                      <span>Tipo de entrada</span>
                      <span>Capacidad</span>
                      <span>Vendidas</span>
                      <span>Disponibles</span>
                      <span>Precio</span>
                      <span>Recaudación</span>
                    </div>

                    {salesRows.map((row) => (
                      <div className="myEventSalesRow" key={row.id}>
                        <span>{row.name}</span>
                        <span>{row.unlimitedStock ? "Ilimitada" : row.capacity}</span>
                        <span>{row.sold}</span>
                        <span>{row.unlimitedStock ? "Ilimitadas" : row.remaining}</span>
                        <span>{formatMoney(row.price)}</span>
                        <span>{formatMoney(row.revenue)}</span>
                      </div>
                    ))}
                  </div>

                  <div className="myEventSalesSummary">
                    <div>
                      <span>Subtotal ventas</span>
                      <strong>{formatMoney(subtotal)}</strong>
                    </div>

                    <div>
                      <span>Comisión 10%</span>
                      <strong>-{formatMoney(serviceFee)}</strong>
                    </div>

                    <div className="final">
                      <span>Total</span>
                      <strong>{formatMoney(producerTotal)}</strong>
                    </div>
                  </div>
                </div>

                <div className="myEventRightColumn">
                  <div className="myEventAttendeesCard">
                    <span>Entradas usadas</span>
                    <strong>{usedAttendees.length}</strong>
                    <p>personas asistieron al evento</p>
                  </div>

                  <button
                    type="button"
                    className="myEventExcelButton"
                    onClick={handleDownloadAttendeesExcel}
                    disabled={!canDownloadExcel || allAttendees.length === 0}
                  >
                    {canDownloadExcel
                      ? "Descargar excel con lista de entradas"
                      : "Excel no disponible"}
                  </button>
                  <p className="myEventExcelNote">
                    Excel disponible hasta 1 día después del evento.
                  </p>
                </div>
              </div>

              <div className="myEventDetailBlock">
                <div className="myEventDetailBlockHeader">
                  <div>
                    <h2>Entradas emitidas</h2>
                    <p>Imprime cada entrada individualmente con su propio QR.</p>
                  </div>
                </div>

                {allAttendees.length === 0 ? (
                  <div className="myEventPrivacyBox">Aún no hay entradas emitidas.</div>
                ) : (
                  <div className="myEventAttendeeTable">
                    <div className="myEventAttendeeHead">
                      <span>Asistente</span>
                      <span>Contacto de compra</span>
                      <select
                        className="myEventTicketTypeFilter"
                        aria-label="Filtrar por tipo de entrada"
                        value={selectedTicketType}
                        onChange={(event) => setTicketTypeFilter(event.target.value)}
                      >
                        <option value="">Tipo: todos</option>
                        {issuedTicketTypes.map((type) => (
                          <option key={type} value={type}>{type}</option>
                        ))}
                      </select>
                      <span>Código</span>
                      <span>Acción</span>
                    </div>
                    {visibleAttendees.map((attendee) => (
                      <div className="myEventAttendeeRow" key={attendee.id}>
                        <div className="myEventAttendeeDetails">
                          <strong>{attendee.attendeeName}</strong>
                          <span>
                            {attendee.attendeeDocumentType} {attendee.attendeeDocumentNumber}
                          </span>
                        </div>
                        <div className="myEventAttendeeDetails">
                          <span>Correo: {attendee.buyerEmail || "Sin registro"}</span>
                          <span>Teléfono: {attendee.buyerPhone || "Sin registro"}</span>
                        </div>
                        <span>{attendee.ticketType}</span>
                        <span>{attendee.code}</span>
                        <Link
                          className="myEventPrintButton"
                          href={`/gestion/tickets/${attendee.id}/imprimir`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Imprimir entrada
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </section>

      <Footer />
    </main>
  );
}
