import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function GET(request, context) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const { id } = await context.params;

    const event = await prisma.event.findFirst({
      where: {
        id,
        ...(user.role === "ADMIN" ? {} : { organizerId: user.id }),
      },
      include: {
        ticketTypes: true,
        tickets: {
          include: {
            ticketType: true,
            order: {
              select: {
                buyOrder: true,
                buyerEmail: true,
                buyerPhone: true,
                user: { select: { email: true, phone: true } },
              },
            },
          },
          orderBy: {
            createdAt: "desc",
          },
        },
      },
    });

    if (!event) {
      return NextResponse.json(
        { error: "Evento no encontrado" },
        { status: 404 }
      );
    }

    const validTickets = event.tickets.filter(
      (ticket) => ticket.status !== "CANCELLED"
    );

    const soldTickets = validTickets.length;

    const totalSales = validTickets.reduce((sum, ticket) => {
      return sum + (ticket.pricePaid || 0);
    }, 0);

    const salesByTicketType = event.ticketTypes.map((ticketType) => {
      const ticketsForType = validTickets.filter(
        (ticket) => ticket.ticketTypeId === ticketType.id
      );

      const sold = ticketsForType.length;

      const revenue = ticketsForType.reduce((sum, ticket) => {
        return sum + (ticket.pricePaid || 0);
      }, 0);

      return {
        id: ticketType.id,
        name: ticketType.name,
        price: ticketType.price,
        stock: ticketType.stock,
        unlimitedStock: ticketType.unlimitedStock,
        capacity: ticketType.unlimitedStock
          ? null
          : Number(ticketType.stock || 0) + sold,
        remaining: ticketType.unlimitedStock
          ? null
          : Number(ticketType.stock || 0),
        sold,
        revenue,
      };
    });

    const attendees = validTickets.map((ticket) => ({
      id: ticket.id,
      attendeeName: ticket.attendeeName,
      attendeeDocumentType: ticket.attendeeDocumentType,
      attendeeDocumentNumber: ticket.attendeeDocumentNumber,
      buyerEmail: ticket.order?.buyerEmail || ticket.order?.user?.email || null,
      buyerPhone: ticket.order?.buyerPhone || ticket.order?.user?.phone || null,
      ticketType: ticket.ticketType?.name || "Ticket",
      status: ticket.status,
      pricePaid: ticket.pricePaid || 0,
      code: ticket.code,
      qrToken: ticket.qrToken,
      orderNumber: ticket.order?.buyOrder || null,
      createdAt: ticket.createdAt,
    }));

    return NextResponse.json({
      event: {
        id: event.id,
        title: event.title,
        description: event.description,
        imageUrl: event.imageUrl,
        date: event.date,
        eventTime: event.eventTime,
        venue: event.venue,
        location: event.location,
        city: event.city,
        region: event.region,
        minAge: event.minAge,
        visibility: event.visibility,
        soldTickets,
        totalSales,
        ticketTypes: event.ticketTypes,
        salesByTicketType,
        attendees,
      },
    });
  } catch (error) {
    console.error("Error cargando detalle Mis Eventos:", error);

    return NextResponse.json(
      { error: "No se pudo cargar el evento" },
      { status: 500 }
    );
  }
}
