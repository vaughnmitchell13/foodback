import { screenComments } from "./worker.ts";

Deno.serve((request) => screenComments(request, (name) => Deno.env.get(name)));
