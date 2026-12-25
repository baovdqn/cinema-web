import { setupWorker } from "msw/browser";
import { mockedHandlers } from "./handlers";

export const worker = setupWorker(...mockedHandlers());
