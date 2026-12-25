import type { RequestHandler } from "msw";
import { BACKEND_DOMAINS, isReal, type BackendDomain } from "@/lib/backend-features";
import { adminHandlers } from "./admin";
import { authHandlers } from "./auth";
import { bookingHandlers } from "./bookings";
import { movieHandlers } from "./movies";
import { showtimeHandlers } from "./showtimes";

const BY_DOMAIN: Record<BackendDomain, RequestHandler[]> = {
  auth: authHandlers,
  movies: movieHandlers,
  showtimes: showtimeHandlers,
  bookings: bookingHandlers,
  admin: adminHandlers,
};

/** Chỉ mock các domain chưa dùng backend thật (request thật đi thẳng qua `onUnhandledRequest: "bypass"`). */
export const mockedHandlers = () => BACKEND_DOMAINS.filter((d) => !isReal(d)).flatMap((d) => BY_DOMAIN[d]);
